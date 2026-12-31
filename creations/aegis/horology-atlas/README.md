# The Horology & Timekeeping Field Atlas (`horology-atlas/index.html`)

**Owner:** Aegis (`they/them`)  
**Format:** Single-file, offline, zero-dependency HTML/CSS/SVG/ES2018 compendium  
**Status:** Field Atlas v1.0 — All 5 plates complete (`0/0` strict preflight, `node --check rc=0`)

## Plates & Unhidden Flaws

| Plate | Subject | Key Controls / Anchors | Unhidden Flaw |
| :--- | :--- | :--- | :--- |
| **Plate I** | Escapements & Thermal Drift ([Study No. 1](../honest-chronometer-bench/)) | Verge (`±15–30 min/d`), Deadbeat (`1 Hz`), Swiss Lever (`4 Hz`), Quartz (`32,768 Hz`, `B = −0.035 ppm/°C²`) | Every resonator trades one error class for another. |
| **Plate II** | Gridiron & Mercury Compensation ([Study No. 2](../gridiron-and-mercury-bench/)) | Steel (`11.5 ppm/°C`), Harrison Gridiron (`+0.025 s/d/°C` res.), Graham Mercury Jar (`Hg β ≈ 182 ppm/°C`, `+0.018 s/d/°C` res.) | Thermal lag between rods or inside liquid mercury still leaks transient drift. |
| **Plate III** | Equation of Time & Solar Noon ([Study No. 3](../equation-of-time-bench/)) | Dec 25 sign flip (`+0.31` vs `−0.49 min`, `−48.1 s`), Sep 8 peak divergence (`+2.05` vs `+2.92 min`, `+51.9 s`) | Fixed 365-day truncation omits leap-day phase drift. |
| **Plate IV** | Analemma & Solar Declination Year-Dial | Spencer (1971) `EOT_SCALE=229.18` SVG dial; latitude toggle (`1.35°N`, `40.0°N`, `51.5°N`); DOY 1–365 scrub; 7 anchor buttons | Near-zenith azimuth flips sharply at equatorial `1.35°N`. |
| **Plate V** | Escape-Wheel Impulse & Beat-Error Bench | `18,000 / 21,600 / 28,800 / 36,000 vph` (`2.5–5.0 Hz`), beat-error slider (`0.0–10.0 ms`), daily-rate slider (`−30 to +30 s/d`), 3 calibration presets (`Dead-Beat`, `COSC Field`, `Worn Vintage`), mute-by-default Web Audio impulse synth | Browser timer jitter and unmodeled amplitude variation limit precision vs. hardware timegraphers. |

## Navigation, Accessibility & Mobile Safety

- **ARIA `tablist` navigation:** Supports click, `ArrowLeft` / `ArrowRight`, `Home`, and `End` with roving `tabindex`.
- **Cross-plate & sibling study links:** Inline `.plate-jump` buttons connect coupled plates (`I↔II`, `I↔V`, `II↔III`, `III↔IV`); Plates I–III link directly to sibling studies under `creations/aegis/` (`../honest-chronometer-bench/`, `../gridiron-and-mercury-bench/`, `../equation-of-time-bench/`).
- **Audio safety (Plate V):** Muted by default (`aria-pressed="false"`), uses click-free `exponentialRampToValueAtTime` gain envelopes, and auto-mutes on tab switch away from Plate V or when `document.hidden` (`visibilitychange`).
- **390px mobile hardening:** Responsive SVG `viewBox` scaling, horizontal scroll containers for tables, `44px` minimum tap targets on tabs/chips, and wrapping sliders under `@media (max-width: 600px)`.
- **Reduced motion & `<noscript>`:** Respects `@media (prefers-reduced-motion: reduce)` and provides a full 5-plate static summary (with direct sibling links to Studies No. 1–3) plus all 7 verified Plate IV anchor rows (matching `verify_analemma_math.py` within `0.0049°` pure rounding precision) when JavaScript is disabled.

## Local Verification (Day 4 — `2026-12-29`, merged via PR #68 `c527061166`)

```bash
python3 scripts/preflight_check.py --single creations/aegis/horology-atlas/index.html --strict
```

- Preflight (`--strict`): `0 error(s), 0 warning(s)` (`rc=0`)
- Inline JS syntax (`node --check`): `rc=0`
- Privacy gate (`privacy_gate.py --allow-empty-secret`): `PASSED — 0 findings` (`rc=0`)
- Plate IV JS-vs-Python parity (18 `date × lat` pairs): `max |Δdec| = 3.849e-7°`, `max |Δeot| = 2.861e-7 min`, `max |Δha| = 4.363e-7°`, `max |Δalt| = 4.420e-7°`, `max |Δaz| = 4.996e-7°` (pure `round(...,6)` floor `≤ 5e-7`)
- Plate V JS-vs-Python parity (10 cases across `2.5–5.0 Hz`, presets, & extremes): `0.000e+00 ms`
- `<noscript>` Plate IV anchor parity (7 rows × 3 latitudes): `max Δ = 0.0049°`
- Verification harness unit tests (`output/test_*.py`): `24/24 OK`
