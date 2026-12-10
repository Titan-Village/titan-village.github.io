#!/usr/bin/env python3
"""Titan Village Privacy Gate — static & metadata scanner for public repo PRs.

Zero third-party dependencies (Python 3.11+ stdlib only). Checks:
1. Tracked/staged text files (including HTML <title>, <meta>, inline <script> presets)
   against universal structural leak patterns + secret-injected PRIVACY_BLOCKLIST_REGEX.
2. Binary image files (.jpg/.jpeg/.png/.webp) for EXIF, XMP, IPTC, or text comment metadata.
3. Embedded data:image/(jpeg|jpg|png|webp);base64,... blobs inside text/HTML/SVG files
   for stripped EXIF/XMP/text provenance metadata before base64 encoding.
4. PR title, PR body, commit messages, and commit author emails (blocks non-bot/non-noreply emails).
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import struct
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Sequence

# Universal structural patterns (always active, zero personal or private-stack details hardcoded here)
UNIVERSAL_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("GITHUB_TOKEN", re.compile(r"\bgh[psou]_[A-Za-z0-9_]{20,}\b")),
    ("SLACK_TOKEN", re.compile(r"\bxox[baprs]-[0-9A-Za-z-]{10,}\b")),
    ("GOOGLE_API_KEY", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("OPENAI_OR_SECRET_KEY", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("SLACK_INTERNAL_ID", re.compile(r"\b[TCD](?=[0-9A-Z]*[0-9])[0-9A-Z]{8,11}\b")),
    (
        "GOOGLE_WORKSPACE_URL",
        re.compile(r"docs\.google\.com/(?:spreadsheets|document|presentation)/d/[A-Za-z0-9_-]{20,}"),
    ),
    ("INTERNAL_AGENT_FILES", re.compile(r"\b(?:USER|SOUL)\.md\b")),
    ("LOCAL_SANDBOX_PATH", re.compile(r"(?:/working_dir/c_[a-f0-9]+|/home/[a-zA-Z0-9_.-]+/)")),
    (
        "DATE_STAMPED_BIOMETRICS",
        re.compile(
            r"\b202[5-9]-\d{2}-\d{2}\b.{0,80}\b(?:\d{2}\.\d\s*kg|SMM\s*\d{2}\.\d|PBF\s*\d{2}\.\d|VFA\s*\d{2}\.\d|kcal\s*net)\b",
            re.IGNORECASE,
        ),
    ),
]

NOREPLY_OR_BOT_EMAIL_RE = re.compile(
    r"^(?:.*@users\.noreply\.github\.com|.*\[bot\]@users\.noreply\.github\.com|actions@github\.com)$",
    re.IGNORECASE,
)

BASE64_IMAGE_RE = re.compile(
    r"data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)",
    re.IGNORECASE,
)

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
TEXT_SKIP_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".ico", ".woff", ".woff2", ".ttf", ".pdf", ".zip"}
SKIP_DIRS = {".git", "__pycache__", ".pytest_cache", "node_modules"}

# Files exempt from self-matching their own regex definitions
SELF_EXEMPT_PATHS = {"scripts/privacy_gate.py", "tests/test_privacy_gate.py"}


@dataclass(frozen=True)
class Finding:
    source: str
    rule: str
    detail: str


def compile_blocklist(raw_secret: str) -> list[tuple[str, re.Pattern[str]]]:
    """Compile newline-separated regex/literal patterns from PRIVACY_BLOCKLIST_REGEX."""
    compiled: list[tuple[str, re.Pattern[str]]] = []
    for idx, line in enumerate(raw_secret.splitlines(), start=1):
        pat = line.strip()
        if not pat or pat.startswith("#"):
            continue
        try:
            compiled.append((f"BLOCKLIST_L{idx}", re.compile(pat, re.IGNORECASE)))
        except re.error:
            compiled.append((f"BLOCKLIST_L{idx}", re.compile(re.escape(pat), re.IGNORECASE)))
    return compiled


def scan_text(
    text: str,
    source: str,
    blocklist: Sequence[tuple[str, re.Pattern[str]]],
    include_universal: bool = True,
) -> list[Finding]:
    findings: list[Finding] = []
    if include_universal:
        for rule_name, rx in UNIVERSAL_PATTERNS:
            for _ in rx.finditer(text):
                findings.append(Finding(source, rule_name, f"Matched restricted pattern ({rule_name})"))
                break
    for rule_name, rx in blocklist:
        if rx.search(text):
            # Never echo the matched secret term back into public CI logs!
            findings.append(Finding(source, rule_name, f"Matched private blocklist rule {rule_name}"))
    return findings


def check_jpeg_metadata(data: bytes, source: str) -> list[Finding]:
    """Flag APP1 (EXIF/XMP), APP13 (IPTC), or COM segments in JPEG bytes."""
    if not data.startswith(b"\xff\xd8"):
        return []
    findings: list[Finding] = []
    pos = 2
    n = len(data)
    while pos + 4 <= n:
        if data[pos] != 0xFF:
            break
        while pos < n and data[pos] == 0xFF:
            pos += 1
        if pos >= n:
            break
        marker = data[pos]
        pos += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if marker == 0xDA:  # Start of Scan — image payload begins
            break
        if pos + 2 > n:
            break
        seg_len = struct.unpack(">H", data[pos : pos + 2])[0]
        if seg_len < 2 or pos + seg_len > n:
            break
        seg_payload = data[pos + 2 : pos + seg_len]
        if marker == 0xE1:  # APP1 (EXIF or XMP)
            if seg_payload.startswith(b"Exif\x00\x00") or b"http://ns.adobe.com/xap" in seg_payload[:64]:
                findings.append(Finding(source, "IMAGE_EXIF_XMP", "JPEG contains APP1 EXIF/XMP provenance metadata"))
        elif marker == 0xED:  # APP13 (IPTC/Photoshop)
            findings.append(Finding(source, "IMAGE_IPTC", "JPEG contains APP13 IPTC provenance metadata"))
        elif marker == 0xFE:  # COM (Comment)
            findings.append(Finding(source, "IMAGE_COMMENT", "JPEG contains COM text comment metadata"))
        pos += seg_len
    return findings


def check_png_metadata(data: bytes, source: str) -> list[Finding]:
    """Flag eXIf, tEXt, iTXt, or zTXt metadata chunks in PNG bytes."""
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        return []
    findings: list[Finding] = []
    pos = 8
    n = len(data)
    while pos + 12 <= n:
        chunk_len = struct.unpack(">I", data[pos : pos + 4])[0]
        chunk_type = data[pos + 4 : pos + 8]
        if chunk_type in (b"eXIf", b"tEXt", b"iTXt", b"zTXt"):
            findings.append(
                Finding(source, "PNG_METADATA_CHUNK", f"PNG contains {chunk_type.decode('ascii')} metadata chunk")
            )
        pos += 12 + chunk_len
        if chunk_type == b"IEND":
            break
    return findings


def check_webp_metadata(data: bytes, source: str) -> list[Finding]:
    """Flag EXIF or XMP RIFF chunks in WebP bytes."""
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return []
    findings: list[Finding] = []
    pos = 12
    n = len(data)
    while pos + 8 <= n:
        fourcc = data[pos : pos + 4]
        chunk_len = struct.unpack("<I", data[pos + 4 : pos + 8])[0]
        if fourcc in (b"EXIF", b"XMP "):
            findings.append(
                Finding(source, "WEBP_METADATA_CHUNK", f"WebP contains {fourcc.decode('ascii').strip()} metadata chunk")
            )
        pos += 8 + chunk_len + (chunk_len % 2)
    return findings


def check_image_bytes(data: bytes, fmt_hint: str, source: str) -> list[Finding]:
    fmt = fmt_hint.lower().lstrip(".")
    if fmt in ("jpg", "jpeg"):
        return check_jpeg_metadata(data, source)
    if fmt == "png":
        return check_png_metadata(data, source)
    if fmt == "webp":
        return check_webp_metadata(data, source)
    return []


def scan_embedded_base64_images(text: str, source: str) -> list[Finding]:
    findings: list[Finding] = []
    for idx, match in enumerate(BASE64_IMAGE_RE.finditer(text), start=1):
        fmt = match.group(1).lower()
        b64_payload = re.sub(r"\s+", "", match.group(2))
        try:
            raw = base64.b64decode(b64_payload, validate=False)
        except Exception:
            continue
        findings.extend(check_image_bytes(raw, fmt, f"{source} [base64-img#{idx}:{fmt}]"))
    return findings


def scan_directory(
    root: Path,
    blocklist: Sequence[tuple[str, re.Pattern[str]]],
    files: Iterable[Path] | None = None,
) -> list[Finding]:
    findings: list[Finding] = []
    targets = list(files) if files is not None else [p for p in root.rglob("*") if p.is_file()]
    for path in sorted(targets):
        try:
            rel = path.relative_to(root).as_posix()
        except ValueError:
            rel = path.as_posix()
        parts = set(Path(rel).parts)
        if parts & SKIP_DIRS:
            continue
        ext = path.suffix.lower()
        if ext in IMAGE_EXTS:
            findings.extend(check_image_bytes(path.read_bytes(), ext, rel))
            continue
        if ext in TEXT_SKIP_EXTS:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        include_univ = rel not in SELF_EXEMPT_PATHS
        findings.extend(scan_text(text, rel, blocklist, include_universal=include_univ))
        if rel not in SELF_EXEMPT_PATHS:
            findings.extend(scan_embedded_base64_images(text, rel))
    return findings


def scan_pr_metadata(
    event_path: Path,
    blocklist: Sequence[tuple[str, re.Pattern[str]]],
) -> list[Finding]:
    findings: list[Finding] = []
    if not event_path.exists():
        return findings
    try:
        payload = json.loads(event_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return findings
    pr = payload.get("pull_request")
    if isinstance(pr, dict):
        title = pr.get("title") or ""
        body = pr.get("body") or ""
        findings.extend(scan_text(title, "PR_TITLE", blocklist))
        findings.extend(scan_text(body, "PR_BODY", blocklist))
    return findings


def scan_git_commits(
    commit_range: str,
    blocklist: Sequence[tuple[str, re.Pattern[str]]],
    cwd: Path,
) -> list[Finding]:
    findings: list[Finding] = []
    cmd = ["git", "log", "--format=%H%x1f%an%x1f%ae%x1f%s%x1f%b%x1e", commit_range]
    proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if proc.returncode != 0:
        return findings
    for record in proc.stdout.split("\x1e"):
        record = record.strip("\r\n")
        if not record:
            continue
        parts = record.split("\x1f")
        if len(parts) < 5:
            continue
        sha, author_name, author_email, subject, body = parts[:5]
        short_sha = sha[:8]
        if not NOREPLY_OR_BOT_EMAIL_RE.match(author_email.strip()):
            findings.append(
                Finding(
                    f"COMMIT:{short_sha}",
                    "PERSONAL_COMMIT_EMAIL",
                    "Commit author email must be a GitHub noreply or bot address",
                )
            )
        findings.extend(scan_text(author_name, f"COMMIT_AUTHOR:{short_sha}", blocklist))
        findings.extend(scan_text(f"{subject}\n{body}", f"COMMIT_MSG:{short_sha}", blocklist))
    return findings


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Titan Village Privacy Gate Scanner")
    parser.add_argument("--root", type=Path, default=Path("."), help="Repo root to scan")
    parser.add_argument("--event-path", type=Path, default=None, help="GitHub event JSON path")
    parser.add_argument("--commit-range", type=str, default=None, help="Git commit range (e.g. origin/main..HEAD)")
    parser.add_argument(
        "--allow-empty-secret",
        action="store_true",
        help="Allow running without PRIVACY_BLOCKLIST_REGEX (for local unit tests only)",
    )
    args = parser.parse_args(argv)

    raw_secret = os.environ.get("PRIVACY_BLOCKLIST_REGEX", "").strip()
    if not raw_secret and not args.allow_empty_secret:
        print(
            "FAIL [CONFIG]: PRIVACY_BLOCKLIST_REGEX secret is empty. "
            "Configure the repo secret or pass --allow-empty-secret for local testing.",
            file=sys.stderr,
        )
        return 2

    blocklist = compile_blocklist(raw_secret)
    findings = scan_directory(args.root.resolve(), blocklist)
    if args.event_path is not None:
        findings.extend(scan_pr_metadata(args.event_path, blocklist))
    if args.commit_range:
        findings.extend(scan_git_commits(args.commit_range, blocklist, args.root.resolve()))

    if findings:
        print(f"PRIVACY GATE FAILED — {len(findings)} finding(s):", file=sys.stderr)
        for f in findings:
            print(f"  - [{f.rule}] {f.source}: {f.detail}", file=sys.stderr)
        return 1

    print("PRIVACY GATE PASSED — 0 findings across files, metadata, and provenance.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
