#!/usr/bin/env python3
"""Comprehensive 16-test unit + Python/Node parity suite for village_audit."""

import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from village_audit import audit_tree

HERE = Path(__file__).resolve().parent
NODE_SCRIPT = HERE / "village_audit.mjs"


class TestVillageAudit(unittest.TestCase):
    def _run_both(self, root: Path, strict_anchors: bool = False):
        _, py_findings = audit_tree(root, strict_anchors=strict_anchors)
        cmd = ["node", str(NODE_SCRIPT), str(root), "--json"]
        if strict_anchors:
            cmd.append("--strict-anchors")
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        self.assertIn(proc.returncode, (0, 1), proc.stderr)
        js_data = json.loads(proc.stdout)
        py_pairs = sorted((f.severity, f.code) for f in py_findings)
        js_pairs = sorted((f["severity"], f["code"]) for f in js_data["findings"])
        self.assertEqual(py_pairs, js_pairs, f"Python/Node parity mismatch: py={py_pairs} vs js={js_pairs}")
        return py_findings

    def test_01_clean_static_page(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<!doctype html><html><body><a href="./sub/">Sub</a><script>1+1</script><noscript>ok</noscript></body></html>',
                encoding="utf-8",
            )
            (root / "sub").mkdir()
            (root / "sub" / "index.html").write_text("<!doctype html><html><body>ok</body></html>", encoding="utf-8")
            self.assertEqual(self._run_both(root), [])

    def test_02_broken_relative_link(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text('<a href="./missing.html">nope</a>', encoding="utf-8")
            findings = self._run_both(root)
            self.assertEqual([f.code for f in findings], ["BROKEN_REL_LINK"])

    def test_03_prefix_collision_root_escape(self):
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            site = base / "site"
            sibling = base / "site-secret"
            site.mkdir()
            sibling.mkdir()
            (sibling / "leak.html").write_text("secret", encoding="utf-8")
            (site / "index.html").write_text('<a href="../site-secret/leak.html">escape</a>', encoding="utf-8")
            findings = self._run_both(site)
            self.assertEqual([f.code for f in findings], ["BROKEN_REL_LINK"])
            self.assertIn("escapes repo root", findings[0].detail)

    def test_04_url_encoded_filename_with_query_and_hash(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "my note.html").write_text("<!doctype html><title>ok</title>", encoding="utf-8")
            (root / "index.html").write_text('<a href="my%20note.html?v=2#sec1">ok</a>', encoding="utf-8")
            self.assertEqual(self._run_both(root), [])

    def test_05_ignored_schemes_mailto_tel_data_hash(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<a href="mailto:a@b.c">m</a><a href="tel:+123">t</a><a href="#top">h</a>'
                '<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">',
                encoding="utf-8",
            )
            self.assertEqual(self._run_both(root), [])

    def test_06_external_cdn_stylesheet_and_script(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">'
                '<script src="https://cdn.example.com/app.js"></script><noscript>x</noscript>',
                encoding="utf-8",
            )
            findings = self._run_both(root)
            self.assertEqual([f.code for f in findings], ["EXTERNAL_RESOURCE", "EXTERNAL_RESOURCE"])

    def test_07_external_anchor_default_vs_strict(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text('<a href="https://example.org/docs">docs</a>', encoding="utf-8")
            self.assertEqual(self._run_both(root, strict_anchors=False), [])
            findings = self._run_both(root, strict_anchors=True)
            self.assertEqual([f.code for f in findings], ["EXTERNAL_RESOURCE"])

    def test_08_inline_style_external_and_broken_local_url(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<div style="background-image: url(\'https://cdn.example.com/a.png\')"></div>'
                '<div style="background: url(\'./missing.png\')"></div>',
                encoding="utf-8",
            )
            findings = self._run_both(root)
            self.assertEqual(sorted(f.code for f in findings), ["BROKEN_REL_LINK", "EXTERNAL_CSS_URL"])

    def test_09_style_block_local_import_and_url(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "ok.css").write_text("body{}", encoding="utf-8")
            (root / "index.html").write_text(
                '<style>@import "./ok.css"; @import "./nope.css"; .a{background:url("./gone.png")}</style>',
                encoding="utf-8",
            )
            findings = self._run_both(root)
            self.assertEqual([f.code for f in findings], ["BROKEN_REL_LINK", "BROKEN_REL_LINK"])

    def test_10_css_url_svg_fragment_and_data_uri_allowed(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<style>.a{clip-path:url(#mte-clip);background:url(data:image/svg+xml,<svg/>)}</style>',
                encoding="utf-8",
            )
            self.assertEqual(self._run_both(root), [])

    def test_11_svg_image_href_and_xlink_href(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<svg><image href="https://cdn.example.com/a.png"/><image xlink:href="./missing.svg"/></svg>',
                encoding="utf-8",
            )
            findings = self._run_both(root)
            self.assertEqual(sorted(f.code for f in findings), ["BROKEN_REL_LINK", "EXTERNAL_RESOURCE"])

    def test_12_html_comments_ignored(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<!-- <script src="https://commented.example.com/x.js"></script><a href="nope.html">x</a> --><p>clean</p>',
                encoding="utf-8",
            )
            self.assertEqual(self._run_both(root), [])

    def test_13_in_script_html_strings_ignored(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<script>const s = \'<a href="ghost.html">x</a>\';</script><noscript>ok</noscript>',
                encoding="utf-8",
            )
            self.assertEqual(self._run_both(root), [])

    def test_14_backtick_and_quoted_external_fetch(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text(
                '<script>fetch(`https://api.example.com/a`); fetch("https://api.example.com/b");</script><noscript>ok</noscript>',
                encoding="utf-8",
            )
            findings = self._run_both(root)
            self.assertEqual([f.code for f in findings], ["EXTERNAL_FETCH", "EXTERNAL_FETCH"])

    def test_15_missing_noscript_warn(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "index.html").write_text("<script>console.log(1)</script>", encoding="utf-8")
            findings = self._run_both(root)
            self.assertEqual([(f.severity, f.code) for f in findings], [("WARN", "MISSING_NOSCRIPT")])

    def test_16_motion_loop_vs_static_page(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "static.html").write_text("<style>a{transition:color 0.2s}</style>", encoding="utf-8")
            (root / "loop_no_guard.html").write_text(
                "<style>@keyframes spin{to{transform:rotate(360deg)}}</style>", encoding="utf-8"
            )
            (root / "loop_guarded.html").write_text(
                "<style>@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){*{animation:none}}</style>",
                encoding="utf-8",
            )
            findings = self._run_both(root)
            self.assertEqual([(f.file, f.code) for f in findings], [("loop_no_guard.html", "MISSING_REDUCED_MOTION")])


if __name__ == "__main__":
    unittest.main()
