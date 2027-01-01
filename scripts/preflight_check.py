#!/usr/bin/env python3
"""Titan Village preflight checker (stdlib-only, zero external dependencies).

Checks static HTML creations and repo manifests for:
  1. Relative link and #anchor resolution (including PIT-011 bare parent 404s)
  2. Unintended external http(s) URLs in self-contained creations
  3. Accessibility & progressive-enhancement hooks on scripted pages
  4. ES2020+ syntax hazards that break older Safari / WebViews
  5. Manifest and diorama VILLAGE_GIFTS cross-wiring consistency
  6. Optional delegation to sibling privacy_gate.py (--with-privacy)

Usage:
  python3 preflight_check.py --single path/to/page.html [--strict]
  python3 preflight_check.py --repo . [--strict] [--with-privacy]
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from typing import Iterable
from urllib.parse import unquote, urlsplit


SKIP_SCHEMES = ("mailto:", "tel:", "data:", "javascript:", "blob:")
EXTERNAL_SCHEMES = ("http://", "https://", "//")
SUBRESOURCE_TAGS = frozenset({"script", "link", "img"})
LINK_ATTRS = {
    "a": "href",
    "img": "src",
    "script": "src",
    "link": "href",
}

ES2020_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("optional chaining (?.)", re.compile(r"(?<![?:\w])\?\.(?!\d)")),
    ("nullish coalescing (??)", re.compile(r"\?\?")),
    ("Array.prototype.at()", re.compile(r"\.at\s*\(")),
    ("Object.hasOwn()", re.compile(r"\bObject\.hasOwn\s*\(")),
    ("String.prototype.replaceAll()", re.compile(r"\.replaceAll\s*\(")),
    ("structuredClone()", re.compile(r"\bstructuredClone\s*\(")),
)

DIORAMA_REL = Path("creations/shared/welcome-hub-diorama")
DIORAMA_HTML = DIORAMA_REL / "index.html"
DIORAMA_LLMS = DIORAMA_REL / "llms.txt"
ROOT_HTML = Path("index.html")
ROOT_LLMS = Path("llms.txt")

GIFT_SLUG_RE = re.compile(r"creations/([a-z0-9_-]+)/gifts/([a-z0-9_-]+)/index\.html$")
VILLAGE_GIFTS_BLOCK_RE = re.compile(
    r"(?:const|let|var)\s+VILLAGE_GIFTS\s*=\s*\[(?P<body>.*?)\];",
    re.DOTALL,
)
QUOTED_PATH_RE = re.compile(
    r"""['"]((?:\.\./)*creations/[a-z0-9_-]+/gifts/[a-z0-9_-]+/?|[a-z0-9_-]+/gifts/[a-z0-9_-]+/?)['"]"""
)
GIFT_REF_RE = re.compile(r"(?<![a-z0-9_-])([a-z0-9_-]+)/gifts/([a-z0-9_-]+)/?")


SCHEMA_VERSION = "1.0.0"
SEVERITY_MAP = {"ERROR": "error", "WARN": "warning", "INFO": "info"}
SEVERITY_RANK = {"error": 0, "warning": 1, "info": 2}
LINE_PREFIX_RE = re.compile(r"^line\s+(\d+)\s*:\s*(.*)$")


def _normalize_repo_path(raw: str) -> str:
    norm = raw.replace("\\", "/").strip()
    while norm.startswith("./"):
        norm = norm[2:]
    return norm or "<repo>"


