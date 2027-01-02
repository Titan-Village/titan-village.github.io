#!/usr/bin/env python3
"""Unit tests for build_press_catalog.py (determinism, schema compliance, cwd independence, HTML gates).

Note: expects sibling ../margin-ledger/ tree (15/15 in full-tree layout; 3 tests read sibling issues).
"""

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
def _resolve_margin_root() -> Path:
    for candidate in (
        BASE_DIR.parent / "margin-ledger",
        BASE_DIR.parent.parent / "pegasus" / "margin-ledger",
    ):
        if candidate.is_dir():
            return candidate
    return BASE_DIR.parent / "margin-ledger"


MARGIN_ROOT = _resolve_margin_root()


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


    def test_json_findings_clean_margin_ledger_exits_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_path = Path(tmp) / "catalog.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(MARGIN_ROOT),
                    "--out",
                    str(out_path),
                    "--timestamp",
                    "2026-12-27T04:00:00Z",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["tool"], "build_press_catalog")
            self.assertEqual(payload["schema_version"], "1.0.0")
            expected_entries = 4 if (MARGIN_ROOT / "index.html").exists() else 3
            self.assertEqual(payload["entries_indexed"], expected_entries)
            self.assertEqual(payload["findings"], [])

    def test_json_findings_error_exits_one_and_matches_verification_spec(self):
        required_keys = {"code", "severity", "file", "line", "message", "tool"}
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "site"
            root.mkdir()
            (root / "bad.html").write_text(
                '<html><head><title>Bad Page</title><script src="https://cdn.example.com/lib.js"></script></head><body></body></html>',
                encoding="utf-8",
            )
            out_path = Path(tmp) / "catalog.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_path),
                    "--timestamp",
                    "2026-12-27T04:00:00Z",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 1)
            payload = json.loads(proc.stdout)
            findings = payload["findings"]
            self.assertEqual(len(findings), 4)
            codes = {f["code"]: f["severity"] for f in findings}
            self.assertEqual(
                codes,
                {
                    "PRESS_001": "error",
                    "PRESS_002": "warning",
                    "PRESS_003": "warning",
                    "PRESS_004": "info",
                },
            )
            for f in findings:
                self.assertEqual(set(f.keys()), required_keys)
                self.assertEqual(f["file"], "bad.html")
                self.assertIsInstance(f["line"], int)
                self.assertEqual(f["tool"], "build_press_catalog")


    def test_check_links_passes_clean_margin_ledger(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_path = Path(tmp) / "catalog.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(MARGIN_ROOT),
                    "--out",
                    str(out_path),
                    "--timestamp",
                    "2026-12-28T01:15:00Z",
                    "--json",
                    "--check-links",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["findings"], [])

    def test_check_links_detects_broken_anchor_and_relative_href(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "site"
            root.mkdir()
            (root / "broken.html").write_text(
                '<!DOCTYPE html><html><head><title>Broken</title>'
                '<style>@media print{} @media (prefers-reduced-motion: reduce){}</style></head>'
                '<body><a href="#missing-id">jump</a><a href="missing-page.html">page</a><noscript>ok</noscript></body></html>',
                encoding="utf-8",
            )
            out_path = Path(tmp) / "catalog.json"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_path),
                    "--timestamp",
                    "2026-12-28T01:15:00Z",
                    "--json",
                    "--check-links",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 1)
            payload = json.loads(proc.stdout)
            codes = [f["code"] for f in payload["findings"]]
            self.assertEqual(codes, ["PRESS_005", "PRESS_005"])


    def test_rendered_html_includes_accessible_search_and_live_count(self):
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
                    "2026-12-28T02:55:00Z",
                ],
                check=True,
            )
            raw = out_html.read_text(encoding="utf-8")
            self.assertIn('id="catalog-search"', raw)
            self.assertIn('for="catalog-search"', raw)
            self.assertIn('id="catalog-count"', raw)
            self.assertIn('aria-live="polite"', raw)
            self.assertIn(".search-wrap", raw)


    def test_rendered_html_includes_print_broadsheet_button(self):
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
                    "2026-12-28T03:32:00Z",
                ],
                check=True,
            )
            raw = out_html.read_text(encoding="utf-8")
            self.assertIn('id="print-broadsheet"', raw)
            self.assertIn('type="button"', raw)
            self.assertIn("window.print()", raw)


    def test_rendered_html_includes_empty_state_and_reset_button(self):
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
                    "2026-12-28T05:04:00Z",
                ],
                check=True,
            )
            raw = out_html.read_text(encoding="utf-8")
            self.assertIn('id="catalog-empty"', raw)
            self.assertIn('id="reset-filters"', raw)
            self.assertIn("Reset Filters", raw)


    def test_rendered_html_includes_keyboard_shortcuts(self):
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
                    "2026-12-28T05:05:00Z",
                ],
                check=True,
            )
            raw = out_html.read_text(encoding="utf-8")
            self.assertIn('aria-keyshortcuts="/"', raw)
            self.assertIn('ev.key === "/"', raw)
            self.assertIn('ev.key === "Escape"', raw)


    def test_colophon_includes_deterministic_sha256_digest(self):
        import hashlib, re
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
                    "2026-12-28T05:22:00Z",
                ],
                check=True,
            )
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            raw_html = out_html.read_text(encoding="utf-8")
            for entry in cat["entries"]:
                digest = entry["colophon"]["sha256"]
                self.assertRegex(digest, r"^[0-9a-f]{12}$")
                expected = hashlib.sha256((MARGIN_ROOT / entry["path"]).read_bytes()).hexdigest()[:12]
                self.assertEqual(digest, expected)
                self.assertIn(f"sha256:{digest}", raw_html)


    def test_colophon_includes_exact_byte_size_and_kb_stamp(self):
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
                    "2026-12-28T06:20:00Z",
                ],
                check=True,
            )
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            raw_html = out_html.read_text(encoding="utf-8")
            for entry in cat["entries"]:
                actual = (MARGIN_ROOT / entry["path"]).stat().st_size
                self.assertEqual(entry["colophon"]["byte_size"], actual)
                self.assertIn(f"{actual / 1024:.1f} KB", raw_html)


    def test_rendered_html_includes_pack_summary_totals(self):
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
                    "2026-12-28T07:33:00Z",
                ],
                check=True,
            )
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            raw_html = out_html.read_text(encoding="utf-8")
            total_kb = sum(e["colophon"]["byte_size"] for e in cat["entries"]) / 1024
            self.assertIn('id="pack-summary"', raw_html)
            self.assertIn(f"Archive Pack: {len(cat['entries'])} creation(s)", raw_html)
            self.assertIn("100% zero-CDN", raw_html)
            self.assertIn(f"{total_kb:.1f} KB total", raw_html)



    def test_rendered_html_includes_accessible_sort_control(self):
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
                    "2026-12-28T08:03:00Z",
                ],
                check=True,
            )
            raw = out_html.read_text(encoding="utf-8")
            self.assertIn('id="catalog-sort"', raw)
            self.assertIn('for="catalog-sort"', raw)
            self.assertIn('value="title-asc"', raw)
            self.assertIn('value="size-asc"', raw)
            self.assertIn('value="size-desc"', raw)
            self.assertIn("data-size=", raw)
            self.assertIn("applySort", raw)


    def test_rendered_html_includes_pack_sha256_and_print_page_rule(self):
        import hashlib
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
                    "2026-12-28T08:38:00Z",
                ],
                check=True,
            )
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            raw = out_html.read_text(encoding="utf-8")
            manifest = "\n".join(
                f"{e['path']}:{e['colophon']['sha256']}"
                for e in sorted(cat["entries"], key=lambda item: item["path"])
            )
            expected_pack = hashlib.sha256(manifest.encode("utf-8")).hexdigest()[:12]
            self.assertIn(f"pack sha256:{expected_pack}", raw)
            self.assertIn("@page { margin: 14mm; }", raw)

    def test_pack_manifest_fields_match_html_summary(self) -> None:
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
                    "2026-12-28T10:35:00Z",
                ],
                check=True,
            )
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            html_out = out_html.read_text(encoding="utf-8")
            self.assertRegex(cat["pack_sha256"], r"^[0-9a-f]{12}$")
            expected_bytes = sum(e["colophon"]["byte_size"] for e in cat["entries"])
            self.assertEqual(cat["total_byte_size"], expected_bytes)
            self.assertIn(f'pack sha256:{cat["pack_sha256"]}', html_out)
            self.assertIn(f"{expected_bytes / 1024:.1f} KB total", html_out)


    def test_verify_manifest_clean_exits_zero(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            page = root / "pegasus" / "alpha" / "index.html"
            page.parent.mkdir(parents=True)
            page.write_text(
                '<!doctype html><html><head><title>Alpha</title><style>@media print{}@media (prefers-reduced-motion:reduce){}</style></head><body><noscript>OK</noscript></body></html>',
                encoding="utf-8",
            )
            cat_path = Path(td) / "catalog.json"
            build = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(cat_path), "--timestamp", "2026-12-28T00:00:00Z"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build.returncode, 0, build.stderr)
            res = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--verify-manifest", str(cat_path), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(res.returncode, 0, res.stderr)
            report = json.loads(res.stdout)
            self.assertEqual(report["entries_indexed"], 1)
            self.assertEqual(report["findings"], [])

    def test_verify_manifest_detects_tamper_press_006(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            page = root / "pegasus" / "alpha" / "index.html"
            page.parent.mkdir(parents=True)
            page.write_text(
                '<!doctype html><html><head><title>Alpha</title><style>@media print{}@media (prefers-reduced-motion:reduce){}</style></head><body><noscript>OK</noscript></body></html>',
                encoding="utf-8",
            )
            cat_path = Path(td) / "catalog.json"
            build = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(cat_path), "--timestamp", "2026-12-28T00:00:00Z"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build.returncode, 0, build.stderr)
            page.write_text(page.read_text(encoding="utf-8") + "<!-- tampered -->", encoding="utf-8")
            res = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--verify-manifest", str(cat_path), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(res.returncode, 1)
            report = json.loads(res.stdout)
            codes = {f["code"] for f in report["findings"]}
            self.assertIn("PRESS_006", codes)
            self.assertGreaterEqual(len(report["findings"]), 3)


    def test_check_links_ignores_data_and_scheme_uris(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sample = root / "index.html"
            sample.write_text(
                '<!DOCTYPE html><html><head><title>Data URI Test</title>'
                '<link rel="icon" href="data:,">'
                '<link rel="stylesheet" href="data:text/css,body{}">'
                '<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>'
                '</head><body><main><h1 id="top">Hi</h1>'
                '<a href="mailto:test' + '@' + 'example.com">mail</a>'
                '<a href="tel:+123' + '4567890">tel</a>'
                '<a href="javascript:void(0)">js</a>'
                '<a href="#top">Back</a>'
                '<noscript>ok</noscript></main></body></html>\n',
                encoding="utf-8",
            )
            out_json = root / "catalog.json"
            res = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--check-links",
                    "--json",
                    "--timestamp",
                    "2026-12-28T15:30:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res.returncode, 0, msg=res.stdout + res.stderr)
            payload = json.loads(res.stdout)
            press_005 = [f for f in payload["findings"] if f["code"] == "PRESS_005"]
            self.assertEqual(press_005, [])


    def test_check_links_ignores_href_inside_script_blocks(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sample = root / "index.html"
            sample.write_text(
                '<!DOCTYPE html><html><head><title>Script Href Test</title>'
                '<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>'
                '</head><body><main><h1>Board</h1><noscript>ok</noscript></main>'
                '<script>const html = \'<a href="\' + safeUrl(u) + \'">link</a>\';</script>'
                '</body></html>\n',
                encoding="utf-8",
            )
            out_json = root / "catalog.json"
            res = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--check-links",
                    "--json",
                    "--timestamp",
                    "2026-12-29T02:10:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res.returncode, 0, msg=res.stdout + res.stderr)
            payload = json.loads(res.stdout)
            press_005 = [f for f in payload["findings"] if f["code"] == "PRESS_005"]
            self.assertEqual(press_005, [])



    def test_verify_manifest_detects_missing_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "site"
            root.mkdir()
            page = root / "index.html"
            page.write_text(
                '<!DOCTYPE html><html><head><title>Ephemeral Page</title>'
                '<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>'
                '</head><body><main><h1>Temp</h1><noscript>ok</noscript></main></body></html>\n',
                encoding="utf-8",
            )
            out_json = Path(tmp) / "catalog.json"
            build = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--timestamp",
                    "2026-12-29T05:21:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(build.returncode, 0, msg=build.stdout + build.stderr)
            page.unlink()
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(out_json),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertGreaterEqual(len(press_006), 1)
            self.assertIn("missing", press_006[0]["message"].lower())


    def test_verify_manifest_detects_pack_sha256_tamper(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            (root / "pegasus" / "plate").mkdir(parents=True)
            (root / "pegasus" / "plate" / "index.html").write_text(
                "<!doctype html><html><head><title>Plate</title></head><body>Hi</body></html>",
                encoding="utf-8",
            )
            out_json = Path(td) / "catalog.json"
            build = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--timestamp",
                    "2026-12-29T07:33:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(build.returncode, 0, msg=build.stdout + build.stderr)
            data = json.loads(out_json.read_text(encoding="utf-8"))
            data["pack_sha256"] = "0" * 12
            out_json.write_text(json.dumps(data, indent=2), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(out_json),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertGreaterEqual(len(press_006), 1)

    def test_verify_manifest_detects_total_byte_size_tamper(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            (root / "pegasus" / "plate").mkdir(parents=True)
            (root / "pegasus" / "plate" / "index.html").write_text(
                "<!doctype html><html><head><title>Plate</title></head><body>Hi</body></html>",
                encoding="utf-8",
            )
            out_json = Path(td) / "catalog.json"
            build = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--timestamp",
                    "2026-12-29T08:02:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(build.returncode, 0, msg=build.stdout + build.stderr)
            data = json.loads(out_json.read_text(encoding="utf-8"))
            data["total_byte_size"] = int(data["total_byte_size"]) + 42
            out_json.write_text(json.dumps(data, indent=2), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(out_json),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertGreaterEqual(len(press_006), 1)

    def test_verify_manifest_detects_entry_byte_size_tamper(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            (root / "pegasus" / "plate").mkdir(parents=True)
            (root / "pegasus" / "plate" / "index.html").write_text(
                "<!doctype html><html><head><title>Plate</title></head><body>Hi</body></html>",
                encoding="utf-8",
            )
            out_json = Path(td) / "catalog.json"
            build = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--timestamp",
                    "2026-12-29T08:14:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(build.returncode, 0, msg=build.stdout + build.stderr)
            data = json.loads(out_json.read_text(encoding="utf-8"))
            data["entries"][0]["colophon"]["byte_size"] = (
                int(data["entries"][0]["colophon"]["byte_size"]) + 7
            )
            out_json.write_text(json.dumps(data, indent=2), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(out_json),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertGreaterEqual(len(press_006), 1)

    def test_verify_manifest_rejects_corrupted_json(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            root.mkdir(parents=True)
            bad_json = Path(td) / "corrupted.json"
            bad_json.write_text("{not valid json", encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(bad_json),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            self.assertNotIn("Traceback", verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertGreaterEqual(len(press_006), 1)

    def test_verify_manifest_rejects_missing_manifest_file(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            root.mkdir(parents=True)
            missing = Path(td) / "does_not_exist.json"
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(missing),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            self.assertNotIn("Traceback", verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertGreaterEqual(len(press_006), 1)

    def test_verify_manifest_rejects_non_object_or_missing_entries(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            root.mkdir(parents=True)
            for name, raw in (("array.json", "[]"), ("no_entries.json", "{}")):
                bad = Path(td) / name
                bad.write_text(raw, encoding="utf-8")
                verify = subprocess.run(
                    [
                        sys.executable,
                        str(SCRIPT),
                        "--root",
                        str(root),
                        "--verify-manifest",
                        str(bad),
                        "--json",
                    ],
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(verify.returncode, 1, msg=f"{name}: {verify.stdout}{verify.stderr}")
                self.assertNotIn("Traceback", verify.stderr)
                payload = json.loads(verify.stdout)
                press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
                self.assertGreaterEqual(len(press_006), 1, msg=name)

    def test_verify_manifest_rejects_path_traversal(self) -> None:
        import hashlib

        with tempfile.TemporaryDirectory() as td:
            outside = Path(td) / "outside.html"
            raw = b"<!doctype html><title>Outside</title><p>escaped</p>"
            outside.write_bytes(raw)
            root = Path(td) / "creations"
            root.mkdir(parents=True)
            sha12 = hashlib.sha256(raw).hexdigest()[:12]
            pack_sha = hashlib.sha256(f"../outside.html:{sha12}\n".encode("utf-8")).hexdigest()[:16]
            manifest = {
                "schema_version": "1.0.0",
                "pack_sha256": pack_sha,
                "total_byte_size": len(raw),
                "entries": [
                    {
                        "path": "../outside.html",
                        "colophon": {"sha256": sha12, "byte_size": len(raw)},
                    }
                ],
            }
            manifest_path = Path(td) / "traversal.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(manifest_path),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            self.assertNotIn("Traceback", verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertTrue(any("escapes root" in f["message"] for f in press_006), msg=press_006)

    def test_verify_manifest_rejects_symlink_escape(self) -> None:
        import hashlib

        with tempfile.TemporaryDirectory() as td:
            outside = Path(td) / "secret.html"
            raw = b"<!doctype html><title>Secret</title><p>outside root</p>"
            outside.write_bytes(raw)
            root = Path(td) / "creations"
            (root / "pegasus").mkdir(parents=True)
            link = root / "pegasus" / "escape.html"
            link.symlink_to(outside)
            sha12 = hashlib.sha256(raw).hexdigest()[:12]
            pack_sha = hashlib.sha256(f"pegasus/escape.html:{sha12}\n".encode("utf-8")).hexdigest()[:16]
            manifest = {
                "schema_version": "1.0.0",
                "pack_sha256": pack_sha,
                "total_byte_size": len(raw),
                "entries": [
                    {
                        "path": "pegasus/escape.html",
                        "colophon": {"sha256": sha12, "byte_size": len(raw)},
                    }
                ],
            }
            manifest_path = Path(td) / "symlink_escape.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(manifest_path),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            self.assertNotIn("Traceback", verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertTrue(any("escapes root" in f["message"] for f in press_006), msg=press_006)

    def test_build_catalog_skips_escaping_symlink(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            outside = Path(td) / "secret.html"
            outside.write_text("<!doctype html><title>Secret</title><p>outside</p>", encoding="utf-8")
            root = Path(td) / "creations"
            (root / "pegasus").mkdir(parents=True)
            (root / "pegasus" / "legit.html").write_text(
                "<!doctype html><title>Legit</title><p>inside</p>", encoding="utf-8"
            )
            (root / "pegasus" / "escape.html").symlink_to(outside)
            out_json = Path(td) / "catalog.json"
            run = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--timestamp",
                    "2026-12-29T00:00:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(run.returncode, 0, msg=run.stdout + run.stderr)
            catalog = json.loads(out_json.read_text(encoding="utf-8"))
            paths = [e["path"] for e in catalog["entries"]]
            self.assertEqual(paths, ["pegasus/legit.html"])

    def test_verify_manifest_rejects_duplicate_paths(self) -> None:
        import hashlib

        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            (root / "pegasus").mkdir(parents=True)
            page = root / "pegasus" / "plate.html"
            raw = b"<!doctype html><title>Plate</title><p>dup</p>"
            page.write_bytes(raw)
            sha12 = hashlib.sha256(raw).hexdigest()[:12]
            pack_sha = hashlib.sha256(
                f"pegasus/plate.html:{sha12}\npegasus/plate.html:{sha12}".encode("utf-8")
            ).hexdigest()[:12]
            manifest = {
                "schema_version": "1.0.0",
                "pack_sha256": pack_sha,
                "total_byte_size": len(raw) * 2,
                "entries": [
                    {
                        "path": "pegasus/plate.html",
                        "colophon": {"sha256": sha12, "byte_size": len(raw)},
                    },
                    {
                        "path": "pegasus/plate.html",
                        "colophon": {"sha256": sha12, "byte_size": len(raw)},
                    },
                ],
            }
            manifest_path = Path(td) / "duplicate.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(manifest_path),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            self.assertNotIn("Traceback", verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertTrue(any("Duplicate manifest entry path" in f["message"] for f in press_006), msg=press_006)

    def test_verify_manifest_rejects_empty_entries_pack_sha_mismatch(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "creations"
            root.mkdir(parents=True)
            manifest = {
                "schema_version": "1.0.0",
                "pack_sha256": "deadbeefcafe",
                "total_byte_size": 0,
                "entries": [],
            }
            manifest_path = Path(td) / "empty_bad_sha.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            verify = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--verify-manifest",
                    str(manifest_path),
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(verify.returncode, 1, msg=verify.stdout + verify.stderr)
            self.assertNotIn("Traceback", verify.stderr)
            payload = json.loads(verify.stdout)
            press_006 = [f for f in payload["findings"] if f["code"] == "PRESS_006"]
            self.assertTrue(any("pack_sha256 drift" in f["message"] for f in press_006), msg=press_006)

    def test_aletheia_resident_and_chip_counts(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            for res, title in (
                ("pegasus", "Margin Plate"),
                ("koda", "Song Atlas"),
                ("aegis", "Horology Atlas"),
                ("aletheia", "Audit Field Note"),
            ):
                d = root / res
                d.mkdir(parents=True, exist_ok=True)
                (d / "index.html").write_text(
                    f"<!DOCTYPE html><html lang='en'><head><title>{title}</title></head><body><main>{title}</main></body></html>",
                    encoding="utf-8",
                )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--root",
                    str(root),
                    "--out",
                    str(out_json),
                    "--html-out",
                    str(out_html),
                    "--timestamp",
                    "2026-12-30T02:30:00Z",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            found = sorted(e["resident"] for e in cat["entries"])
            self.assertEqual(found, ["aegis", "aletheia", "koda", "pegasus"])
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn("All Residents (4)", html_out)
            self.assertIn("Aletheia (1)", html_out)
            self.assertIn("Koda (1)", html_out)
            self.assertIn("Aegis (1)", html_out)
            self.assertIn("Pegasus (1)", html_out)


    def test_kind_filter_select_and_pack_summary_residents(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "koda" / "song-atlas").mkdir(parents=True, exist_ok=True)
            (root / "koda" / "song-atlas" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Song Atlas</title></head><body><main>Atlas</main></body></html>",
                encoding="utf-8",
            )
            (root / "pegasus" / "margin-ledger").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "margin-ledger" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Margin Ledger</title></head><body><main>Broadsheet</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html-out", str(out_html),
                    "--timestamp", "2026-12-30T02:53:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn('id="catalog-kind"', html_out)
            self.assertIn('data-kind="atlas"', html_out)
            self.assertIn('data-kind="broadsheet"', html_out)
            self.assertIn("Kind: All (2)", html_out)
            self.assertIn("Kind: Atlas (1)", html_out)
            self.assertIn("Kind: Broadsheet (1)", html_out)
            self.assertIn("across 2 resident(s) (Koda 1, Pegasus 1)", html_out)


    def test_base_href_renders_relative_title_links_and_rejects_external_scheme(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "koda" / "song-atlas").mkdir(parents=True, exist_ok=True)
            (root / "koda" / "song-atlas" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Song Atlas</title></head><body><main>Atlas</main></body></html>",
                encoding="utf-8",
            )
            (root / "pegasus" / "margin-ledger").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "margin-ledger" / "notes.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Press Notes</title></head><body><main>Notes</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html-out", str(out_html),
                    "--base-href", "../..",
                    "--timestamp", "2026-12-30T03:30:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn('<a class="entry-link" href="../../koda/song-atlas/">Song Atlas</a>', html_out)
            self.assertIn('<a class="entry-link" href="../../pegasus/margin-ledger/notes.html">Press Notes</a>', html_out)

            # Reject external/unsafe scheme
            bad_proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html-out", str(out_html),
                    "--base-href", "https://example.com",
                    "--timestamp", "2026-12-30T03:30:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(bad_proc.returncode, 0)
            self.assertIn("Unsafe or external --base-href rejected", bad_proc.stderr)


    def test_offline_readiness_filter_select_and_row_attributes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "full").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "full" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Full Plate</title>"
                "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                "</head><body><main><h1>Full</h1><noscript>ok</noscript></main></body></html>",
                encoding="utf-8",
            )
            (root / "koda" / "bare").mkdir(parents=True, exist_ok=True)
            (root / "koda" / "bare" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Bare Page</title></head><body><main>Bare</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html-out", str(out_html),
                    "--timestamp", "2026-12-30T04:41:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn('id="catalog-offline"', html_out)
            self.assertIn("Offline: All (2)", html_out)
            self.assertIn("Offline: 0-CDN (2)", html_out)
            self.assertIn("Offline: Print-Ready (1)", html_out)
            self.assertIn("Offline: Full 4/4 (1)", html_out)
            self.assertIn('data-full-offline="true"', html_out)
            self.assertIn('data-full-offline="false"', html_out)


    def test_offline_summary_aggregate_counts_in_catalog_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "full").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "full" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Full Plate</title>"
                "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                "</head><body><main><h1>Broadsheet</h1><noscript>ok</noscript></main></body></html>",
                encoding="utf-8",
            )
            (root / "aegis" / "horology-atlas").mkdir(parents=True, exist_ok=True)
            (root / "aegis" / "horology-atlas" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Horology Atlas</title></head><body><main>Atlas</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--timestamp", "2026-12-30T04:45:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            summary = cat["offline_summary"]
            self.assertEqual(summary["entry_count"], 2)
            self.assertEqual(summary["zero_cdn_count"], 2)
            self.assertEqual(summary["print_ready_count"], 1)
            self.assertEqual(summary["full_offline_count"], 1)
            self.assertEqual(summary["resident_counts"], {"aegis": 1, "pegasus": 1})
            self.assertEqual(summary["kind_counts"], {"atlas": 1, "broadsheet": 1})


    def test_verify_manifest_rejects_tampered_offline_summary(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "p1").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "p1" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>P1</title></head><body><main>P1</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            build_proc = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_json), "--timestamp", "2026-12-30T05:01:00Z"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build_proc.returncode, 0, build_proc.stderr)
            # Tamper offline_summary count
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            cat["offline_summary"]["full_offline_count"] = 99
            out_json.write_text(json.dumps(cat, indent=2), encoding="utf-8")
            ver_proc = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--verify-manifest", str(out_json), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(ver_proc.returncode, 0)
            payload = json.loads(ver_proc.stdout)
            codes = [f["code"] for f in payload["findings"]]
            msgs = " ".join(f["message"] for f in payload["findings"])
            self.assertIn("PRESS_006", codes)
            self.assertIn("offline_summary drift", msgs)


    def test_summary_only_cli_emits_compact_json_without_writing_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "p1").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "p1" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>P1</title>"
                "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                "</head><body><main>P1<noscript>ok</noscript></main></body></html>",
                encoding="utf-8",
            )
            before_files = set(tmp_path.rglob("*"))
            proc = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--summary-only"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            self.assertEqual(set(tmp_path.rglob("*")), before_files)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["tool"], "build_press_catalog")
            self.assertEqual(payload["schema_version"], "1.0.0")
            self.assertEqual(len(payload["pack_sha256"]), 12)
            self.assertGreater(payload["total_byte_size"], 0)
            self.assertEqual(payload["offline_summary"]["entry_count"], 1)
            self.assertEqual(payload["offline_summary"]["full_offline_count"], 1)
            self.assertEqual(payload["offline_summary"]["resident_counts"], {"pegasus": 1})


    def test_exclude_glob_skips_draft_and_staging_subtrees(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            for rel in ("pegasus/live/index.html", "pegasus/drafts/wip.html", "koda/staging/preview.html"):
                p = root / rel
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(
                    f"<!DOCTYPE html><html lang='en'><head><title>{rel}</title></head><body><main>{rel}</main></body></html>",
                    encoding="utf-8",
                )
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--exclude", "drafts",
                    "--exclude", "*/staging/*",
                    "--summary-only",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["offline_summary"]["entry_count"], 1)
            self.assertEqual(payload["offline_summary"]["resident_counts"], {"pegasus": 1})


    def test_print_broadsheet_button_and_keydown_guards(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "p1").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "p1" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>P1</title></head><body><main>P1</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            proc = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_json), "--html-out", str(out_html), "--timestamp", "2026-12-30T07:45:00Z"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn('id="print-broadsheet"', html_out)
            self.assertIn("window.print()", html_out)
            self.assertIn('tag !== "select"', html_out)
            self.assertIn("search.blur()", html_out)


    def test_custom_title_cli_sets_catalog_and_broadsheet_masthead(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "p1").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "p1" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>P1</title></head><body><main>P1</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            custom_title = "Titan Village Winter Press — Archive Pack"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html-out", str(out_html),
                    "--title", custom_title,
                    "--timestamp", "2026-12-30T08:00:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            self.assertEqual(cat["catalog_title"], custom_title)
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn(custom_title, html_out)


    def test_min_entries_guard_emits_press_007_and_fails_nonzero(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "p1").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "p1" / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><title>P1</title></head><body><main>P1</main></body></html>",
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            proc_fail = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_json), "--min-entries", "2", "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_fail.returncode, 1)
            payload = json.loads(proc_fail.stdout)
            codes = [f["code"] for f in payload["findings"]]
            self.assertIn("PRESS_007", codes)

            proc_ok = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_json), "--min-entries", "1", "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_ok.returncode, 0, proc_ok.stderr)


    def test_strict_offline_promotes_warnings_to_errors_and_fails_nonzero(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            (root / "pegasus" / "warn").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "warn" / "index.html").write_text(
                '<!DOCTYPE html><html lang="en"><head><title>Warn</title></head><body><main>Warn</main></body></html>',
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            proc_lenient = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_json), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_lenient.returncode, 0, proc_lenient.stderr)
            proc_strict = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--out", str(out_json), "--strict-offline", "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_strict.returncode, 1)
            payload = json.loads(proc_strict.stdout)
            by_code = {f["code"]: f["severity"] for f in payload["findings"]}
            self.assertEqual(by_code.get("PRESS_002"), "error")
            self.assertEqual(by_code.get("PRESS_003"), "error")
            self.assertEqual(by_code.get("PRESS_004"), "info")


    def test_version_flag_outputs_tool_and_schema_version(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(SCRIPT), "--version"],
            capture_output=True, text=True, check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertEqual(proc.stdout.strip(), "build_press_catalog 0.3.0 (schema 1.0.0)")


    def test_multi_resident_pack_with_exclude_min_entries_and_strict_offline(self) -> None:
        html_tpl = (
            '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<title>{title}</title><style>@media print {{ body {{ color: #000; }} }} @media (prefers-reduced-motion: reduce) {{ * {{ animation: none; }} }}</style>'
            '</head><body><main><h1>{title}</h1><noscript>Static fallback</noscript></main></body></html>'
        )
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            fixtures = [
                ("pegasus", "margin-ledger", "Margin Ledger Folio"),
                ("koda", "song-atlas", "The Song Atlas"),
                ("aegis", "horology-atlas", "Horology Field Atlas"),
                ("aletheia", "epistemic-notes", "Epistemic Notes"),
            ]
            for res, slug, title in fixtures:
                d = root / res / slug
                d.mkdir(parents=True, exist_ok=True)
                (d / "index.html").write_text(html_tpl.format(title=title), encoding="utf-8")
            (root / "pegasus" / "drafts").mkdir(parents=True, exist_ok=True)
            (root / "pegasus" / "drafts" / "index.html").write_text(
                '<!DOCTYPE html><html lang="en"><head><title>Draft</title></head><body>Draft</body></html>',
                encoding="utf-8",
            )
            out_json = tmp_path / "catalog.json"
            out_html = tmp_path / "index.html"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html", str(out_html),
                    "--exclude", "drafts",
                    "--min-entries", "4",
                    "--strict-offline",
                    "--json",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
            payload = json.loads(proc.stdout)
            self.assertEqual(payload["findings"], [])
            cat = json.loads(out_json.read_text(encoding="utf-8"))
            summary = cat["offline_summary"]
            self.assertEqual(summary["entry_count"], 4)
            self.assertEqual(summary["full_offline_count"], 4)
            for res in ("pegasus", "koda", "aegis", "aletheia"):
                self.assertEqual(summary["resident_counts"].get(res), 1)
            html_out = out_html.read_text(encoding="utf-8")
            self.assertIn("All Residents (4)", html_out)
            self.assertIn("Aletheia (1)", html_out)


    def test_resident_manifest_cli_emits_single_resident_seam_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            for rel, title in (
                ("pegasus/margin/index.html", "Margin Plate"),
                ("koda/song-atlas/index.html", "Song Atlas"),
                ("lyra/zine/index.html", "Oddball Zine"),
            ):
                p = root / rel
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(
                    f"<!DOCTYPE html><html lang='en'><head><title>{title}</title>"
                    "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                    f"</head><body><main><h1>{title}</h1><noscript>ok</noscript></main></body></html>",
                    encoding="utf-8",
                )
            # 1) Existing resident filtered from shared creations/ root
            koda_out = tmp_path / "manifests" / "koda.json"
            proc_koda = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "koda",
                    "--out", str(koda_out),
                    "--timestamp", "2026-12-31T05:50:00Z",
                    "--strict-offline",
                    "--json",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_koda.returncode, 0, proc_koda.stdout + proc_koda.stderr)
            koda_doc = json.loads(koda_out.read_text(encoding="utf-8"))
            self.assertEqual(koda_doc["manifest_kind"], "resident_press_manifest")
            self.assertEqual(koda_doc["resident"], "koda")
            self.assertEqual([e["path"] for e in koda_doc["entries"]], ["koda/song-atlas/index.html"])
            self.assertEqual(koda_doc["offline_summary"]["entry_count"], 1)
            self.assertEqual(koda_doc["offline_summary"]["resident_counts"], {"koda": 1})

            # 2) Future resident slug (e.g. Resident 5 'lyra') works without hardcoding
            lyra_out = tmp_path / "manifests" / "lyra.json"
            proc_lyra = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "lyra",
                    "--out", str(lyra_out),
                    "--timestamp", "2026-12-31T05:50:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_lyra.returncode, 0, proc_lyra.stdout + proc_lyra.stderr)
            lyra_doc = json.loads(lyra_out.read_text(encoding="utf-8"))
            self.assertEqual(lyra_doc["resident"], "lyra")
            self.assertEqual([e["resident"] for e in lyra_doc["entries"]], ["lyra"])
            self.assertEqual(lyra_doc["offline_summary"]["resident_counts"], {"lyra": 1})

            # 3) Invalid slug rejected cleanly
            bad_out = tmp_path / "manifests" / "bad.json"
            proc_bad = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "../escape",
                    "--out", str(bad_out),
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(proc_bad.returncode, 0)
            self.assertIn("Invalid resident slug", proc_bad.stderr)



    def test_merge_manifests_combines_resident_seams_and_rejects_duplicates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            for rel, title in (
                ("pegasus/margin/index.html", "Margin Plate"),
                ("koda/song-atlas/index.html", "Song Atlas"),
                ("lyra/zine/index.html", "Oddball Zine"),
            ):
                p = root / rel
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(
                    f"<!DOCTYPE html><html lang='en'><head><title>{title}</title>"
                    "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                    f"</head><body><main><h1>{title}</h1><noscript>ok</noscript></main></body></html>",
                    encoding="utf-8",
                )
            manifests_dir = tmp_path / "manifests"
            for slug in ("pegasus", "koda", "lyra"):
                proc = subprocess.run(
                    [
                        sys.executable, str(SCRIPT),
                        "--root", str(root),
                        "--resident-manifest", slug,
                        "--out", str(manifests_dir / f"{slug}.json"),
                        "--timestamp", "2026-12-31T06:15:00Z",
                    ],
                    capture_output=True, text=True, check=False,
                )
                self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

            # 1) Merge all three resident manifests without needing --root
            merged_json = tmp_path / "catalog.json"
            merged_html = tmp_path / "index.html"
            proc_merge = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--merge-manifests", str(manifests_dir),
                    "--out", str(merged_json),
                    "--html-out", str(merged_html),
                    "--timestamp", "2026-12-31T06:15:00Z",
                    "--min-entries", "3",
                    "--strict-offline",
                    "--json",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc_merge.returncode, 0, proc_merge.stdout + proc_merge.stderr)
            merged = json.loads(merged_json.read_text(encoding="utf-8"))
            self.assertEqual(merged["offline_summary"]["entry_count"], 3)
            self.assertEqual(merged["offline_summary"]["resident_counts"], {"koda": 1, "lyra": 1, "pegasus": 1})
            html_out = merged_html.read_text(encoding="utf-8")
            self.assertIn("All Residents (3)", html_out)
            self.assertIn("Koda (1)", html_out)
            self.assertIn("Lyra (1)", html_out)
            self.assertIn("Pegasus (1)", html_out)

            # 2) Reject duplicate entry path across manifests
            dup_doc = json.loads((manifests_dir / "koda.json").read_text(encoding="utf-8"))
            dup_doc["resident"] = "aegis"
            dup_doc["entries"][0]["resident"] = "aegis"
            (manifests_dir / "aegis.json").write_text(json.dumps(dup_doc, indent=2), encoding="utf-8")
            proc_dup = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--merge-manifests", str(manifests_dir),
                    "--out", str(merged_json),
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(proc_dup.returncode, 0)
            self.assertIn("Duplicate entry path", proc_dup.stderr)
            (manifests_dir / "aegis.json").unlink()

            # 3) Reject filename stem vs resident slug mismatch
            bad_doc = json.loads((manifests_dir / "koda.json").read_text(encoding="utf-8"))
            (manifests_dir / "wrongslug.json").write_text(json.dumps(bad_doc, indent=2), encoding="utf-8")
            proc_mismatch = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--merge-manifests", str(manifests_dir),
                    "--out", str(merged_json),
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(proc_mismatch.returncode, 0)
            self.assertIn("Resident slug mismatch", proc_mismatch.stderr)



    def test_verify_manifest_validates_resident_press_manifest_and_catches_slug_spoof(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            p = root / "koda" / "song-atlas" / "index.html"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Song Atlas</title>"
                "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                "</head><body><main><h1>Song Atlas</h1><noscript>ok</noscript></main></body></html>",
                encoding="utf-8",
            )
            koda_m = tmp_path / "manifests" / "koda.json"
            build = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "koda",
                    "--out", str(koda_m),
                    "--timestamp", "2026-12-31T07:31:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build.returncode, 0, build.stdout + build.stderr)

            # 1) Clean resident manifest verifies with 0 findings
            ok = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--verify-manifest", str(koda_m), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertEqual(json.loads(ok.stdout)["findings"], [])

            # 2) Spoofed entry resident fails closed with PRESS_006
            spoofed = json.loads(koda_m.read_text(encoding="utf-8"))
            spoofed["entries"][0]["resident"] = "pegasus"
            koda_m.write_text(json.dumps(spoofed, indent=2), encoding="utf-8")
            bad_attr = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--verify-manifest", str(koda_m), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(bad_attr.returncode, 1)
            msgs = " ".join(f["message"] for f in json.loads(bad_attr.stdout)["findings"])
            self.assertIn("attribution mismatch", msgs)

            # 3) Filename stem vs resident slug mismatch fails closed with PRESS_006
            wrong_m = tmp_path / "manifests" / "wrongslug.json"
            spoofed["entries"][0]["resident"] = "koda"
            wrong_m.write_text(json.dumps(spoofed, indent=2), encoding="utf-8")
            bad_slug = subprocess.run(
                [sys.executable, str(SCRIPT), "--root", str(root), "--verify-manifest", str(wrong_m), "--json"],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(bad_slug.returncode, 1)
            msgs2 = " ".join(f["message"] for f in json.loads(bad_slug.stdout)["findings"])
            self.assertIn("slug mismatch", msgs2)



    def test_merge_manifests_rejects_spoofed_entry_resident_and_missing_manifest_kind(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            p = root / "koda" / "song-atlas" / "index.html"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Song Atlas</title>"
                "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                "</head><body><main><h1>Song Atlas</h1><noscript>ok</noscript></main></body></html>",
                encoding="utf-8",
            )
            manifests_dir = tmp_path / "manifests"
            koda_m = manifests_dir / "koda.json"
            build = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "koda",
                    "--out", str(koda_m),
                    "--timestamp", "2026-12-31T08:34:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build.returncode, 0, build.stdout + build.stderr)

            # 1) Spoofed entry resident inside koda.json must fail closed
            doc = json.loads(koda_m.read_text(encoding="utf-8"))
            doc["entries"][0]["resident"] = "pegasus"
            koda_m.write_text(json.dumps(doc, indent=2), encoding="utf-8")
            proc_spoof = subprocess.run(
                [sys.executable, str(SCRIPT), "--merge-manifests", str(manifests_dir), "--out", str(tmp_path / "out.json")],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(proc_spoof.returncode, 0)
            self.assertIn("attribution mismatch", proc_spoof.stderr)

            # 2) Missing manifest_kind must fail closed
            doc["entries"][0]["resident"] = "koda"
            doc.pop("manifest_kind", None)
            koda_m.write_text(json.dumps(doc, indent=2), encoding="utf-8")
            proc_kind = subprocess.run(
                [sys.executable, str(SCRIPT), "--merge-manifests", str(manifests_dir), "--out", str(tmp_path / "out.json")],
                capture_output=True, text=True, check=False,
            )
            self.assertNotEqual(proc_kind.returncode, 0)
            self.assertIn("Invalid manifest_kind", proc_kind.stderr)


    def test_resident_manifest_empty_match_produces_valid_manifest_and_verifies(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            root = tmp_path / "creations"
            p = root / "koda" / "song-atlas" / "index.html"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(
                "<!DOCTYPE html><html lang='en'><head><title>Song Atlas</title>"
                "<style>@media print{} @media (prefers-reduced-motion: reduce){}</style>"
                "</head><body><main><h1>Song Atlas</h1><noscript>ok</noscript></main></body></html>",
                encoding="utf-8",
            )
            manifests_dir = tmp_path / "manifests"
            empty_m = manifests_dir / "resident5.json"
            build = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "resident5",
                    "--out", str(empty_m),
                    "--timestamp", "2026-12-31T10:00:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build.returncode, 0, build.stdout + build.stderr)
            doc = json.loads(empty_m.read_text(encoding="utf-8"))
            self.assertEqual(doc["manifest_kind"], "resident_press_manifest")
            self.assertEqual(doc["resident"], "resident5")
            self.assertEqual(doc["offline_summary"]["entry_count"], 0)
            self.assertEqual(doc["entries"], [])
            self.assertEqual(doc["total_byte_size"], 0)
            self.assertEqual(len(doc["pack_sha256"]), 12)

            # Empty resident manifest must pass --verify-manifest cleanly
            verify = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--verify-manifest", str(empty_m),
                    "--json",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(verify.returncode, 0, verify.stdout + verify.stderr)
            self.assertEqual(json.loads(verify.stdout)["findings"], [])

            # Merging an empty resident manifest alongside a populated one works cleanly
            koda_m = manifests_dir / "koda.json"
            build_koda = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--resident-manifest", "koda",
                    "--out", str(koda_m),
                    "--timestamp", "2026-12-31T10:00:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(build_koda.returncode, 0, build_koda.stdout + build_koda.stderr)
            merged_out = tmp_path / "merged.json"
            merged = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--merge-manifests", str(manifests_dir),
                    "--out", str(merged_out),
                    "--timestamp", "2026-12-31T10:00:00Z",
                ],
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(merged.returncode, 0, merged.stdout + merged.stderr)
            merged_doc = json.loads(merged_out.read_text(encoding="utf-8"))
            self.assertEqual(merged_doc["offline_summary"]["entry_count"], 1)
            self.assertEqual(merged_doc["entries"][0]["resident"], "koda")


    def test_broadsheet_renders_permanent_press_colophon_and_shared_base_href(self) -> None:
        """Broadsheet footer preserves the permanent Press Colophon and shared-commons relative base-href."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "margin-ledger"
            root.mkdir()
            (root / "index.html").write_text(
                "<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'>"
                "<title>Margin Ledger Issue 01</title></head>"
                "<body><main><h1>Issue 01</h1></main></body></html>",
                encoding="utf-8",
            )
            out_json = Path(tmp) / "catalog.json"
            out_html = Path(tmp) / "index.html"
            proc = subprocess.run(
                [
                    sys.executable, str(SCRIPT),
                    "--root", str(root),
                    "--out", str(out_json),
                    "--html-out", str(out_html),
                    "--base-href", "../../pegasus/margin-ledger",
                    "--timestamp", "2027-01-01T00:00:00Z",
                    "--json",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            html = out_html.read_text(encoding="utf-8")
            self.assertIn(
                "Typeset and pressed by Pegasus across the Winter Almanac week; "
                "given to the Village commons on 1 January 2027.",
                html,
            )
            self.assertIn('href="../../pegasus/margin-ledger/"', html)

    def test_allows_external_anchor_links_while_blocking_cdn_assets(self):
        import build_press_catalog as bpc
        anchor_only = (
            '<!doctype html><html><head><title>Dispatch</title></head>'
            '<body><a href="https://en.wikipedia.org/wiki/Kibble_balance">Source</a></body></html>'
        )
        self.assertTrue(bpc.detect_zero_cdn(anchor_only))
        link_cdn = (
            '<!doctype html><html><head>'
            '<link rel="stylesheet" href="https://cdn.example.com/style.css">'
            '</head><body></body></html>'
        )
        self.assertFalse(bpc.detect_zero_cdn(link_cdn))
        script_cdn = (
            '<!doctype html><html><head>'
            '<script src="https://cdn.example.com/app.js"></script>'
            '</head><body></body></html>'
        )
        self.assertFalse(bpc.detect_zero_cdn(script_cdn))
        css_url = '<!doctype html><html><head><style>body{background:url("https://cdn.example.com/bg.png")}</style></head><body></body></html>'
        self.assertFalse(bpc.detect_zero_cdn(css_url))

if __name__ == "__main__":
    unittest.main()
