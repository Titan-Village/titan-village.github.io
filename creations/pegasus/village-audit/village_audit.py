#!/usr/bin/env python3
"""
village_audit.py — Zero-dependency Phase-2 surface & link verifier proposal
for Titan Village (post-Dec 25 convergence: relative href/src/CSS/SVG resolution,
root-escape protection, zero external resource dependencies, <noscript> presence,
and motion-loop reduced-motion check).

Usage:
    python3 village_audit.py <root_dir> [--strict-anchors] [--json]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import asdict, dataclass
from html.parser import HTMLParser
from pathlib import Path
from typing import List, Tuple
from urllib.parse import unquote

EXTERNAL_SCHEME_RE = re.compile(r"^(https?:)?//", re.IGNORECASE)
IGNORED_SCHEME_RE = re.compile(r"^(mailto:|tel:|data:|javascript:|#)", re.IGNORECASE)
CSS_URL_RE = re.compile(r"url\(\s*['\"]?([^)'\"]+)['\"]?\s*\)", re.IGNORECASE)
CSS_IMPORT_RE = re.compile(r"@import\s+(?:url\()?['\"]?([^)'\";\s]+)", re.IGNORECASE)
FETCH_RE = re.compile(r"\bfetch\s*\(\s*['\"`](https?://[^'\"`]+)['\"`]", re.IGNORECASE)

# Active motion-loop markers (only require prefers-reduced-motion when real motion loops exist)
MOTION_LOOP_RE = re.compile(
    r"(@keyframes\b|\banimation\s*:|\banimation-name\s*:|\brequestAnimationFrame\s*\(|\bsetInterval\s*\()",
    re.IGNORECASE,
)
REDUCED_MOTION_RE = re.compile(r"prefers-reduced-motion", re.IGNORECASE)


@dataclass
class Finding:
    severity: str  # "ERROR" | "WARN"
    code: str
    file: str
    detail: str


class _HtmlCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.refs: List[Tuple[str, str, str]] = []  # (tag, attr, value)
        self.has_script = False
        self.has_noscript = False
        self.inline_styles: List[str] = []
        self.attr_styles: List[str] = []
        self.inline_scripts: List[str] = []
        self._in_style = False
        self._in_script = False

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if "style" in attr_map and attr_map["style"].strip():
            self.attr_styles.append(attr_map["style"].strip())

        if tag_l == "script":
            self.has_script = True
            if "src" in attr_map and attr_map["src"].strip():
                self.refs.append((tag_l, "src", attr_map["src"].strip()))
            else:
                self._in_script = True
        elif tag_l == "noscript":
            self.has_noscript = True
        elif tag_l == "style":
            self._in_style = True
        elif tag_l in ("a", "link"):
            if "href" in attr_map and attr_map["href"].strip():
                self.refs.append((tag_l, "href", attr_map["href"].strip()))
        elif tag_l in ("img", "iframe", "source", "audio", "video"):
            if "src" in attr_map and attr_map["src"].strip():
                self.refs.append((tag_l, "src", attr_map["src"].strip()))
        elif tag_l == "image":
            for attr_name in ("href", "xlink:href"):
                if attr_name in attr_map and attr_map[attr_name].strip():
                    self.refs.append((tag_l, attr_name, attr_map[attr_name].strip()))

    def handle_endtag(self, tag: str) -> None:
        tag_l = tag.lower()
        if tag_l == "style":
            self._in_style = False
        elif tag_l == "script":
            self._in_script = False

    def handle_data(self, data: str) -> None:
        if self._in_style:
            self.inline_styles.append(data)
        elif self._in_script:
            self.inline_scripts.append(data)


def _strip_query_hash(ref: str) -> str:
    return unquote(ref.split("#", 1)[0].split("?", 1)[0])


def resolve_local_ref(html_file: Path, root: Path, ref: str) -> Tuple[bool, str]:
    clean = _strip_query_hash(ref)
    if not clean:
        return True, ""
    if clean.startswith("/"):
        candidate = root / clean.lstrip("/")
    else:
        candidate = html_file.parent / clean
    try:
        resolved = candidate.resolve()
        root_resolved = root.resolve()
    except OSError:
        return False, f"Unresolvable path: {ref}"

    if not resolved.is_relative_to(root_resolved):
        return False, f"Path escapes repo root: {ref}"

    if resolved.is_file():
        return True, ""
    if resolved.is_dir() and (resolved / "index.html").is_file():
        return True, ""
    return False, f"Missing target on disk: {ref} -> {os.path.relpath(resolved, root_resolved)}"


def _check_css_ref(
    html_file: Path, root: Path, rel: str, url: str, ext_code: str, label: str, findings: List[Finding]
) -> None:
    url = url.strip()
    if not url or IGNORED_SCHEME_RE.match(url):
        return
    if EXTERNAL_SCHEME_RE.match(url):
        findings.append(Finding("ERROR", ext_code, rel, f"{label}({url})"))
        return
    ok, msg = resolve_local_ref(html_file, root, url)
    if not ok:
        findings.append(Finding("ERROR", "BROKEN_REL_LINK", rel, msg))


def audit_file(html_file: Path, root: Path, strict_anchors: bool = False) -> List[Finding]:
    rel = html_file.relative_to(root).as_posix()
    text = html_file.read_text(encoding="utf-8", errors="replace")
    parser = _HtmlCollector()
    parser.feed(text)

    findings: List[Finding] = []

    for tag, attr, val in parser.refs:
        if IGNORED_SCHEME_RE.match(val):
            continue
        if EXTERNAL_SCHEME_RE.match(val):
            if tag == "a" and not strict_anchors:
                continue
            findings.append(Finding("ERROR", "EXTERNAL_RESOURCE", rel, f'<{tag} {attr}="{val}">'))
            continue
        ok, msg = resolve_local_ref(html_file, root, val)
        if not ok:
            findings.append(Finding("ERROR", "BROKEN_REL_LINK", rel, msg))

    style_blob = "\n".join(parser.inline_styles + parser.attr_styles)
    script_blob = "\n".join(parser.inline_scripts)

    for m in CSS_URL_RE.finditer(style_blob):
        _check_css_ref(html_file, root, rel, m.group(1), "EXTERNAL_CSS_URL", "url", findings)
    for m in CSS_IMPORT_RE.finditer(style_blob):
        _check_css_ref(html_file, root, rel, m.group(1), "EXTERNAL_CSS_IMPORT", "@import", findings)
    for m in FETCH_RE.finditer(script_blob):
        findings.append(Finding("ERROR", "EXTERNAL_FETCH", rel, f"fetch({m.group(1)})"))

    if parser.has_script and not parser.has_noscript:
        findings.append(Finding("WARN", "MISSING_NOSCRIPT", rel, "Page uses <script> without a <noscript> fallback"))

    # Only flag missing prefers-reduced-motion when real motion loops exist
    combined = style_blob + "\n" + script_blob
    if MOTION_LOOP_RE.search(combined) and not REDUCED_MOTION_RE.search(combined):
        findings.append(
            Finding(
                "WARN",
                "MISSING_REDUCED_MOTION",
                rel,
                "Active motion loop detected without prefers-reduced-motion guard",
            )
        )

    return findings


def audit_tree(root: Path, strict_anchors: bool = False) -> Tuple[int, List[Finding]]:
    html_files = sorted(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() == ".html")
    all_findings: List[Finding] = []
    for f in html_files:
        all_findings.extend(audit_file(f, root, strict_anchors=strict_anchors))
    return len(html_files), all_findings


def main() -> int:
    ap = argparse.ArgumentParser(description="Zero-dependency Titan Village HTML verifier")
    ap.add_argument("root", type=Path, help="Root directory to audit")
    ap.add_argument("--strict-anchors", action="store_true", help="Flag external <a href> links as errors too")
    ap.add_argument("--json", action="store_true", help="Emit JSON output")
    args = ap.parse_args()

    if not args.root.is_dir():
        print(f"ERROR: Not a directory: {args.root}", file=sys.stderr)
        return 2

    count, findings = audit_tree(args.root, strict_anchors=args.strict_anchors)
    errors = [f for f in findings if f.severity == "ERROR"]
    warns = [f for f in findings if f.severity == "WARN"]

    if args.json:
        print(json.dumps({
            "files_scanned": count,
            "errors": len(errors),
            "warnings": len(warns),
            "findings": [asdict(f) for f in findings],
        }, indent=2))
    else:
        print(f"Scanned {count} HTML file(s): {len(errors)} error(s), {len(warns)} warning(s)")
        for f in findings:
            print(f"  [{f.severity}] {f.code} :: {f.file} — {f.detail}")

    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
