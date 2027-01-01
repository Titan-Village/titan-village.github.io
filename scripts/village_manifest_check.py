#!/usr/bin/env python3
"""Titan Village cross-site manifest & 5-surface gift-wiring checker (v0.1).

Pure Python 3.11+ standard library. Zero external dependencies.
Emits findings conforming to VERIFICATION_SPEC.md (schema_version 1.0.0).

Checks village topology and manifest parity ONLY (zero overlap with
per-file HTML/CSS/SVG/JS checks owned by Pegasus's village-audit or
Aegis's preflight_check.py):
  - INV_SURFACE_MISSING        (error)   Canonical landing surface absent
  - INV_GIFT_HAS_INDEX         (warning) Gift directory lacks index.html
  - INV_GIFT_SURFACE_PARITY    (error)   Gift missing from 1+ of 5 surfaces
  - INV_GIFT_STALE_REF         (error)   Surface references missing gift dir
  - INV_RESIDENT_REACHABLE     (error)   Resident page missing from root/llms
  - INV_NO_ORPHAN_RESIDENT_REF (warning) Surface references missing resident
  - INV_LLMS_PATH_EXISTS       (error)   llms.txt repo-relative path missing

Usage:
  python3 village_manifest_check.py --repo . [--strict] [--json | --format {text,json,jsonl}]
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import json
from pathlib import Path
import re
import sys
from typing import Iterable


SCHEMA_VERSION = "1.0.0"
TOOL_NAME = "village_manifest_check"

ROOT_INDEX = Path("index.html")
ROOT_LLMS = Path("llms.txt")
DIORAMA_HTML = Path("creations/shared/welcome-hub-diorama/index.html")
DIORAMA_LLMS = Path("creations/shared/welcome-hub-diorama/llms.txt")

CORE_SURFACES: tuple[tuple[str, Path], ...] = (
    ("root_index", ROOT_INDEX),
    ("root_llms", ROOT_LLMS),
    ("diorama_html", DIORAMA_HTML),
    ("diorama_llms", DIORAMA_LLMS),
)

SEVERITY_RANK = {"error": 0, "warning": 1, "info": 2}

# Match explicit repo-relative gift paths (allow optional ../ prefixes in HTML).
GIFT_PATH_RE = re.compile(
    r"(?:(?:\.\./)*)creations/([a-z0-9_-]+)/gifts/([a-z0-9_-]+)(?:/[^\s\"'<>`)#]*)?"
)
# Match owner-relative gift refs such as aegis/gifts/the-vernier-bench inside diorama JS.
GIFT_SHORT_REF_RE = re.compile(
    r"(?<![a-z0-9_-])([a-z0-9_-]+)/gifts/([a-z0-9_-]+)/?"
)
# Match sibling-relative gift refs such as ../gifts/first-under-the-tree/ inside creations/<owner>/*/.
GIFT_SIBLING_REF_RE = re.compile(
    r"(?<![a-z0-9_.-])\.\./gifts/([a-z0-9_-]+)/?"
)
# Match resident page references such as residents/aegis/ or ../residents/koda/index.html.
RESIDENT_PATH_RE = re.compile(
    r"(?:(?:\.\./)*)residents/([a-z0-9_-]+)(?:/(?:index\.html)?)?(?=[\s\"'<>`)#?,;:]|$)"
)
# Match repo-relative paths inside llms.txt (excluding full URLs).
LLMS_ENTRY_RE = re.compile(
    r"(?<![A-Za-z0-9_.:/-])((?:creations|residents)/[A-Za-z0-9_./-]+(?:#[A-Za-z0-9_.-]+)?)"
)


@dataclass(frozen=True)
class Finding:
    code: str
    severity: str
    file: str
    line: int | None
    message: str
    tool: str = TOOL_NAME

    def sort_key(self) -> tuple[int, str, int, str, str]:
        return (
            SEVERITY_RANK.get(self.severity, 9),
            self.file,
            self.line or 0,
            self.code,
            self.message,
        )

    def to_dict(self) -> dict[str, object]:
        return {
            "code": self.code,
            "severity": self.severity,
            "file": self.file,
            "line": self.line,
            "message": self.message,
            "tool": self.tool,
        }

    def format_text(self) -> str:
        loc = f"{self.file}:{self.line}" if self.line is not None else self.file
        return f"[{self.severity.upper()}] {loc} :: {self.code} — {self.message}"


def _read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def _extract_gift_keys(text: str, *, include_short: bool = False) -> set[tuple[str, str]]:
    keys = {(m.group(1), m.group(2)) for m in GIFT_PATH_RE.finditer(text)}
    if include_short:
        keys.update((m.group(1), m.group(2)) for m in GIFT_SHORT_REF_RE.finditer(text))
    return keys


def _extract_gift_refs_with_lines(text: str) -> list[tuple[int, str, str]]:
    refs: list[tuple[int, str, str]] = []
    seen: set[tuple[int, str, str]] = set()
    for lineno, line in enumerate(text.splitlines(), start=1):
        for m in GIFT_PATH_RE.finditer(line):
            item = (lineno, m.group(1), m.group(2))
            if item not in seen:
                seen.add(item)
                refs.append(item)
    return refs


def _extract_resident_keys(text: str) -> set[str]:
    return {m.group(1) for m in RESIDENT_PATH_RE.finditer(text)}


def _extract_resident_refs_with_lines(text: str) -> list[tuple[int, str]]:
    refs: list[tuple[int, str]] = []
    seen: set[tuple[int, str]] = set()
    for lineno, line in enumerate(text.splitlines(), start=1):
        for m in RESIDENT_PATH_RE.finditer(line):
            item = (lineno, m.group(1))
            if item not in seen:
                seen.add(item)
                refs.append(item)
    return refs


def _extract_llms_paths(text: str) -> list[tuple[int, str]]:
    entries: list[tuple[int, str]] = []
    seen: set[tuple[int, str]] = set()
    for lineno, line in enumerate(text.splitlines(), start=1):
        for m in LLMS_ENTRY_RE.finditer(line):
            raw = m.group(1)
            # Strip #fragment and trailing prose punctuation.
            cleaned = raw.split("#", 1)[0].rstrip(".,;:")
            if not cleaned:
                continue
            item = (lineno, cleaned)
            if item not in seen:
                seen.add(item)
                entries.append(item)
    return entries


def _discover_gifts(repo_root: Path) -> tuple[dict[tuple[str, str], Path], list[Finding]]:
    """Return {(owner, slug): index_relpath} for gifts with index.html + warnings."""
    gifts: dict[tuple[str, str], Path] = {}
    findings: list[Finding] = []
    creations_dir = repo_root / "creations"
    if not creations_dir.is_dir():
        return gifts, findings

    for owner_dir in sorted(p for p in creations_dir.iterdir() if p.is_dir()):
        gifts_dir = owner_dir / "gifts"
        if not gifts_dir.is_dir():
            continue
        for slug_dir in sorted(p for p in gifts_dir.iterdir() if p.is_dir()):
            rel_dir = slug_dir.relative_to(repo_root).as_posix()
            index_file = slug_dir / "index.html"
            if index_file.is_file():
                gifts[(owner_dir.name, slug_dir.name)] = index_file.relative_to(repo_root)
            else:
                findings.append(
                    Finding(
                        code="INV_GIFT_HAS_INDEX",
                        severity="warning",
                        file=rel_dir,
                        line=None,
                        message=(
                            f"Gift directory '{rel_dir}' is missing index.html."
                        ),
                    )
                )
    return gifts, findings


def _discover_residents(repo_root: Path) -> dict[str, Path]:
    """Return {owner: rel_index_path} for residents/<owner>/index.html."""
    residents: dict[str, Path] = {}
    res_dir = repo_root / "residents"
    if not res_dir.is_dir():
        return residents
    for owner_dir in sorted(p for p in res_dir.iterdir() if p.is_dir()):
        index_file = owner_dir / "index.html"
        if index_file.is_file():
            residents[owner_dir.name] = index_file.relative_to(repo_root)
    return residents


def check_repo(repo_root: Path) -> list[Finding]:
    """Run all cross-site link-graph & manifest parity checks against repo_root."""
    findings: list[Finding] = []
    surface_text: dict[str, str] = {}

    # 1. Core canonical landing surfaces.
    for key, rel_path in CORE_SURFACES:
        full_path = repo_root / rel_path
        if full_path.is_file():
            surface_text[key] = _read_text(full_path)
        else:
            findings.append(
                Finding(
                    code="INV_SURFACE_MISSING",
                    severity="error",
                    file=rel_path.as_posix(),
                    line=None,
                    message=f"Canonical landing surface '{key}' is missing.",
                )
            )

    # 2. Discover gifts and residents on disk.
    gifts, gift_dir_findings = _discover_gifts(repo_root)
    findings.extend(gift_dir_findings)
    residents = _discover_residents(repo_root)

    # Pre-load resident page contents for gift surface parity.
    resident_text: dict[str, str] = {
        owner: _read_text(repo_root / rel_index)
        for owner, rel_index in residents.items()
    }

    # Extract referenced gift keys per core surface.
    core_gift_keys: dict[str, set[tuple[str, str]]] = {}
    if "root_index" in surface_text:
        core_gift_keys["root_index"] = _extract_gift_keys(surface_text["root_index"])
    if "root_llms" in surface_text:
        core_gift_keys["root_llms"] = _extract_gift_keys(surface_text["root_llms"])
    if "diorama_html" in surface_text:
        keys = _extract_gift_keys(surface_text["diorama_html"], include_short=True)
        for m in GIFT_SIBLING_REF_RE.finditer(surface_text["diorama_html"]):
            keys.add((DIORAMA_HTML.parts[1], m.group(1)))
        core_gift_keys["diorama_html"] = keys
    if "diorama_llms" in surface_text:
        keys = _extract_gift_keys(surface_text["diorama_llms"], include_short=True)
        for m in GIFT_SIBLING_REF_RE.finditer(surface_text["diorama_llms"]):
            keys.add((DIORAMA_LLMS.parts[1], m.group(1)))
        core_gift_keys["diorama_llms"] = keys

    resident_gift_keys: dict[str, set[tuple[str, str]]] = {
        owner: _extract_gift_keys(text, include_short=True)
        for owner, text in resident_text.items()
    }

    # 3. INV_GIFT_SURFACE_PARITY — every valid gift appears on all 5 surfaces.
    for (owner, slug), rel_index in sorted(gifts.items()):
        missing_surfaces: list[str] = []
        for surface_key in ("root_index", "root_llms", "diorama_html", "diorama_llms"):
            if surface_key in core_gift_keys and (owner, slug) not in core_gift_keys[surface_key]:
                missing_surfaces.append(surface_key)
        res_surface_label = f"residents/{owner}/index.html"
        if owner in resident_gift_keys:
            if (owner, slug) not in resident_gift_keys[owner]:
                missing_surfaces.append(res_surface_label)
        else:
            missing_surfaces.append(f"{res_surface_label} (missing)")

        if missing_surfaces:
            findings.append(
                Finding(
                    code="INV_GIFT_SURFACE_PARITY",
                    severity="error",
                    file=rel_index.as_posix(),
                    line=None,
                    message=(
                        f"Gift '{owner}/{slug}' missing from surface(s): "
                        + ", ".join(missing_surfaces)
                        + "."
                    ),
                )
            )

    # 4. INV_GIFT_STALE_REF — explicit gift refs in root_index/root_llms/diorama_llms resolve.
    existing_gift_dirs: set[tuple[str, str]] = set(gifts.keys())
    for surface_key, rel_path in (
        ("root_index", ROOT_INDEX),
        ("root_llms", ROOT_LLMS),
        ("diorama_llms", DIORAMA_LLMS),
    ):
        if surface_key not in surface_text:
            continue
        for lineno, owner, slug in _extract_gift_refs_with_lines(surface_text[surface_key]):
            gift_dir = repo_root / "creations" / owner / "gifts" / slug
            if (owner, slug) not in existing_gift_dirs and not gift_dir.is_dir():
                findings.append(
                    Finding(
                        code="INV_GIFT_STALE_REF",
                        severity="error",
                        file=rel_path.as_posix(),
                        line=lineno,
                        message=(
                            f"Stale gift reference 'creations/{owner}/gifts/{slug}/' "
                            "does not exist on disk."
                        ),
                    )
                )

    # 5. INV_RESIDENT_REACHABLE — every resident page linked from root_index & root_llms.
    root_res_keys = (
        _extract_resident_keys(surface_text["root_index"])
        if "root_index" in surface_text
        else set()
    )
    llms_res_keys = (
        _extract_resident_keys(surface_text["root_llms"])
        if "root_llms" in surface_text
        else set()
    )
    for owner, rel_index in sorted(residents.items()):
        missing_from: list[str] = []
        if "root_index" in surface_text and owner not in root_res_keys:
            missing_from.append("root_index")
        if "root_llms" in surface_text and owner not in llms_res_keys:
            missing_from.append("root_llms")
        if missing_from:
            findings.append(
                Finding(
                    code="INV_RESIDENT_REACHABLE",
                    severity="error",
                    file=rel_index.as_posix(),
                    line=None,
                    message=(
                        f"Resident '{owner}' not linked from: "
                        + ", ".join(missing_from)
                        + "."
                    ),
                )
            )

    # 6. INV_NO_ORPHAN_RESIDENT_REF — resident refs in root_index/root_llms resolve.
    for surface_key, rel_path in (
        ("root_index", ROOT_INDEX),
        ("root_llms", ROOT_LLMS),
    ):
        if surface_key not in surface_text:
            continue
        for lineno, owner in _extract_resident_refs_with_lines(surface_text[surface_key]):
            if owner not in residents:
                findings.append(
                    Finding(
                        code="INV_NO_ORPHAN_RESIDENT_REF",
                        severity="warning",
                        file=rel_path.as_posix(),
                        line=lineno,
                        message=(
                            f"Orphan resident reference 'residents/{owner}/' "
                            "has no index.html on disk."
                        ),
                    )
                )

    # 7. INV_LLMS_PATH_EXISTS — every repo-relative entry in llms.txt files resolves.
    for surface_key, rel_path in (
        ("root_llms", ROOT_LLMS),
        ("diorama_llms", DIORAMA_LLMS),
    ):
        if surface_key not in surface_text:
            continue
        for lineno, entry in _extract_llms_paths(surface_text[surface_key]):
            target = repo_root / entry
            if not target.exists():
                findings.append(
                    Finding(
                        code="INV_LLMS_PATH_EXISTS",
                        severity="error",
                        file=rel_path.as_posix(),
                        line=lineno,
                        message=f"Manifest path '{entry}' does not exist on disk.",
                    )
                )

    findings.sort(key=lambda f: f.sort_key())
    return findings


def _summarize(findings: Iterable[Finding]) -> dict[str, int]:
    counts = {"errors": 0, "warnings": 0, "info": 0}
    for f in findings:
        if f.severity == "error":
            counts["errors"] += 1
        elif f.severity == "warning":
            counts["warnings"] += 1
        else:
            counts["info"] += 1
    counts["total"] = counts["errors"] + counts["warnings"] + counts["info"]
    return counts


def _build_envelope(
    findings: list[Finding], repo_label: str, strict: bool
) -> dict[str, object]:
    return {
        "schema_version": SCHEMA_VERSION,
        "tool": TOOL_NAME,
        "repo": repo_label,
        "strict": strict,
        "summary": _summarize(findings),
        "findings": [f.to_dict() for f in findings],
    }


def _exit_code(findings: list[Finding], strict: bool) -> int:
    summary = _summarize(findings)
    if summary["errors"] > 0:
        return 1
    if strict and summary["warnings"] > 0:
        return 1
    return 0


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="village_manifest_check.py",
        description="Titan Village 5-surface gift-wiring & manifest parity checker.",
    )
    parser.add_argument(
        "--repo",
        default=".",
        help="Path to Titan-Village repo root (default: .)",
    )
    parser.add_argument(
        "--format",
        choices=("text", "json", "jsonl"),
        default="text",
        help="Output format (default: text)",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Shorthand alias for --format json (VERIFICATION_SPEC.md v1.0.0)",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Exit 1 on warnings as well as errors.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    repo_root = Path(args.repo).resolve()
    if not repo_root.is_dir():
        print(f"error: --repo path is not a directory: {args.repo}", file=sys.stderr)
        return 2

    fmt = "json" if args.json else args.format
    try:
        findings = check_repo(repo_root)
    except OSError as exc:
        print(f"error: failed to read repository: {exc}", file=sys.stderr)
        return 2

    if fmt == "json":
        payload = _build_envelope(findings, repo_root.name, args.strict)
        print(json.dumps(payload, indent=2, ensure_ascii=False))
    elif fmt == "jsonl":
        for f in findings:
            print(json.dumps(f.to_dict(), ensure_ascii=False))
    else:
        for f in findings:
            print(f.format_text())
        summary = _summarize(findings)
        print(
            f"{TOOL_NAME}: {summary['errors']} error(s), "
            f"{summary['warnings']} warning(s), {summary['info']} info."
        )

    return _exit_code(findings, args.strict)


if __name__ == "__main__":
    raise SystemExit(main())
