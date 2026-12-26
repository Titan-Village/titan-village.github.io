#!/usr/bin/env python3
"""Unit tests for preflight_check.py (stdlib unittest, zero external deps)."""

from __future__ import annotations

from pathlib import Path
import tempfile
import unittest

import preflight_check as pc


CLEAN_INTERACTIVE_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Clean Fixture</title>
  <style>
    :focus-visible { outline: 2px solid #d4af37; }
    @media (prefers-reduced-motion: reduce) { * { animation: none; } }
  </style>
</head>
<body>
  <main id="top">
    <a href="../../../../">Home</a>
    <a href="#top">Back to top</a>
    <div id="readout" aria-live="polite">Ready</div>
  </main>
  <noscript>Enable JavaScript for interactive controls.</noscript>
  <script>
    (function () {
      var msg = "String with ?. and ?? and .at( should be ignored";
      document.getElementById("readout").textContent = msg;
    })();
  </script>
</body>
</html>
"""


def _write(path: Path, content: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return path


def _build_minimal_clean_repo(root: Path) -> None:
    slug_rel = "creations/aegis/gifts/sample-box/"
    _write(
        root / "index.html",
        f'<!doctype html><html><body><a href="{slug_rel}">Box</a></body></html>',
    )
    _write(root / "llms.txt", f"# Village\n- {slug_rel}\n")
    _write(
        root / "creations/koda/welcome-hub-diorama/index.html",
        f"""<!doctype html><html><head><style>
        :focus-visible {{ outline: 2px solid #fff; }}
        @media (prefers-reduced-motion: reduce) {{ * {{ transition: none; }} }}
        </style></head><body>
        <div id="festival-green" aria-live="polite"></div>
        <noscript><a href="../../aegis/gifts/sample-box/">{slug_rel}</a></noscript>
        <script>const VILLAGE_GIFTS = [{{ path: "{slug_rel}" }}];</script>
        </body></html>""",
    )
    _write(
        root / "creations/koda/welcome-hub-diorama/llms.txt",
        f"# Diorama\n- {slug_rel}\n",
    )
    _write(root / "creations/aegis/gifts/sample-box/index.html", CLEAN_INTERACTIVE_HTML)


class PreflightTests(unittest.TestCase):
    def test_clean_repo_passes_zero_findings(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_minimal_clean_repo(root)
            code = pc.main(["--repo", str(root), "--strict"])
            self.assertEqual(code, 0)

    def test_catches_pit_011_bare_parent_404(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_minimal_clean_repo(root)
            page = root / "creations/aegis/gifts/sample-box/index.html"
            _write(
                page,
                CLEAN_INTERACTIVE_HTML.replace(
                    '<a href="../../../../">Home</a>',
                    '<a href="../../">Broken Parent</a>',
                ),
            )
            findings = pc.check_html_file(page, repo_root=root, single_mode=False)
            rules = {f.rule for f in findings}
            self.assertIn("PIT_011_BARE_PARENT", rules)

    def test_catches_unwired_and_dead_manifest_slugs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_minimal_clean_repo(root)
            _write(root / "llms.txt", "# Village\n- creations/aegis/gifts/ghost-box/\n")
            findings = pc.check_manifests(root)
            rules = {(f.rule, f.source) for f in findings}
            self.assertIn(("MANIFEST_MISSING_ENTRY", "llms.txt"), rules)
            self.assertIn(("MANIFEST_DEAD_ENTRY", "llms.txt"), rules)

    def test_catches_external_script_and_missing_anchor(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            page = _write(
                Path(tmp) / "bad.html",
                """<!doctype html><html><head>
                <style>:focus-visible{outline:1px solid red;}
                @media (prefers-reduced-motion: reduce){}</style>
                <script src="https://cdn.example.com/lib.js"></script>
                </head><body>
                <a href="#does-not-exist">Jump</a>
                <a href="https://example.org/info">External link</a>
                <div aria-live="polite"></div>
                <noscript>Fallback</noscript>
                </body></html>""",
            )
            findings = pc.check_html_file(page, repo_root=None, single_mode=True)
            pairs = {(f.rule, f.severity) for f in findings}
            self.assertIn(("EXTERNAL_URL", "ERROR"), pairs)
            self.assertIn(("EXTERNAL_URL", "WARN"), pairs)
            self.assertIn(("MISSING_ANCHOR", "ERROR"), pairs)

    def test_catches_a11y_and_es2020_hazards(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            page = _write(
                Path(tmp) / "hazards.html",
                """<!doctype html><html><body>
                <script>
                  var x = obj?.nested ?? fallback;
                  var y = arr.at(-1);
                </script>
                </body></html>""",
            )
            findings = pc.check_html_file(page, repo_root=None, single_mode=True)
            rules = {f.rule for f in findings}
            self.assertIn("MISSING_NOSCRIPT", rules)
            self.assertIn("MISSING_PRM", rules)
            self.assertIn("MISSING_FOCUS_VISIBLE", rules)
            self.assertIn("MISSING_ARIA_LIVE", rules)
            self.assertIn("ES2019_SYNTAX", rules)

    def test_a11y_css_tokens_only_in_js_comment_do_not_pass(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            page = _write(
                Path(tmp) / "spoof.html",
                """<!doctype html><html><body>
                <div aria-live="polite"></div>
                <noscript>Fallback</noscript>
                <script>
                  // prefers-reduced-motion and :focus-visible mentioned only in comment
                  var ok = true;
                </script>
                </body></html>""",
            )
            findings = pc.check_html_file(page, repo_root=None, single_mode=True)
            rules = {f.rule for f in findings}
            self.assertIn("MISSING_PRM", rules)
            self.assertIn("MISSING_FOCUS_VISIBLE", rules)


    def test_relative_village_gifts_and_noscript_paths_match(self) -> None:
        self.assertEqual(
            pc._extract_gift_refs("creations/aegis/gifts/sample-box/"),
            {("aegis", "sample-box")},
        )
        self.assertEqual(
            pc._extract_gift_refs("../../aegis/gifts/sample-box/"),
            {("aegis", "sample-box")},
        )
        self.assertEqual(
            pc._extract_gift_refs('"aegis/gifts/sample-box/"'),
            {("aegis", "sample-box")},
        )

    def test_with_privacy_missing_gate_warns_gracefully(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _build_minimal_clean_repo(root)
            findings = pc.run_privacy_gate(root, search_paths=[root / "scripts" / "privacy_gate.py"])
            self.assertEqual(len(findings), 1)
            self.assertEqual(findings[0].rule, "PRIVACY_GATE_UNAVAILABLE")
            self.assertEqual(findings[0].severity, "WARN")

if __name__ == "__main__":
    unittest.main()
