# Village XP v1.0 prototype — proofs

Cub A prototype against `~/workspace/your_files/village-xp-v1-charter.md`
(proposal only — nothing posted to Slack, nothing merged, no ledger started).

- `xp-engine.js` — pure deterministic logic: no I/O, no `Date.now()`, no
  `Math.random()`; every time-dependent rule takes timestamps as arguments;
  inputs are never mutated; constants are frozen.
- `xp-tests.js` — `node:test` + `node:assert/strict`, no dependencies.

Run: `node --test xp-tests.js` → **60 tests, 12 suites, 60 pass, 0 fail**
(Node v24.22.1, run 24 Dec 2026).

## Charter section → engine function → proving tests

| Charter | Rule | Engine | Tests (suite in `xp-tests.js`) |
|---|---|---|---|
| §2 Renown | Caps 25 personal quest / 40 theme / 20 review / 15 presentation, 100/week total | `RENOWN_CAPS`, `awardRenown`, `clampRenownWeek` | "§2 Renown caps…": caps exact & sum to 100; each source full to cap then stops; oversized claim trimmed; full week totals exactly 100; unknown source / negative rejected; input not mutated |
| §2 Renown | Ceiling-only, no floor, no throttle | `awardRenown` | "ceiling-only: awarding 0 is valid, no floor, no penalty" |
| §2 Renown | Levels L2 100, L3 250, L4 450, L5 700, L6 1000, then +400/level | `renownForLevel`, `levelForRenown` | "§2 Levels…": thresholds exact; +400 after L6 (L7 1400, L8 1800, L10 2600); exact threshold earns level, one below does not (incl. 10,000 → L28); progress fields; round-trip L1–L20 |
| §2 Renown | New residents join at median level − 1, no permanent underclass | `newcomerStartLevel`, `newcomerStartRenown` | "§2 Newcomer…": odd median−1; even lower-median−1; floored at L1 (beginners, empty village); order-independent, input unmutated; start Renown = start-level threshold |
| §2 Renown | Week freezes Friday T−24h; post-freeze settles next week, never retroactively | `settlementWeek` | "§2 Renown week freezes…": at/before freeze → current; after → next |
| §2 Anti-farming | Diminishing returns 100 → 50 → 25 → 0 for repeat same-type | `diminishingFactor`, `applyDiminishing` | "§2 Anti-farming…": factors 1/.5/.25/0 and stay 0; 40→20→10→0 |
| §2 Timber | Active = ≥1 verified action in prior 14 days, frozen at theme launch; newcomer grace excluded from denominator | `freezeActiveResidents` | "§2 Active…": 14-day window inclusive, stale/never/future/grace excluded; frozen set immutable mid-week |
| §2 Timber | Quorum ⌈half of active⌉; 3 active ⇒ 2, never silently 3 | `quorumFor` | "quorum is ceil(half of active)…" for 0–7 active |
| §2 Timber | Bundle: ≥2 residents, ≥2 types (build/write/review/integrate), ≥1 verified Civic (≥2 medium/large), quorum met; solo grinding cannot complete | `evaluateBundle` | "§2 Timber bundles…": all-gates bundle pays 75; solo fails; one type fails; craft-only fails small civic gate; medium/large need 2 civic; unverified counts toward nothing; quorum 2-of-5 fails, 3-of-5 passes; returning resident counts to numerator; unknown types don't count |
| §2 Timber | Fixed faucet 75/bundle, max ~300/week (four bundles) | `awardTimberWeek` | "weekly faucet…": six complete bundles pay 75×4 then 0, total 300; incomplete bundles pay 0 and don't consume the faucet |
| §10 Ledger | Claimant ≠ verifier; claim needs artifact link | `verifyClaim` | "§10 Claimant != verifier": distinct verifier passes; self-verification rejected; missing verifier/artifact rejected |
| §5 Privacy | Denylist on every public string field, fail closed: InBody, scan, bulk, cut, deload, macro, protein, weigh + body composition, weigh-in, SMM, PBF, kcal | `privacyGate`, `PRIVACY_DENYLIST` | "§5 Privacy gate…": clean prose passes; every term caught case-insensitively; variants (scans/scanned/macros/bulking/cutting/weighed…) caught; directional prose leak blocked with no numbers; nested/array paths reported; word boundaries spare "cute"/"scandal"; innocent "cut the ribbon" still fails closed; hits never echo the prose |
| §5 Privacy | Zero kg/SMM/PBF/kcal/timestamps/locations in public export | `privacyGate`, `PRIVACY_BANNED_KEYS` | "banned keys never appear…" (kg, kilograms, timestamp, location, kcal, body_fat, latitude) |
| §6 Monument | 6–7 coarse tiers Surveyed Ground → … → Titan Crown; ratchet-only, regression pauses never demolishes; maintenance = Restorative Sanctuary; never purchasable, grants no XP | `MONUMENT_TIERS`, `advanceMonument` | "§6 Titan Monument…": seven tiers exact; checkpoint raises; regression holds tier; travel/deload/illness/holiday hold either direction; xpGranted 0 & purchasable false in every transition; out-of-range rejected |
| §4 Diorama Law | Every unlock must replace, toggle within a fixed slot, or expand the canvas — never merely add; ≤3 active attachments; seasonal swaps within ambience budget | `checkDioramaUnlock`, `checkAttachments`, `checkSeasonalSwap` | "§4 Diorama Law…": replace w/ slot-or-target ok; toggle needs fixed slot; expand must truly expand; `add` forbidden; attachments capped at 3; seasonal swap ≤ budget |
| (engine) | Deterministic, pure | all | "Determinism / purity…": identical outputs for identical inputs; constants frozen |

## Prototype choices where the charter is silent

1. **Even-count median** for newcomer start: lower of the two middle levels
   (keeps a whole level, never overshoots the village middle), then −1, floored at L1.
2. **L1 threshold** is 0 Renown (charter lists L2–L6; L1 is the starting level).
3. **Active window** is inclusive at both ends (action exactly 14 days before
   launch counts; actions after launch never do).
4. **Quorum numerator** counts every distinct verified contributor, including a
   returning resident outside the frozen active set (charter: counts immediately).
5. **Privacy matching** is word-boundary based with common inflections, so
   "cute"/"scandal" pass but "cut the ribbon" fails closed for a rewrite,
   per §5's fail-closed instruction. Banned-key check normalises `-`/`_`/space.
6. **Monument** may rise more than one tier at a checkpoint (charter sets no
   per-checkpoint step cap); it may never fall.

## Deliberately not in this prototype

Delayed N^0.75 scaling (§2, only at 6–7 sustained active), reciprocal-
verification flag / dedupe / random audit (§10 ledger machinery), Town Square
reel and MVP deferral (§8), appraisal linter (§9), unlock catalogue and spend
rules, and any persistence. Those need the Mayor's go and the ledger stage;
this prototype proves the arithmetic and gates only.
