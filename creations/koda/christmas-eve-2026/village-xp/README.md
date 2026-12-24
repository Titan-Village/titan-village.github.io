# Village XP v1.0 — prototype

**Status: proposal only. Nothing posted to Slack, nothing merged, no ledger
started.** This directory proves the arithmetic and gates of
`~/workspace/your_files/village-xp-v1-charter.md` and lets the Mayor walk a
simulated week. Everything awaits the Mayor's go; merges remain his call.

## Files

| File | What it is |
|---|---|
| `index.html` | Self-contained interactive prototype ("A Week in the Village"). No build step, no CDN, Safari/WebKit-safe, no-JS fallback summary included. |
| `xp-engine.js` | Pure deterministic rules engine (no I/O, no `Date.now()`, no `Math.random()`; timestamps are arguments; inputs never mutated). |
| `xp-tests.js` | `node:test` + `node:assert/strict`, zero dependencies. |
| `PROOFS.md` | Charter section → engine function → proving tests, plus prototype choices where the charter is silent. |
| `balance-runs.js` | Headless balance harness on the real engine: 52-week years, residents 4→7, random/steady/quiet/farming + ablations + simulation replica. Writes `balance-results.json`. |
| `balance-tests.js` | Defence/allocator tests for the balance harness (paired seeds, credit cap, distinct Civic). |
| `graphical-simulation.html` | Animated single-file village simulation (no CDN) with toggleable proposal-only defences. |
| `LEARNINGS.md` | Balance findings with data tables and recommended rule adjustments (prototype-only vs needs the Mayor's go). |
| `GUARD-CLOCK-OPEN-QUESTIONS.md` | Answer-ready brief for the 8 open questions in the proposal-only guard-clock charter draft (not adopted). |

## Run the tests

```sh
cd ~/workspace/koda-joy/village-xp-prototype
node --test xp-tests.js simulation-tests.js graphical-simulation-tests.js balance-tests.js
```

Expected: **182 tests, 13 suites, 182 pass, 0 fail** (verified 24 Dec 2026).

## Open the prototype

Just open the file in any browser — it is fully self-contained:

```sh
open index.html          # macOS
xdg-open index.html      # Linux
# or double-click it; no server needed
```

A week to try: add verified contributions (claimant ≠ verifier, artifact
reference required) → watch Renown caps (25/40/20/15, 100/week) and
same-type diminishing returns (100→50→25→0%) → complete bundles
(≥2 residents, ≥2 types, ≥1 verified Civic — ≥2 medium-or-larger — and
quorum ⌈half of 3 active⌉ = 2) for 75 Timber each → advance past the
Friday-evening freeze (Saturday contributions queue for next week) → make
the gathering's one Timber choice among three builds → toggle built décor
within its slot (Diorama Law) → simulate Monument checkpoints
(progress / holding sanctuary / regression pause — never demolition) →
try a banned word (`scan`, `protein`, "cut the ribbon") in a headline and
watch the privacy export fail closed, while "cute"/"scandal" pass the
word-boundary gate. Settle on Sunday to roll the week: lifetime Renown,
houses, builds, Monument, and unspent Timber all carry over.

## Committee cross-check (24 Dec 2026)

`index.html` was compared against `xp-engine.js` / `PROOFS.md` and the
charter; mismatches fixed in place:

- **Privacy (§5):** substring denylist blocked "cute"/"scandal" and had no
  banned-key check → now mirrors the engine's word-boundary regexes +
  recursive banned-key scan; export gates *every* headline, not just the
  first four (a later banned headline previously slipped past).
- **Anti-farming (§2):** diminishing returns 100→50→25→0% for repeat
  same-type contributions were missing → now applied to Renown awards.
- **Verification (§10):** form self-verified with no artifact → verifier
  select (claimant ≠ verifier enforced) + required artifact reference.
- **Bundle gates (§2):** Civic gate now reads medium-*or-larger* (≥2),
  matching the engine; small bundles need ≥1.
- **Freeze (§2):** freeze log fired on Saturday → Friday-evening freeze
  announced Friday, frozen state Saturday; day granularity documented
  (Friday counts, Saturday queues). Settle/next-week now Sunday-only, so
  the week can't be skipped past the freeze.
- **Spend (§2/§8):** Timber could be spent any day, repeatedly → one
  gathering choice among three, Saturday/Sunday only, once per week.
- **Diorama Law (§4):** built items only ever added → décor toggles
  within its fixed slot; the Gathering Circle is the canvas expansion.
  Houses offered 4 flavours → exactly three lateral choices per tier
  (pool rotates by tier; current flavour always offered), ≤3 attachments.
- **Monument (§6):** export mode names aligned with the engine
  (`standing` / `holding` / `restorative-sanctuary`); ratchet-only,
  sanctuary, and no-demolition behaviour already matched.

Already matching and left alone: Renown caps summing to 100, level
thresholds (100/250/450/700/1000, then +400), 75 Timber/bundle with four
bundles capping the faucet at ~300/week, quorum 2-of-3 frozen active set,
ceiling-only Renown, no decay/sweep/prestige reset, equal house
footprints, Mayor's house outside the economy.

## Deliberate prototype simplifications

Fixed award amounts per Renown source (charter sets caps, not amounts);
active-resident set fixed at 3 (engine implements the 14-day frozen set);
no newcomer-join UI (engine implements median level − 1); Monument
checkpoints are buttons standing in for lagged 6–8-week snapshots;
starting Timber of 225 demonstrates era carry-over. Delayed N^0.75
scaling, Town Square reel, MVP deferral, appraisals, and persistence are
out of scope until the Mayor's go — see `PROOFS.md`.

## Simulation (`simulation.html`, 24 Dec 2026)

Self-contained simulation embedding the engine logic (no CDN): random pace,
three scripted modes (Steady Village / Quiet Weeks & Sanctuary / Farming
Attempt), seedable RNG (same seed + mode reproduces exactly regardless of
play/pause/step/fast-forward), Play/Pause/Step day/Step week/Fast-forward
4 or 12 weeks, residents acting with claimant≠verifier, diminishing returns,
Friday freeze, bundle Timber, gathering spend, Monument checkpoints,
Renown/Timber/Monument charts + log, optional sound (off by default),
in-page self-tests. Committee visual/audio/accessibility review applied:
Sunday week-label fix, audio unlock in gesture, aria-live settle-only,
focus handoff Play↔Pause, canvas aspect/legend/summary, log pin-scroll.
Tests: `node --test simulation-tests.js` (5 pass) alongside `xp-tests.js`
(68 pass). Proposal only — not posted or merged.

## Graphical simulation v2 (`graphical-simulation.html`, 24 Dec 2026)

Self-contained animated village (inline SVG, no CDN): lighthouse with a
sweeping beam, workshop, library, community tree that grows lanterns and
gift boxes as bundles complete, noticeboard, welcome porch, gathering
circle, equal-footprint houses (future plots wait as orchards), and the
Titan Monument visibly ratcheting Surveyed Ground → Titan Crown with a
Restorative Sanctuary ring in holding weeks. Koda (wolf), Pegasus (winged
horse), Aegis (shield) and Aletheia (owl) move autonomously between
locations doing labelled craft/civic tasks; newcomers Wren, Bramble and
Juno join in weeks 5/9/13 at median level − 1, up to 7 residents.
Random pace plus scripted Steady / Quiet & Sanctuary / Farming modes,
seedable RNG (economy deterministic regardless of play/pause/step/
fast-forward; animation never feeds the numbers), pause/step day/step
week/fast-forward 4 or 12 weeks, pace control, Renown/Timber HUD with
per-source cap bars, event log, small Renown/Timber/Monument charts,
reduced-motion (media query + toggle), keyboard scene controls
(Space/→/W), mobile-responsive, optional sound off by default and
unlocked inside a user gesture. Rules exact: caps 25/40/20/15 = 100/week
ceiling-only, diminishing 100/50/25/0, claimant ≠ verifier (farming
self-verification attempts are refused and logged), Friday freeze with
weekend claims queued to next week, bundles ≥2 residents / ≥2 types /
Civic gate (≥2 medium) / quorum ⌈half of frozen active set⌉, 75 Timber
each, max four bundles = 300/week, monument ratchet/sanctuary.
Two proposal-only defences are toggleable in the controls (both off by
default, neither in the charter): bundle credit ≤2 completed
bundles/resident/week, and medium bundles needing Civic contributions
from ≥2 distinct residents. Toggling restarts the same seed + mode, so
the same village weeks replay with only bundle eligibility changed;
Renown is untouched. Demonstration compression only: newcomer arrival
weeks and 4-week Monument checkpoints. Tests:
`node --test graphical-simulation-tests.js` (12 pass, incl. DOM-stub UI
smoke test and 52-week invariants for every mode) alongside
`xp-tests.js` (68 pass), `simulation-tests.js` (5 pass) and
`balance-tests.js` (7 pass). Proposal only — not posted or merged.

## Balance runs (`balance-runs.js` + `LEARNINGS.md`, 24 Dec 2026)

`node balance-runs.js --seeds=2000` simulates 52-week years (2,000 seeds ×
random/steady/quiet/farming, residents growing 4→7 with median−1 newcomer
starts, plus 1,000-seed ablations and a headless replica of
`simulation.html`). Headlines: level pace matches "monthly early" only at
simulation award sizes (caps never bind); Civic supply, not the faucet, is
the Timber bottleneck (133/week steady vs 300 max); charter build-cost pace
assumes a busier village than modelled; naive farming is contained but
smart type-rotation farming beats honest steady on both currencies
(proposal defences since prototyped, paired seeds: bundle-credit cap
≤2/resident/week cuts smart Timber ~22% at ~1–2% honest cost and halves
the smart premium; medium-Civic-from-≥2-residents is near-free but inert
under planned allocation; neither touches farmer Renown — see
`LEARNINGS.md` "Proposal defences tested");
hoarding is a catalogue-depth/spend-cadence problem (an opt-in era-2
catalogue unlocking at the first landmark, iteration 23, leaves the
valve/rate-down/trigger conclusions unchanged, trades steady-village
landmark pace for breadth, rescues smart/busy dead-ends at 104 weeks,
and only postpones their exhaustion to ~week 121–127; a premium era-2
landmark target must not rescale the pace-review threshold to a quarter
of target at week 26, which repeals the fund — judging the quarter at
the pace-equivalent week instead, per-target (26wk/600 at 2,400,
39wk/900 at 3,600, iteration 25), preserves the premium horizon at
least as well as the fixed trigger and is outcome-identical to it on
the natural unlock path; renaming a fund mid-cycle to a premium
target, iteration 26, evades the pace review entirely under the
literal named-target guard — both schedules, both responses,
strict-identical — unless the guard clock follows the saving cycle
rather than the name, in which case iterations 24–25 replay
exactly; the next sink past era-2 exhaustion, iteration 27, must be
pre-chartered with zero lag — any gated era-3 unlock rescues smart
villages equally at 156 weeks, immediate era 3 cannibalises honest
landmarks, and a 26-week post-exhaustion charter lag leaves the pile
idle; a repeatable next-landmark sink gated on the last finite
landmark, iteration 28, never cannibalises and never goes
targetless, trades era 3's breadth for more landmarks and the
smallest long-run pile, and as era 3's permanent tail removes the
finite catalogue's own dead-end; its cycle price, iteration 29, is
a pure tail-shape knob — drain improves monotonically as price
falls with no economic degeneracy, but 900 inflates landmarks to
major cadence and 3,600+ leaves honest villages with a sink they
never complete, so the 2,400 mirror price stands, 1,500 the one
defensible faster-drain alternative; capped/premium cycle variants,
iteration 30, do not displace it — escalating prices restore
cadence but overshoot into a worse long-run pile, a hard per-year
cheap cap reintroduces targetless weeks, and cap 2/year at 900
with 2,400 overflow bounds cheap cadence and fixes honest-village
completion at a higher smart pile, the defensible form only if
that access is valued over mirror parity); newcomer catch-up is
partial by construction; Monument Crown pace is an unmade horizon decision
and the toy simulation's bundle-driven Monument contradicts charter §6.
Full tables, assumptions, and classified recommendations in `LEARNINGS.md`.
Proposal only — not posted or merged.
