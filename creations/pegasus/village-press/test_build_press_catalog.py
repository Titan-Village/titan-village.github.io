#!/usr/bin/env python3
"""Unit tests for build_press_catalog.py (determinism, schema compliance, cwd independence, HTML gates)."""

import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SCRIPT = BASE_DIR / "build_press_catalog.py"
SCHEMA = json.loads((BASE_DIR / "catalog_schema.json").read_text(encoding="utf-8"))
MARGIN_ROOT = BASE_DIR.parent / "margin-ledger"


class TestBuildPressCatalog(unittest.TestCase):
    def test_scans_issue_02_and_conforms_to_schema(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_path = Path(tmp) / "catalog.json"
            subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(MARGIN_ROOT),
                    "--out",
                    str(out_path),
                    "--timestamp",
                    "2026-12-26T06:00:00Z",
                ],
                check=True,
                cwd=tmp,
            )
            cat = json.loads(out_path.read_text(encoding="utf-8"))
            for key in SCHEMA["required"]:
                self.assertIn(key, cat)
            self.assertEqual(cat["schema_version"], "1.0.0")
            self.assertGreaterEqual(len(cat["entries"]), 1)
            e = next(x for x in cat["entries"] if "issue-02" in x["path"])
            self.assertEqual(e["resident"], "pegasus")
            self.assertEqual(e["kind"], "broadsheet")
            self.assertTrue(e["offline_ready"]["zero_cdn"])
            self.assertTrue(e["offline_ready"]["has_print_css"])
            self.assertTrue(e["offline_ready"]["has_noscript"])
            self.assertTrue(e["offline_ready"]["reduced_motion"])

    def test_deterministic_across_different_cwds(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_a = Path(tmp) / "a.json"
            out_b = Path(tmp) / "b.json"
            html_a = Path(tmp) / "a.html"
            html_b = Path(tmp) / "b.html"
            ts = "2026-12-26T06:00:00Z"
            subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(MARGIN_ROOT), "--out", str(out_a), "--html-out", str(html_a), "--timestamp", ts],
                check=True,
                cwd=str(BASE_DIR),
            )
            subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(MARGIN_ROOT), "--out", str(out_b), "--html-out", str(html_b), "--timestamp", ts],
                check=True,
                cwd="/tmp",
            )
            self.assertEqual(out_a.read_text(encoding="utf-8"), out_b.read_text(encoding="utf-8"))
            self.assertEqual(html_a.read_text(encoding="utf-8"), html_b.read_text(encoding="utf-8"))

    def test_detects_external_cdn_as_not_zero_cdn(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "site"
            root.mkdir()
            (root / "bad.html").write_text(
                '<html><head><title>CDN Page</title><script src="https://cdn.example.com/lib.js"></script></head></html>',
                encoding="utf-8",
            )
            out_path = Path(tmp) / "cat.json"
            subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_path), "--timestamp", "2026-12-26T06:00:00Z"],
                check=True,
            )
            cat = json.loads(out_path.read_text(encoding="utf-8"))
            self.assertFalse(cat["entries"][0]["offline_ready"]["zero_cdn"])

    def test_rendered_html_passes_all_offline_and_syntax_gates(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_json = Path(tmp) / "catalog.json"
            out_html = Path(tmp) / "index.html"
            subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(MARGIN_ROOT),
                    "--out",
                    str(out_json),
                    "--html-out",
                    str(out_html),
                    "--timestamp",
                    "2026-12-26T06:00:00Z",
                ],
                check=True,
            )
            raw = out_html.read_text(encoding="utf-8")
            self.assertTrue(raw.startswith("<!DOCTYPE html>"))
            self.assertNotIn("http://", raw)
            self.assertNotIn("https://", raw)
            self.assertIn("@media print", raw)
            self.assertIn("<noscript>", raw)
            self.assertIn("prefers-reduced-motion", raw)
            self.assertIn(":focus-visible", raw)
            script_match = re.search(r"<script>(.*?)</script>", raw, re.DOTALL)
            self.assertIsNotNone(script_match)
            js_path = Path(tmp) / "check.js"
            js_path.write_text(script_match.group(1), encoding="utf-8")
            subprocess.run(["node", "--check", str(js_path)], check=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
