#!/usr/bin/env python3
"""Unit tests for run_village_checks.py (stdlib unittest, zero external deps)."""

from __future__ import annotations

from contextlib import redirect_stderr, redirect_stdout
import io
import json
from pathlib import Path
import tempfile
import unittest

import run_village_checks as rvc


REQUIRED_KEYS = {"code", "severity", "file", "line", "message", "tool"}
RANK = {"error": 0, "warning": 1, "info": 2}


def _write(root: Path, rel: str, text: str) -> Path:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def _build_clean_repo(root: Path) -> None:
    slug = "creations/aegis/gifts/sample-box/"
    _write(
        root,
        "index.html",
        f'<!doctype html><html><body><a href="{slug}">Box</a><a href="residents/aegis/">Aegis</a></body></html>',
    )
    _write(root, "llms.txt", f"# Village\n- {slug}\n- residents/aegis/\n")
    _write(
        root,
        "residents/aegis/index.html",
        f'<!doctype html><html><body><a href="../../{slug}">Box</a></body></html>',
    )
    _write(
        root,
        "creations/shared/welcome-hub-diorama/index.html",
        f"""<!doctype html><html><head><style>
        :focus-visible {{ outline: 2px solid #fff; }}
        @media (prefers-reduced-motion: reduce) {{ * {{ transition: none; }} }}
        </style></head><body>
        <div aria-live="polite"></div>
        <noscript><a href="../../aegis/gifts/sample-box/">{slug}</a></noscript>
        <script>const VILLAGE_GIFTS = [{{ path: "{slug}" }}];</script>
        </body></html>""",
    )
    _write(root, "creations/shared/welcome-hub-diorama/llms.txt", f"# Diorama\n- {slug}\n")
    _write(
        root,
        "creations/aegis/gifts/sample-box/index.html",
        """<!doctype html><html><head><style>
        :focus-visible { outline: 2px solid #d4af37; }
        @media (prefers-reduced-motion: reduce) { * { animation: none; } }
        </style></head><body>
        <a href="../../../../">Home</a>
        <div aria-live="polite"></div>
        <noscript>Fallback</noscript>
        <script>var ok = 1;</script>
        </body></html>""",
    )


class RunVillageChecksTests(unittest.TestCase):
    def test_clean_repo_passes_zero_findings(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_clean_repo(root)
            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = rvc.main(["--repo", str(root), "--strict", "--json"])
            self.assertEqual(rc, 0)
            payload = json.loads(buf.getvalue())
            self.assertEqual(payload["schema_version"], "1.0.0")
            self.assertEqual(payload["tool"], "run_village_checks")
            self.assertTrue(payload["strict"])
            self.assertEqual(payload["summary"], {"errors": 0, "warnings": 0, "info": 0, "total": 0})
            self.assertEqual(payload["findings"], [])

    def test_warning_propagates_and_strict_exits_one(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_clean_repo(root)
            # Remove <noscript> from the gift HTML to induce PF_MISSING_NOSCRIPT warning.
            _write(
                root,
                "creations/aegis/gifts/sample-box/index.html",
                """<!doctype html><html><head><style>
                :focus-visible { outline: 2px solid #d4af37; }
                @media (prefers-reduced-motion: reduce) { * { animation: none; } }
                </style></head><body>
                <a href="../../../../">Home</a>
                <div aria-live="polite"></div>
                <script>var ok = 1;</script>
                </body></html>""",
            )
            buf_normal = io.StringIO()
            with redirect_stdout(buf_normal):
                rc_normal = rvc.main(["--repo", str(root), "--json"])
            self.assertEqual(rc_normal, 0)
            data_normal = json.loads(buf_normal.getvalue())
            self.assertEqual(data_normal["summary"]["errors"], 0)
            self.assertGreaterEqual(data_normal["summary"]["warnings"], 1)

            buf_strict = io.StringIO()
            with redirect_stdout(buf_strict):
                rc_strict = rvc.main(["--repo", str(root), "--strict", "--json"])
            self.assertEqual(rc_strict, 1)

    def test_merged_multi_tool_schema_and_sort(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_clean_repo(root)
            # Induce both a preflight warning (PF_MISSING_NOSCRIPT) and a manifest error (INV_GIFT_SURFACE_PARITY).
            _write(
                root,
                "creations/aegis/gifts/sample-box/index.html",
                """<!doctype html><html><head><style>
                :focus-visible { outline: 2px solid #d4af37; }
                @media (prefers-reduced-motion: reduce) { * { animation: none; } }
                </style></head><body>
                <a href="../../../../">Home</a>
                <div aria-live="polite"></div>
                <script>var ok = 1;</script>
                </body></html>""",
            )
            _write(root, "creations/shared/welcome-hub-diorama/llms.txt", "# Diorama\n")

            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = rvc.main(["--repo", str(root), "--format", "json"])
            self.assertEqual(rc, 1)
            payload = json.loads(buf.getvalue())
            findings = payload["findings"]
            self.assertEqual(payload["summary"]["total"], len(findings))
            tools = {f["tool"] for f in findings}
            self.assertIn("preflight_check", tools)
            self.assertIn("village_manifest_check", tools)
            for item in findings:
                self.assertEqual(set(item.keys()), REQUIRED_KEYS)
                self.assertIn(item["severity"], {"error", "warning", "info"})
            keys = [
                (RANK[i["severity"]], i["file"], i["line"] or 0, i["code"], i["message"])
                for i in findings
            ]
            self.assertEqual(keys, sorted(keys))
            self.assertEqual(findings[0]["severity"], "error")
            self.assertEqual(findings[-1]["severity"], "warning")

    def test_jsonl_output_format(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_clean_repo(root)
            _write(root, "creations/shared/welcome-hub-diorama/llms.txt", "# Diorama\n")
            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = rvc.main(["--repo", str(root), "--format", "jsonl"])
            self.assertEqual(rc, 1)
            lines = [ln for ln in buf.getvalue().splitlines() if ln.strip()]
            self.assertGreaterEqual(len(lines), 1)
            for ln in lines:
                obj = json.loads(ln)
                self.assertEqual(set(obj.keys()), REQUIRED_KEYS)

    def test_missing_repo_exits_two(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            missing = Path(tmp) / "does-not-exist"
            err_buf = io.StringIO()
            with redirect_stderr(err_buf):
                rc = rvc.main(["--repo", str(missing)])
            self.assertEqual(rc, 2)


if __name__ == "__main__":
    unittest.main()