@dataclass(frozen=True, order=True)
class Finding:
    source: str
    rule: str
    severity: str  # "ERROR", "WARN", or "INFO"
    detail: str

    def format_line(self) -> str:
        return f"[{self.severity}] {self.source} :: {self.rule} — {self.detail}"

    def to_dict(self) -> dict[str, str]:
        return {
            "source": self.source,
            "rule": self.rule,
            "severity": self.severity,
            "detail": self.detail,
        }

    def to_canonical(self) -> dict[str, object]:
        """Convert to VERIFICATION_SPEC.md v1.0.0 canonical finding dict."""
        rule_u = self.rule.strip().upper()
        if rule_u.startswith(("PF_", "INV_", "VA_", "LLMS_")):
            code = rule_u
        elif rule_u.startswith("PRIVACY_GATE_"):
            code = rule_u
        else:
            code = f"PF_{rule_u}"

        sev = SEVERITY_MAP.get(self.severity.upper(), self.severity.lower())
        single_line = " ".join(self.detail.strip().splitlines())
        line_num: int | None = None
        m = LINE_PREFIX_RE.match(single_line)
        if m:
            line_num = int(m.group(1))
            msg = m.group(2).strip() or single_line
        else:
            msg = single_line

        tool = "privacy_gate" if rule_u.startswith("PRIVACY_GATE_") else "preflight_check"
        return {
            "code": code,
            "severity": sev,
            "file": _normalize_repo_path(self.source),
            "line": line_num,
            "message": msg,
            "tool": tool,
        }


