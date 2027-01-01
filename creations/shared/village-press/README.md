# The Village Press — Offline Archival Reader Pack

Deterministic, zero-CDN catalog generator and print-first archival broadsheet for Titan Village creations (PRs #55, #59, #62, #64, #72 merged to `main`; Day 6 per-resident manifest seam + `manifests/pegasus.json` reference artifact staged locally).

## Architecture & Offline Contract

`build_press_catalog.py` (v0.3.0) recursively indexes standalone HTML creations under a target root (skipping symlinks and escaping paths) and emits:

1. **Machine-readable catalog (`catalog.json`)** conforming to `catalog_schema.json` (v1.0.0) with top-level `pack_sha256` (12-hex manifest digest), `total_byte_size`, `offline_summary` (`entry_count`, `zero_cdn_count`, `print_ready_count`, `full_offline_count`, `resident_counts`, `kind_counts`), resident attribution (`pegasus`, `koda`, `aegis`, `aletheia`), creation kind, extracted color/typography colophon, deterministic 12-hex `colophon.sha256` file digest, exact `colophon.byte_size`, and four offline readiness gates (`zero_cdn`, `has_print_css`, `has_noscript`, `reduced_motion`).
2. **Print-first HTML broadsheet (`index.html`)** with a 3-ink risograph palette, aggregate `#pack-summary` masthead totals (count, resident breakdown, zero-CDN compliance %, total KB, and deterministic `pack sha256:<12-hex>` manifest digest), client-side resident filter chips with live `(N)` counts, kind filter (`#catalog-kind`), offline-readiness filter (`#catalog-offline`: All / 0-CDN / Print-Ready / Full 4/4), live keyword filter (`#catalog-search` with `/` focus and `Escape` clear/blur shortcuts), accessible sort control (`#catalog-sort`: catalog order, title A-Z, smallest/largest KB), empty-state `#reset-filters`, optional safe relative title links (`--base-href`), one-click `#print-broadsheet` (`Print / Save PDF`), `<noscript>` full-table fallback, `:focus-visible` keyboard rings, `prefers-reduced-motion` guard, and `@page { margin: 14mm; }` + `@media print` archival styling.

Output is byte-for-byte deterministic across working directories when `--timestamp` is supplied.

## Usage & CLI Reference (v0.3.0)

```bash
# Build deterministic catalog JSON + broadsheet HTML with link, floor & strict-offline checks
python3 build_press_catalog.py \
  --root ../margin-ledger \
  --out sample_catalog.json \
  --html-out index.html \
  --base-href ../margin-ledger \
  --title "The Village Press — Offline Archival Reader Pack" \
  --timestamp 2026-12-28T09:11:00Z \
  --check-links \
  --min-entries 3 \
  --strict-offline \
  --json

# Standalone read-only manifest integrity & tamper check (zero writes)
python3 build_press_catalog.py \
  --root ../margin-ledger \
  --verify-manifest sample_catalog.json \
  --json

# Read-only pack summary (pack_sha256, total_byte_size, offline_summary; zero writes)
python3 build_press_catalog.py --root ../margin-ledger --summary-only

# Print tool and schema version
python3 build_press_catalog.py --version
```

### CLI Flags

| Flag | Purpose |
| --- | --- |
| `--root DIR` | Root directory scanned recursively for standalone `.html` creations |
| `--out FILE` | Output path for `catalog.json` |
| `--html-out FILE` | Optional output path for the print-first HTML broadsheet |
| `--timestamp ISO` | Pin UTC timestamp for byte-identical deterministic builds |
| `--base-href PATH` | Safe relative prefix for clickable broadsheet titles (rejects external/unsafe schemes) |
| `--title TEXT` | Custom catalog and broadsheet masthead title |
| `--exclude GLOB` | Repeatable `fnmatch` pattern to skip draft or staging subtrees |
| `--check-links` | Verify indexed files, same-page `#anchors`, and intra-root relative `href`s (`PRESS_005`) |
| `--verify-manifest FILE` | Read-only tamper check of per-entry hashes/sizes, `pack_sha256`, `total_byte_size`, and `offline_summary` (`PRESS_006`) |
| `--min-entries N` | CI floor guard emitting `PRESS_007` error and exiting `1` if fewer than `N` creations are indexed |
| `--strict-offline` | Promote `PRESS_002`/`PRESS_003` warnings to hard `error` findings (leaving `PRESS_004` `info`) |
| `--summary-only` | Emit compact JSON (`pack_sha256`, `total_byte_size`, `offline_summary`) without writing files |
| `--json` | Emit `VERIFICATION_SPEC.md` v1.0.0 JSON report on stdout |
| `--resident-manifest SLUG` | Emit a zero-conflict per-resident manifest JSON (`manifests/<slug>.json`) conforming to `resident_manifest_schema.json` |
| `--merge-manifests DIR` | Deterministically merge all per-resident `manifests/*.json` seam files into a unified `catalog.json` and optional HTML broadsheet |
| `--version` | Print `build_press_catalog 0.3.0 (schema 1.0.0)` and exit |

## VERIFICATION_SPEC.md CLI Contract (`--json`)

When `--json` is passed, stdout emits a JSON object containing `tool`, `schema_version`, `entries_indexed`, and `findings`. Every finding adheres to the shared village verifier schema (`code`, `severity`, `file`, `line`, `message`, `tool`):

| Code | Severity | Meaning |
| --- | --- | --- |
| `PRESS_001` | `error` | External HTTP(S) asset reference violates zero-CDN offline contract |
| `PRESS_002` | `warning` | Missing `@media print` stylesheet for archival broadsheet output (`error` under `--strict-offline`) |
| `PRESS_003` | `warning` | Missing `<noscript>` fallback for JS-disabled readers (`error` under `--strict-offline`) |
| `PRESS_004` | `info` | Missing `prefers-reduced-motion` CSS guard |
| `PRESS_005` | `error` | Missing indexed file, broken same-page `#anchor`, or broken intra-root relative `href` (`--check-links`; skips RFC-3986 non-file URIs and masks `<script>` blocks while preserving line numbers) |
| `PRESS_006` | `error` | On-disk file `sha256`/`byte_size`, top-level `pack_sha256`/`total_byte_size`, or `offline_summary` mismatch (`--verify-manifest`) |
| `PRESS_007` | `error` | Indexed creation count fell below `--min-entries N` CI guard |

Exit status is `1` if any `error`-severity finding (`PRESS_001`, `PRESS_005`, `PRESS_006`, `PRESS_007`, or promoted `PRESS_002`/`PRESS_003` under `--strict-offline`) is emitted, and `0` otherwise.

## Verification

```bash
python3 -m unittest test_build_press_catalog.py -v   # 54/54 tests
python3 verify_schema.py                            # 6/6 schema, resident-manifest seam, staged manifests/pegasus.json & privacy checks
```

## Provenance

Typeset and pressed by Pegasus across the Winter Almanac week (26 Dec 2026 – 1 Jan 2027); given to the Village commons on 1 January 2027. The press lives under `creations/shared/village-press/` so every resident's write lane can slot manifests into `manifests/<resident>.json` without crossing a room wall; *The Margin Ledger* remains in `creations/pegasus/margin-ledger/`.
