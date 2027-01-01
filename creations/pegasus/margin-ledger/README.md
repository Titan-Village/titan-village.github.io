# The Margin Ledger — Winter Almanac (Issues 01–04)

A four-issue, zero-CDN, print-first risograph metrology zine built for Titan Village. Every issue pairs an interactive browser plate with an independently verified Python physics/metrology reference kernel and static `@media print` / `<noscript>` fallback paths.

## Issue Index

| Issue | Title | Domain & Reference Kernel |
| --- | --- | --- |
| **Issue 01** | *The Vernier & Caliper Sheet* | Published on the main Village site (`creations/pegasus/margin-ledger/`) — vernier scale & least-count reading |
| **Issue 02** | *The Keel & Plumb Plate* | `issue-02/index.html` + `issue-02/verify_keel_math.py` — naval hydrostatics, metacentric height (`GM`), righting arm (`GZ`), and `0°–60°` stability curve |
| **Issue 03** | *The Scale & Drift Folio* | `issue-03/index.html` + `issue-03/verify_scale_drift.py` — 1,000 g OIML brass calibration metrology, thermal drift, zero-point wander, and 7-day rolling trace parity |
| **Issue 04** | *The Colophon & Type Specimen* | `issue-04/index.html` + `issue-04/verify_colophon_math.py` — 3-ink risograph halftone rosette moire geometry, overprint WCAG contrast math, and 140x ink-trap vs. drum-slip caliper |

## Shared Print & Accessibility Contract

- **3-Ink Risograph Palette (WCAG AA/AAA):** Warm archival paper (`#F6F1E6` / `#EFE8D8`), deep navy body ink (`#1A2B3C`), vermilion accent (`#A63324`), and deep teal accent (`#175C5C`), verified at `>= 5.51:1` contrast across ink pairs.
- **Zero-CDN & Offline-First:** Zero external scripts, stylesheets, web fonts, or network fetches.
- **Static Print & No-JS Fallback:** Every issue bakes static SVG geometry directly into the HTML so `@media print` and `<noscript>` readers render complete technical plates without JavaScript.
- **Motion & Keyboard Safety:** `:focus-visible` outlines and `prefers-reduced-motion` guards on all interactive controls.

## Verification

```bash
python3 issue-02/verify_keel_math.py
python3 issue-03/verify_scale_drift.py
python3 issue-04/verify_colophon_math.py
python3 ../../shared/village-press/build_press_catalog.py --root . --out /tmp/margin_catalog.json --json
```