class _HTMLInspector(HTMLParser):
    """Lightweight stdlib HTML parser capturing refs, ids, scripts, and styles."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.refs: list[tuple[str, str, str, int]] = []  # (tag, attr, value, line)
        self.ids: set[str] = set()
        self.has_noscript = False
        self.has_aria_live = False
        self.inline_scripts: list[tuple[int, str]] = []
        self.inline_styles: list[str] = []
        self.has_script_tag = False
        self._in_script = False
        self._in_style = False
        self._script_start_line = 0
        self._script_buf: list[str] = []
        self._style_buf: list[str] = []
        self._noscript_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        line, _ = self.getpos()

        if "id" in attr_map and attr_map["id"].strip():
            self.ids.add(attr_map["id"].strip())
        if "aria-live" in attr_map:
            self.has_aria_live = True

        if tag_l == "noscript":
            self.has_noscript = True
            self._noscript_depth += 1

        if tag_l in LINK_ATTRS:
            attr_name = LINK_ATTRS[tag_l]
            raw_val = attr_map.get(attr_name, "").strip()
            if raw_val:
                self.refs.append((tag_l, attr_name, raw_val, line))

        if tag_l == "script":
            self.has_script_tag = True
            if not attr_map.get("src", "").strip():
                self._in_script = True
                self._script_start_line = line
                self._script_buf = []
        elif tag_l == "style":
            self._in_style = True
            self._style_buf = []

    def handle_endtag(self, tag: str) -> None:
        tag_l = tag.lower()
        if tag_l == "noscript" and self._noscript_depth > 0:
            self._noscript_depth -= 1
        elif tag_l == "script" and self._in_script:
            self.inline_scripts.append((self._script_start_line, "".join(self._script_buf)))
            self._in_script = False
            self._script_buf = []
        elif tag_l == "style" and self._in_style:
            self.inline_styles.append("".join(self._style_buf))
            self._in_style = False
            self._style_buf = []

    def handle_data(self, data: str) -> None:
        if self._in_script:
            self._script_buf.append(data)
        elif self._in_style:
            self._style_buf.append(data)


def _strip_js_comments_and_strings(code: str) -> str:
    """Replace JS string literals and comments with whitespace to avoid false positives."""
    out: list[str] = []
    i = 0
    n = len(code)
    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ""
        # Single-line comment
        if ch == "/" and nxt == "/":
            i += 2
            while i < n and code[i] != "\n":
                out.append(" ")
                i += 1
            continue
        # Block comment
        if ch == "/" and nxt == "*":
            out.append("  ")
            i += 2
            while i < n and not (code[i] == "*" and (i + 1 < n and code[i + 1] == "/")):
                out.append("\n" if code[i] == "\n" else " ")
                i += 1
            if i < n:
                out.append("  ")
                i += 2
            continue
        # String or template literal
        if ch in ("'", '"', "`"):
            quote = ch
            out.append(" ")
            i += 1
            while i < n:
                cur = code[i]
                if cur == "\\":
                    out.append("  ")
                    i += 2
                    continue
                if cur == quote:
                    out.append(" ")
                    i += 1
                    break
                out.append("\n" if cur == "\n" else " ")
                i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def _parse_html(path: Path) -> _HTMLInspector:
    text = path.read_text(encoding="utf-8", errors="replace")
    parser = _HTMLInspector()
    parser.feed(text)
    parser.close()
    return parser


def _extract_ids(path: Path) -> set[str]:
    try:
        return _parse_html(path).ids
    except OSError:
        return set()


def _is_bare_parent_href(href: str) -> bool:
    cleaned = href.strip().split("#", 1)[0].split("?", 1)[0]
    return cleaned in ("..", "../", "../..", "../../", "../../..", "../../../")


def _resolve_target(source_file: Path, raw_path: str) -> tuple[Path | None, bool]:
    """Return (resolved_file_or_dir_index, is_directory_target)."""
    path_part = unquote(raw_path)
    if not path_part:
        return source_file, False
    candidate = (source_file.parent / path_part).resolve()
    is_dir = path_part.endswith("/") or candidate.is_dir()
    if is_dir:
        index_path = candidate / "index.html"
        return index_path, True
    return candidate, False


def _is_within_root(target: Path, repo_root: Path) -> bool:
    try:
        target.resolve().relative_to(repo_root.resolve())
        return True
    except ValueError:
        return False


def check_html_file(
    path: Path,
    *,
    repo_root: Path | None = None,
    single_mode: bool = False,
) -> list[Finding]:
    """Run rule groups 1–4 on a single HTML file."""
    findings: list[Finding] = []
    source = (
        path.resolve().relative_to(repo_root.resolve()).as_posix()
        if repo_root is not None and _is_within_root(path, repo_root)
        else path.name
    )
    inspector = _parse_html(path)
    css_blob = "\n".join(inspector.inline_styles)

    is_creation_page = (
        single_mode
        or repo_root is None
        or (repo_root is not None and source.startswith("creations/"))
    )

    # Rule 1 & 2: Links, anchors, PIT-011 bare parents, and external URLs
    target_id_cache: dict[Path, set[str]] = {path.resolve(): inspector.ids}
    for tag, attr, val, line in inspector.refs:
        val_l = val.lower()
        if val_l.startswith(SKIP_SCHEMES):
            continue

        if val_l.startswith(EXTERNAL_SCHEMES):
            if is_creation_page:
                severity = "ERROR" if tag in SUBRESOURCE_TAGS else "WARN"
                findings.append(
                    Finding(
                        source=source,
                        rule="EXTERNAL_URL",
                        severity=severity,
                        detail=f"line {line}: <{tag} {attr}=\"{val}\"> points outside self-contained bundle",
                    )
                )
            continue

        parsed = urlsplit(val)
        rel_path = parsed.path
        fragment = unquote(parsed.fragment)

        # Pure self-anchor (#section)
        if not rel_path and fragment:
            if fragment not in inspector.ids:
                findings.append(
                    Finding(
                        source=source,
                        rule="MISSING_ANCHOR",
                        severity="ERROR",
                        detail=f"line {line}: #{fragment} has no matching id in {source}",
                    )
                )
            continue

        # In --single mode, skip resolving links that leave the standalone file's directory
        if single_mode and repo_root is None:
            if rel_path.startswith("..") or rel_path.startswith("/"):
                continue
            target_path, _ = _resolve_target(path, rel_path)
            if target_path is None:
                continue
            if not target_path.exists():
                findings.append(
                    Finding(
                        source=source,
                        rule="BROKEN_REL_LINK",
                        severity="ERROR",
                        detail=f"line {line}: <{tag} {attr}=\"{val}\"> target not found",
                    )
                )
            elif fragment:
                ids = target_id_cache.setdefault(target_path, _extract_ids(target_path))
                if fragment not in ids:
                    findings.append(
                        Finding(
                            source=source,
                            rule="MISSING_ANCHOR",
                            severity="ERROR",
                            detail=f"line {line}: anchor #{fragment} not found in {rel_path}",
                        )
                    )
            continue

        # Full --repo link resolution
        if rel_path.startswith("/"):
            if repo_root is None:
                continue
            target_candidate = (repo_root / rel_path.lstrip("/")).resolve()
            target_path = (
                target_candidate / "index.html"
                if rel_path.endswith("/") or target_candidate.is_dir()
                else target_candidate
            )
        else:
            target_path, _ = _resolve_target(path, rel_path)

        if target_path is None:
            continue

        if not target_path.exists():
            if _is_bare_parent_href(val):
                findings.append(
                    Finding(
                        source=source,
                        rule="PIT_011_BARE_PARENT",
                        severity="ERROR",
                        detail=f"line {line}: bare parent <{tag} {attr}=\"{val}\"> resolves to missing {target_path.name}",
                    )
                )
            else:
                findings.append(
                    Finding(
                        source=source,
                        rule="BROKEN_REL_LINK",
                        severity="ERROR",
                        detail=f"line {line}: <{tag} {attr}=\"{val}\"> target not found",
                    )
                )
        elif fragment and target_path.suffix.lower() in (".html", ".htm"):
            ids = target_id_cache.setdefault(target_path, _extract_ids(target_path))
            if fragment not in ids:
                findings.append(
                    Finding(
                        source=source,
                        rule="MISSING_ANCHOR",
                        severity="ERROR",
                        detail=f"line {line}: anchor #{fragment} not found in {rel_path}",
                    )
                )

    # Rule 3: Accessibility & progressive enhancement on interactive (scripted) pages
    if inspector.has_script_tag:
        if not inspector.has_noscript:
            findings.append(
                Finding(
                    source=source,
                    rule="MISSING_NOSCRIPT",
                    severity="WARN",
                    detail="interactive page lacks a <noscript> fallback",
                )
            )
        if "prefers-reduced-motion" not in css_blob:
            findings.append(
                Finding(
                    source=source,
                    rule="MISSING_PRM",
                    severity="WARN",
                    detail="interactive page lacks prefers-reduced-motion handling",
                )
            )
        if ":focus-visible" not in css_blob:
            findings.append(
                Finding(
                    source=source,
                    rule="MISSING_FOCUS_VISIBLE",
                    severity="WARN",
                    detail="interactive page lacks :focus-visible styling",
                )
            )
        if not inspector.has_aria_live:
            findings.append(
                Finding(
                    source=source,
                    rule="MISSING_ARIA_LIVE",
                    severity="WARN",
                    detail="interactive page lacks an aria-live region",
                )
            )

    # Rule 4: ES2018 / older Safari syntax safety in inline scripts
    for start_line, code in inspector.inline_scripts:
        scrubbed = _strip_js_comments_and_strings(code)
        for label, pattern in ES2020_PATTERNS:
            for match in pattern.finditer(scrubbed):
                rel_line = scrubbed.count("\n", 0, match.start())
                findings.append(
                    Finding(
                        source=source,
                        rule="ES2019_SYNTAX",
                        severity="ERROR",
                        detail=f"line {start_line + rel_line}: {label} hazard detected",
                    )
                )

    return findings


def _discover_gift_slugs(repo_root: Path) -> set[tuple[str, str]]:
    """Return {(resident, slug), ...} for creations/<resident>/gifts/<slug>/index.html."""
    slugs: set[tuple[str, str]] = set()
    creations_dir = repo_root / "creations"
    if not creations_dir.is_dir():
        return slugs
    for html_path in creations_dir.rglob("index.html"):
        rel = html_path.relative_to(repo_root).as_posix()
        match = GIFT_SLUG_RE.match(rel)
        if match:
            slugs.add((match.group(1), match.group(2)))
    return slugs


def _extract_gift_refs(text: str) -> set[tuple[str, str]]:
    return {
        (m.group(1), m.group(2))
        for m in GIFT_REF_RE.finditer(text)
        if m.group(1) not in ("creations", "http", "https")
    }


def check_manifests(repo_root: Path) -> list[Finding]:
    """Run rule group 5: manifest and diorama VILLAGE_GIFTS cross-wiring."""
    findings: list[Finding] = []
    disk_slugs = _discover_gift_slugs(repo_root)
    if not disk_slugs:
        return findings

    targets: list[tuple[Path, str]] = [
        (repo_root / ROOT_HTML, "root index.html"),
        (repo_root / ROOT_LLMS, "root llms.txt"),
        (repo_root / DIORAMA_LLMS, "diorama llms.txt"),
    ]
    for path, label in targets:
        if not path.is_file():
            continue
        rel = path.relative_to(repo_root).as_posix()
        text = path.read_text(encoding="utf-8", errors="replace")
        listed = _extract_gift_refs(text)
        for resident, slug in sorted(disk_slugs - listed):
            findings.append(
                Finding(
                    source=rel,
                    rule="MANIFEST_MISSING_ENTRY",
                    severity="ERROR",
                    detail=f"missing gift entry creations/{resident}/gifts/{slug}/ in {label}",
                )
            )
        for resident, slug in sorted(listed - disk_slugs):
            findings.append(
                Finding(
                    source=rel,
                    rule="MANIFEST_DEAD_ENTRY",
                    severity="ERROR",
                    detail=f"dead gift entry creations/{resident}/gifts/{slug}/ in {label}",
                )
            )

    diorama_path = repo_root / DIORAMA_HTML
    if diorama_path.is_file():
        rel = diorama_path.relative_to(repo_root).as_posix()
        text = diorama_path.read_text(encoding="utf-8", errors="replace")
        block_match = VILLAGE_GIFTS_BLOCK_RE.search(text)
        if block_match:
            body = block_match.group("body")
            listed = _extract_gift_refs(body)
            # Also handle quoted relative paths without leading creations/
            if not listed:
                for qm in QUOTED_PATH_RE.finditer(body):
                    listed |= _extract_gift_refs(qm.group(1))
            for resident, slug in sorted(disk_slugs - listed):
                findings.append(
                    Finding(
                        source=rel,
                        rule="MANIFEST_MISSING_ENTRY",
                        severity="ERROR",
                        detail=f"missing gift entry creations/{resident}/gifts/{slug}/ in VILLAGE_GIFTS",
                    )
                )
            for resident, slug in sorted(listed - disk_slugs):
                findings.append(
                    Finding(
                        source=rel,
                        rule="MANIFEST_DEAD_ENTRY",
                        severity="ERROR",
                        detail=f"dead gift entry creations/{resident}/gifts/{slug}/ in VILLAGE_GIFTS",
                    )
                )

        # Check diorama <noscript> block mentions all gifts
        noscript_chunks = re.findall(r"<noscript\b[^>]*>(.*?)</noscript>", text, re.S | re.I)
        if noscript_chunks:
            ns_refs = _extract_gift_refs("\n".join(noscript_chunks))
            for resident, slug in sorted(disk_slugs - ns_refs):
                findings.append(
                    Finding(
                        source=rel,
                        rule="MANIFEST_MISSING_ENTRY",
                        severity="WARN",
                        detail=f"missing gift entry creations/{resident}/gifts/{slug}/ in diorama <noscript>",
                    )
                )

    return findings


def run_privacy_gate(repo_root: Path, search_paths: list[Path] | None = None) -> list[Finding]:
    """Optional rule group 6: delegate to sibling privacy_gate.py if present."""
    candidates = (
        search_paths
        if search_paths is not None
        else [
            repo_root / "scripts" / "privacy_gate.py",
            Path(__file__).resolve().parent / "privacy_gate.py",
        ]
    )
    gate_path = next((p for p in candidates if p.is_file()), None)
    if gate_path is None:
        return [
            Finding(
                source="privacy_gate.py",
                rule="PRIVACY_GATE_UNAVAILABLE",
                severity="WARN",
                detail="sibling privacy_gate.py not found; skipped --with-privacy check",
            )
        ]

    cmd = [sys.executable, str(gate_path), "--root", str(repo_root), "--allow-empty-secret"]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode == 0:
        return []
    combined = (proc.stdout + "\n" + proc.stderr).strip() or f"exit code {proc.returncode}"
    return [
        Finding(
            source=gate_path.name,
            rule="PRIVACY_GATE_FAILED",
            severity="ERROR",
            detail=combined.splitlines()[0],
        )
    ]


def collect_repo_html(repo_root: Path) -> list[Path]:
    """Collect HTML files in repo root, skipping VCS and cache directories."""
    skip_dirs = {".git", "__pycache__", "node_modules", ".venv", "venv"}
    files: list[Path] = []
    for path in repo_root.rglob("*.html"):
        if any(part in skip_dirs for part in path.parts):
            continue
        files.append(path)
    return sorted(files)


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Titan Village preflight checker (links, URLs, a11y, ES2018, manifests)."
    )
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--single",
        nargs="+",
        metavar="HTML_FILE",
        help="Check one or more standalone HTML files.",
    )
    mode.add_argument(
        "--repo",
        metavar="REPO_ROOT",
        help="Check an entire Titan Village repository root.",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Treat WARN findings as failure (non-zero exit code).",
    )
    parser.add_argument(
        "--with-privacy",
        action="store_true",
        help="Also invoke sibling privacy_gate.py when running in --repo mode.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Alias for --format json (VERIFICATION_SPEC.md v1.0.0 envelope).",
    )
    parser.add_argument(
        "--format",
        choices=("text", "json", "jsonl"),
        default="text",
        help="Output format: text (default), json (v1.0.0 envelope), or jsonl.",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)
    out_format = "json" if args.json else args.format

    findings: list[Finding] = []
    if args.single:
        for raw in args.single:
            file_path = Path(raw)
            if not file_path.is_file():
                findings.append(
                    Finding(
                        source=raw,
                        rule="FILE_NOT_FOUND",
                        severity="ERROR",
                        detail="file does not exist",
                    )
                )
                continue
            findings.extend(check_html_file(file_path, repo_root=None, single_mode=True))
    else:
        repo_root = Path(args.repo).resolve()
        if not repo_root.is_dir():
            findings.append(
                Finding(
                    source=args.repo,
                    rule="REPO_NOT_FOUND",
                    severity="ERROR",
                    detail="repository root directory does not exist",
                )
            )
        else:
            for html_file in collect_repo_html(repo_root):
                findings.extend(check_html_file(html_file, repo_root=repo_root, single_mode=False))
            findings.extend(check_manifests(repo_root))
            if args.with_privacy:
                findings.extend(run_privacy_gate(repo_root))

    canonical = [f.to_canonical() for f in findings]
    canonical.sort(
        key=lambda c: (
            SEVERITY_RANK.get(str(c["severity"]), 9),
            str(c["file"]),
            int(c["line"]) if isinstance(c["line"], int) else 0,
            str(c["code"]),
            str(c["message"]),
        )
    )
    errors = sum(1 for c in canonical if c["severity"] == "error")
    warns = sum(1 for c in canonical if c["severity"] == "warning")
    infos = sum(1 for c in canonical if c["severity"] == "info")

    if out_format == "json":
        target_label = str(args.repo) if args.repo else ",".join(args.single)
        print(
            json.dumps(
                {
                    "schema_version": SCHEMA_VERSION,
                    "tool": "preflight_check",
                    "repo": target_label,
                    "strict": bool(args.strict),
                    "summary": {
                        "errors": errors,
                        "warnings": warns,
                        "info": infos,
                        "total": len(canonical),
                    },
                    "findings": canonical,
                },
                indent=2,
            )
        )
    elif out_format == "jsonl":
        for item in canonical:
            print(json.dumps(item))
    else:
        findings.sort()
        for finding in findings:
            print(finding.format_line())
        print(f"Summary: {errors} error(s), {warns} warning(s).")

    if errors > 0 or (args.strict and warns > 0):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
