#!/usr/bin/env python3
"""Unified Titan Village verification runner (stdlib-only, zero external deps).

Chains sibling preflight_check.py and village_manifest_check.py in --json mode,
merges their findings into a single deterministically sorted
VERIFICATION_SPEC.md v1.0.0 report, and exits according to the shared contract:
  0  pass (0 errors; and 0 warnings under --strict)
  1  findings failure (errors > 0; or warnings > 0 under --strict)
  2  usage / runtime error (missing --repo, unreadable tool, malformed JSON)

Usage:
  python3 run_village_checks.py --repo . [--strict] [--with-privacy]
  python3 run_village_checks.py --repo . --format json [--strict]
  python3 run_village_checks.py --repo . --format jsonl [--strict]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import sys
from typing import Iterable


SCHEMA_VERSION = "1.0.0"
TOOL_NAME = "run_village_checks"
SEVERITY_RANK = {"error": 0, "warning": 1, "info": 2}
REQUIRED_FINDING_KEYS = ("code", "severity", "file", "line", "message", "tool")


def _sort_key(finding: dict[str, object]) -> tuple[int, str, int, str, str]:
    line_val = finding.get("line")
    return (
        SEVERITY_RANK.get(str(finding.get("severity", "")), 9),
        str(finding.get("file", "")),
        int(line_val) if isinstance(line_val, int) else 0,
        str(finding.get("code", "")),
        str(finding.get("message", "")),
    )


def _run_checker(script_path: Path, args: list[str]) -> tuple[list[dict[str, object]], int]:
    """Execute one sibling checker and return (findings, exit_code)."""
    if not script_path.is_file():
        raise RuntimeError(f"missing sibling checker: {script_path.name}")
    proc = subprocess.run(
        [sys.executable, str(script_path), *args],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode == 2:
        detail = (proc.stderr or proc.stdout).strip() or "exit code 2"
        raise RuntimeError(f"{script_path.name} usage/runtime error: {detail}")
    raw = proc.stdout.strip()
    if not raw:
        detail = proc.stderr.strip() or f"exit code {proc.returncode}"
        raise RuntimeError(f"{script_path.name} produced empty stdout ({detail})")
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"{script_path.name} emitted invalid JSON: {exc}") from exc
    findings = payload.get("findings")
    if not isinstance(findings, list):
        raise RuntimeError(f"{script_path.name} JSON missing 'findings' list")
    return findings, proc.returncode


def run_all(
    repo_root: Path,
    *,
    strict: bool = False,
    with_privacy: bool = False,
    scripts_dir: Path | None = None,
) -> tuple[list[dict[str, object]], dict[str, int]]:
    """Run preflight_check.py and village_manifest_check.py and merge findings."""
    base = scripts_dir if scripts_dir is not None else Path(__file__).resolve().parent
    common = ["--repo", str(repo_root), "--json"]
    if strict:
        common.append("--strict")

    pf_args = list(common)
    if with_privacy:
        pf_args.append("--with-privacy")

    pf_findings, pf_rc = _run_checker(base / "preflight_check.py", pf_args)
    vm_findings, vm_rc = _run_checker(base / "village_manifest_check.py", common)

    merged = list(pf_findings) + list(vm_findings)
    merged.sort(key=_sort_key)
    tool_rcs = {
        "preflight_check": pf_rc,
        "village_manifest_check": vm_rc,
    }
    return merged, tool_rcs


def _format_text_line(item: dict[str, object]) -> str:
    sev = str(item.get("severity", "info")).upper()
    file_path = str(item.get("file", "<repo>"))
    line_val = item.get("line")
    loc = f"{file_path}:{line_val}" if isinstance(line_val, int) else file_path
    code = str(item.get("code", "UNKNOWN"))
    tool = str(item.get("tool", "unknown"))
    msg = str(item.get("message", ""))
    return f"[{sev}] ({tool}) {loc} :: {code} — {msg}"


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Run preflight_check.py and village_manifest_check.py into one v1.0.0 report."
    )
    parser.add_argument(
        "--repo",
        default=".",
        help="Path to Titan Village repository root (default: .)",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Treat warnings as failure (exit code 1).",
    )
    parser.add_argument(
        "--with-privacy",
        action="store_true",
        help="Forward --with-privacy to preflight_check.py.",
    )
    parser.add_argument(
        "--format",
        choices=("text", "json", "jsonl"),
        default="text",
        help="Output format: text (default), json (v1.0.0 envelope), or jsonl.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Alias for --format json.",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)
    out_format = "json" if args.json else args.format

    repo_root = Path(args.repo).resolve()
    if not repo_root.is_dir():
        print(f"Error: repository root does not exist: {args.repo}", file=sys.stderr)
        return 2

    try:
        findings, _ = run_all(
            repo_root,
            strict=bool(args.strict),
            with_privacy=bool(args.with_privacy),
        )
    except RuntimeError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    errors = sum(1 for f in findings if f.get("severity") == "error")
    warnings = sum(1 for f in findings if f.get("severity") == "warning")
    info = sum(1 for f in findings if f.get("severity") == "info")

    if out_format == "json":
        print(
            json.dumps(
                {
                    "schema_version": SCHEMA_VERSION,
                    "tool": TOOL_NAME,
                    "repo": str(args.repo),
                    "strict": bool(args.strict),
                    "summary": {
                        "errors": errors,
                        "warnings": warnings,
                        "info": info,
                        "total": len(findings),
                    },
                    "findings": findings,
                },
                indent=2,
            )
        )
    elif out_format == "jsonl":
        for item in findings:
            print(json.dumps(item))
    else:
        for item in findings:
            print(_format_text_line(item))
        print(
            f"Summary: {errors} error(s), {warnings} warning(s), {info} info "
            f"(total {len(findings)})."
        )

    if errors > 0 or (args.strict and warnings > 0):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
