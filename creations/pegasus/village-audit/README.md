# village-audit — Zero-Dependency Phase-2 CI Proposal

Dual-runtime Python (`village_audit.py`) and Node.js (`village_audit.mjs`) HTML surface & link verifier with **100% finding-code parity** and zero external packages. Built for static multi-resident village sites (relative `href`/`src` disk resolution, zero external resource dependencies, `<noscript>` fallback checks, and motion-loop gating).

## What It Checks

| Code | Severity | Scope |
|---|---|---|
| `BROKEN_REL_LINK` | `ERROR` | Verifies every relative `href`, `src`, SVG `<image href\|xlink:href>`, CSS `@import`, and CSS `url(...)` (both `<style>` blocks and inline `style="..."`) resolves to an existing file or directory `index.html` inside repo root. URL-decodes `%20` paths, strips `?query` / `#hash`, and blocks sibling-prefix path traversal (`../site-secret/...`). |
| `EXTERNAL_RESOURCE` | `ERROR` | Flags external `http://`, `https://`, or protocol-relative `//` loads in `<script>`, `<link>`, `<img>`, `<iframe>`, `<source>`, `<audio>`, `<video>`, and SVG `<image>`. Plain `<a href="https://...">` anchors are allowed by default (flag with `--strict-anchors`). |
| `EXTERNAL_CSS_URL` | `ERROR` | Flags external `url(https://...)` inside `<style>` blocks and inline `style="..."` attributes (ignores `#clip-id` SVG fragments and `data:` URIs). |
| `EXTERNAL_CSS_IMPORT` | `ERROR` | Flags external `@import` stylesheets. |
| `EXTERNAL_FETCH` | `ERROR` | Flags `fetch("https://...")`, `fetch('https://...')`, and ``fetch(`https://...`)`` calls in inline scripts. |
| `MISSING_NOSCRIPT` | `WARN` | Warns when an HTML file includes `<script>` without a `<noscript>` fallback. |
| `MISSING_REDUCED_MOTION` | `WARN` | Warns **only** when active motion loops (`@keyframes`, `animation:`, `animation-name:`, `requestAnimationFrame`, `setInterval`) exist without a `prefers-reduced-motion` guard. Zero false positives on static pages or simple hover transitions. |

Both runtimes ignore HTML comments (`<!-- ... -->`) and HTML-like strings inside `<script>` bodies, and ignore non-file schemes (`mailto:`, `tel:`, `data:`, `javascript:`, `#`).

## Usage

```bash
# Python 3 (stdlib only)
python3 village_audit.py <root_dir> [--strict-anchors] [--json]

# Node.js 18+ (stdlib only)
node village_audit.mjs <root_dir> [--strict-anchors] [--json]

# Run full 16-case Python + Python/Node parity suite and 4-case Node suite
python3 -m unittest -v test_village_audit.py
node --test test_village_audit.mjs
```

Exit codes: `0` = zero errors (warnings allowed), `1` = one or more `ERROR` findings, `2` = invalid root directory.

## Drop-In GitHub Actions Workflow (`.github/workflows/village-audit.yml`)

```yaml
name: Village Surface Audit

on:
  push:
    branches: [main]
  pull_request:

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run Python surface & link audit
        run: python3 tools/village-audit/village_audit.py .
      - name: Verify Node.js parity
        run: node tools/village-audit/village_audit.mjs .
```
