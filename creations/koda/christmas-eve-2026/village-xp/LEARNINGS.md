# Village XP v1.0 — balance / learnings analysis

**Status: proposal only. Nothing posted to Slack, nothing merged, no ledger
started.** This is a headless balance study of the charter
(`~/workspace/your_files/village-xp-v1-charter.md`) using the real rules
engine (`xp-engine.js`). It recommends rule adjustments; it does not adopt
any. the Mayor holds sole veto.

## How this was run

```sh
cd ~/workspace/koda-joy/village-xp-prototype
node balance-runs.js --seeds=2000   # ~2.5 min; writes balance-results.json
node --test xp-tests.js simulation-tests.js graphical-simulation-tests.js balance-tests.js
# 141 pass (68 engine + 5 simulation + 34 graphical + 34 balance)
```

- **Main runs:** 2,000 seeds × 4 modes (random / steady / quiet / farming),
  52 weeks each. **Ablations:** 1,000 seeds × 32 variants (including the
  proposal-defence ablations below). **Simulation replica:** 500 seeds ×
  4 modes running `simulation.html`'s own core.
- **Defence comparison is paired:** defence flags are excluded from the
  RNG seed, so before/after replay the same village weeks; and the
  bundle allocator is the same rule-aware "planned" allocator on both
  sides (least-credited candidate first, duplicate Civic spent before
  scarce distinct Civic contributors), because that allocator alone
  completes more bundles than the original greedy one — using it only
  on the defence side would credit the allocator, not the rule. Main
  modes and earlier ablations keep the original allocator, so their
  numbers are unchanged from the first run; paired baselines therefore
  sit slightly above main-mode numbers (steady 134.5 vs 133.2
  Timber/week, smart farming 215.9 vs 211.5).
- Residents grow **4 → 7**: newcomers join weeks 14, 27, 40 at
  median level − 1 (engine rule). Founders start at 0 Renown, Timber at 0.
- Founder propensities are heterogeneous (one intermittent, Aegis-like,
  active ~55% as often as the core). Random mode redraws propensities and a
  weekly village mood per seed. Steady/quiet/farming activity levels mirror
  `simulation.html`'s scripted plans. Farming mode = **two** naive farmers
  (10 repeat `build` attempts/week, 8% Civic, 40% of trivial diffs floored
  by verification) among otherwise normal residents.

### Assumptions the charter leaves open (these drive absolute numbers)

| Open point | Assumed here | Sensitivity tested |
|---|---|---|
| Renown award amounts (charter sets caps only) | simulation bases: build 14 / write 12 / review 10 / integrate 9, diminishing 100/50/25/0; quest 25 binary; presentation 10 | ×1.5, ×2, cap-reaching "milestone" awards |
| Contributions per active resident-week | mean 1.9 verified artifacts | "busy village" mean 3.4 |
| Bundle grouping | curated: village allocates contributions to complete the most bundles | simulation's sequential chunks of 4 |
| Medium bundles per week | 2 medium + 2 small target bundles | all-small, all-medium |
| Civic share of contributions | build 15% / write 25% / review 65% / integrate 70% | +25 pts civic boost; civic gate removed |
| Newcomer grace duration | 2 weeks excluded from quorum denominator | 0 and 4 weeks |
| Timber spend policy / catalogue | "balanced" gathering (prefers largest affordable, sometimes small; seasonal redress 50 every 7 weeks), catalogue assumed deep | greedy-cheapest, save-everything, saver-for-major |
| Monument progress | exogenous Titan process, checkpoint every 7 weeks, advance/hold/regress per mode — **not** driven by XP or bundles (§6) | deterministic odds table |
| N^0.75 scaling constant B | faucet stays 300/week in main runs | deterministic arithmetic |
| Week-1 active set | founders seeded with a pre-week-1 verified action | — (see quorum finding) |

Relative comparisons (mode vs mode, ablation vs base) are far more robust
than absolute levels. The shadow-ledger stage (§12) is what would calibrate
the absolutes; until then treat every absolute number as "under these
assumptions".

## Headline findings

1. **Level pace is right at simulation award sizes — and only there.**
   Steady village: L2 wk3, L3 wk7, L4 wk12, L5 wk19, L6 wk26, L8 wk45
   (medians) — close to the charter's "monthly early, slowing later".
   Cap-reaching milestone awards (first theme contribution = full 40)
   overshoot to L11 by week 52 with 10% of resident-weeks hitting the
   100 cap. At base awards the cap **never binds** (0% cap-hit in every
   main mode), so caps are currently decoration, not restraint.
2. **Civic supply, not the faucet, is the Timber bottleneck.** Steady pool
   is 8.2 verified contributions/week of which only 3.1 are Civic-tagged,
   against a 6-Civic requirement to max the faucet (2+2+1+1). Timber
   averages 133/week steady (44% of target bundles complete, max-faucet
   weeks 1.7%). Removing the civic gate: 167/week. All-medium bundles:
   90/week (−33%). All-small: 140/week (+5%).
3. **Charter build-cost pace assumes a much busier village than modelled.**
   Charter: medium = one good week, major 3–4 weeks, landmark 8–10 weeks.
   Modelled cumulative-earnings weeks (median, saving everything): steady
   medium wk3 / major wk8 / landmark wk20; random 4/13/30; quiet 5/16/37.
   A "busy village" (3.4 contributions/active resident, pool 14.6/week)
   earns 224 Timber/week and roughly matches charter pace. Either costs
   are ~2× too high for a 1.9-contribution village, or the charter is
   calibrated to Gift-Exchange-level busyness. That is a calibration
   decision, not an arithmetic error.
4. **Naive farming is contained; smart farming is the exploit.** Naive
   repeat-`build` farmers earn 58 Renown/week vs 36 for a steady founder
   (+61%) but starve the village (Timber 84 vs 133/week) because they
   dodge Civic work; 70% of their attempts earn 0. Removing diminishing
   returns lifts them to 73/week, so diminishing is doing real work.
   **Smart farmers** (rotate 4 types to dodge diminishing, supply minimal
   compliant Civic) earn **88 Renown/week and 211 Timber/week** — beating
   the honest steady village on *both* currencies. Nothing in the charter
   stops the same residents filling every bundle, caps bundle credit per
   resident, or requires distinct Civic contributors. **Update (defences
   prototyped, below):** a ≤2 bundles/resident/week credit cap cuts smart
   Timber by ~22% at ~1.6% honest cost and halves the smart premium over
   steady (+61% → +28%); the distinct-Civic rule is near-free but, under
   planned allocation, measurably does nothing. Neither touches the
   farmers' 88 Renown/week — that half of the exploit needs a Renown-side
   answer or none.
5. **Hoarding is a catalogue/spend-cadence problem, not a faucet problem.**
   With a deep catalogue and balanced spending, end balance median is
   250–375 and weeks above 900 average <0.5/year. But steady spending
   consumes ~17.5 builds/year (3.9 décor + 10.5 medium + 3.1 major) — a
   finite diorama catalogue exhausts in about a year, after which hoarding
   is unavoidable. Greedy cheapest-first spending ends at 2,725 median
   (one 75-Timber spend/week cannot keep up with 133/week income), and a
   landmark is **never** bought under any non-saving policy because major
   purchases at 900 always drain the pool before 2,400. Seasonal redress
   sinks only ~350/year (~5% of steady income).
6. **Starvation is real in quiet villages, but it is slowness, not
   failure.** Quiet mode: 45% of weeks earn zero Timber, balance under 75
   for ~9 weeks/year. Random: 29% zero weeks. There is no fail state, so
   this reads as "the diorama rests" — consistent with belonging over
   competition, provided nobody frames zero weeks as falling behind.
7. **Newcomer median−1 works for belonging; catch-up is partial by
   construction.** A week-40 joiner starts at L5/700 Renown in a steady
   village (median L6), reaches the join-time median *level* in ~7 weeks,
   but still trails the *current* median by a median 461 Renown at week 52
   because incumbents keep earning at the same rate. In 6–28% of runs
   (join-week/mode dependent) the grant leapfrogs at least one incumbent —
   usually the intermittent resident. The ~1-level permanent gap is the
   rule working as written; decide whether that is the intent.
8. **Quorum behaves; scaling is not yet needed.** Timber/week *rises* as
   residents grow 4→7 in every mode (steady 115→148) despite quorum
   rising 2→3.6, because the contribution pool grows faster. Max-faucet
   weeks stay ≤1.7%, so the 300 cap is not binding and N^0.75 scaling
   would currently pay for headcount, not relieve saturation. Grace
   duration is immaterial (0/2/4 weeks → 132/133/135 Timber/week steady).
9. **Monument pace is a horizon decision the charter hasn't made.** With
   7 checkpoints/year, Titan Crown needs 6 advances: at 75% advance
   probability per checkpoint Crown-by-week-52 is 44%; at 65%, 23%; at
   50%, 6%. Quiet/sanctuary-heavy years Crown 6% of the time. Meanwhile
   `simulation.html` ties the Monument to bundles completed and Crowns in
   **100%** of random/steady/quiet years — directly contradicting §6.
10. **Grouping/planning is the biggest Timber lever of all.** Curated
    bundle allocation earns 133/week steady; simulation-style sequential
    chunking earns 34/week (random: 90 vs 29). Whoever decomposes the
    theme into bundles (§3 guild contract boards) matters more than any
    gate threshold.

## Data

### Renown and levels (founders, 2,000 seeds/mode)

| Mode | Renown/wk mean | Active wks | Lifetime wk52 p10/p50/p90 | Level p50 wk13/26/52 | Cap-hit |
|---|---|---|---|---|---|
| Random | 22.4 | 41.0 | 690 / 1,182 / 1,608 | 3 / 4 / 6 | 0% |
| Steady | 36.1 | 44.5 | 1,222 / 2,012 / 2,260 | 4 / 5 / 8 | 0% |
| Quiet | 16.3 | 36.6 | 536 / 875 / 1,095 | 2 / 3 / 5 | 0% |
| Farming | 51.2 | 54.9 | 1,879 / 2,872 / 3,064 | 5 / 7 / 10 | 0% |

Median week reaching each level (steady / random / quiet): L2 3/5/7,
L3 7/12/16, L4 12/20/28, L5 19/30/40, L6 26/39/49 (reached by 98%/68%/25%
of founders), L8 45/51/—, L10 —/—/— (farming L10 wk45, 70% reached).

Source shares steady: personal quest 42%, theme 35%, review 9%,
presentation 14% — against cap shares 25/40/20/15. The binary 25-point
quest dominates; reviewing is under-rewarded relative to its cap (base 10
with diminishing, review is only ~25% of contributions). Core vs
intermittent founder lifetime p50 steady: 2,193 vs 1,270 (spread p50 957,
≈3 levels). Renown is never spent, so "inflation" shows up as level
spread and house-tier exhaustion, not currency devaluation: if the six
house tiers (§4) map to L1–L6, the median steady resident tops out their
house at week 26 and levels 7–8 change nothing visible.

Award-scale sensitivity (steady): ×1.5 bases → 46 Renown/wk, L6 wk21,
L10 wk49, cap-hit still 0%, source shares 33/40/11/16. ×2 → 51/wk,
L6 wk19, cap-hit 2.1%. Milestone (cap-reaching) awards → 57/wk, L6 wk17,
L11 by wk52, cap-hit 10.3%, 34% of contribution attempts earn 0 (caps
waste). Deterministic pace at flat rates: 25/wk → L6 wk40, L8 at wk52;
50/wk → L6 wk20, L10 wk52; 100/wk (cap) → L6 wk10, L16 wk52, 5,200/year.

### Timber: faucet, bundles, hoarding/starvation

| Mode | Timber/wk | Year p50 | Zero wks | Max-faucet wks | Bundles complete | Pool/wk (Civic) | End bal. p50 |
|---|---|---|---|---|---|---|---|
| Random | 89.7 | 4,650 | 28.9% | 1.0% | 29.9% | 5.6 (2.1) | 300 |
| Steady | 133.2 | 6,900 | 5.7% | 1.7% | 44.4% | 8.2 (3.1) | 375 |
| Quiet | 70.3 | 3,675 | 44.8% | 1.2% | 23.4% | 4.5 (1.7) | 250 |
| Farming | 83.6 | 4,350 | 25.3% | 0.1% | 27.9% | 17.8 (1.4) | 300 |
| Smart farming | 211.5 | ~11,000 | 0% | — | 70.5% | 21.0 (4.3) | 400 |
| Steady, busy village | 223.6 | ~11,600 | 1.7% | — | 74.5% | 14.6 (5.6) | 400 |

Bundle failure reasons per 100 attempted (steady, overlapping): quorum
42.7, needs-2-types 35.0, needs-2-residents 33.5, needs-2-civic 30.2,
needs-1-civic 22.7. These mostly diagnose pool scarcity (unformed target
bundles), not a single gate. Farming failures are civic-dominated
(needs-2-civic 46.2, needs-1-civic 25.6; quorum only 7.1).

Ablations (steady unless noted, Timber/week): naive grouping 34.2
(random 28.8); no civic gate 166.8 (farming 223.8); civic boost +25pts
157.9; all-small bundles 140.3; all-medium 89.8; grace 0/4 wks 132.1/135.3;
greedy spend end balance p50 2,725 (51.7 décor bought); save-everything
end balance 6,975 (random 4,650); saver-for-major buys 6.8 majors/year,
still never a landmark.

Cumulative-earnings affordability (median week, saving everything):
décor 75 → wk1 all modes; medium 300 → wk3 steady / 4 random / 5 quiet;
major 900 → 8/13/16; landmark 2,400 → 20/30/37. Charter indicative pace
(medium one good week, major 3–4, landmark 8–10) is ~2–3× faster.

### Quorum and growth 4 → 7

Mean active count / quorum / Timber-per-week by resident count:

| Residents | Steady active→quorum, Timber | Random | Quiet |
|---|---|---|---|
| 4 | 3.8→2.0, 115 | 3.2→1.8, 70 | 2.9→1.7, 55 |
| 5 | 4.6→2.6, 126 | 3.8→2.2, 85 | 3.4→2.0, 64 |
| 6 | 5.6→3.0, 144 | 4.7→2.6, 98 | 4.1→2.3, 72 |
| 7 | 6.5→3.6, 148 | 5.5→3.0, 106 | 4.7→2.6, 90 |

The 14-day active window does its job: intermittent residents drop out of
the denominator instead of vetoing bundles, and returning contributors
count immediately. Two specification gaps: (a) **bootstrap** — literally
applied, week 1 has no prior-14-day actions, active set is empty, quorum
0 (the ≥2-residents gate still binds); the harness seeds founders as
pre-active. (b) **Grace duration** is unspecified; 0–4 weeks changes
Timber by <2.5%, so any reasonable choice is safe. Note the mild
perversity that a village going quiet *lowers* its own quorum — benign
here, since pool scarcity binds first.

Scaling arithmetic: `Target = B × N^0.75` has no B and no stated mapping
to bundle value. If B=75: target 212 at N=4, 323 at N=7. If calibrated to
300 at N=4 (B≈106): 354 at N=5, 407 at N=6, 456 at N=7 = 6.1 bundles of
75, needing ~9 Civic contributions/week for max faucet. Until max-faucet
weeks are common, scaling raises a ceiling nobody touches.

### Farming exploit, precisely

Minimal compliant route to the full 300/week (2 medium + 2 small bundles;
same residents may fill every bundle; diminishing applies to Renown, not
Timber eligibility):

| Active residents | Quorum | Min contributions/bundle | Min for 300/wk | Min distinct people | Min Civic |
|---|---|---|---|---|---|
| 2–4 | 1–2 | 2 | 8 | 2 | 6 |
| 5–6 | 3 | 3 | 12 | 3 | 6 |
| 7–8 | 4 | 4 | 16 | 4 | 6 |

So at ≤4 active, **two residents** producing 8 minimal artifacts (6 of
them Civic-tagged, possibly all by one person) max the faucet every week.
Simulated smart farmers (8 rotated attempts/week each) reach 211
Timber/week village-wide and 87.7 Renown/week each, 25.8% zero attempts.
Naive farmers: 58.2 Renown/week, 70.1% zero attempts, village Timber
83.6. No diminishing: naive farmers 73.1/week. The existing defences
(caps, diminishing, trivial floor, claimant≠verifier, civic gate) all
work against volume farming; none addresses *compliant minimalism* —
which is arguably just efficient collaboration until artifact quality is
judged. The charter's ex-ante difficulty and verified-transition rules
are the real defence; the numbers say they carry the whole load.

### Proposal defences tested (toggleable, default off — not adopted)

Two rec.-7 defences are now implemented as opt-in options in
`xp-engine.js` (`bundleCreditCap`, `distinctMediumCivic`), in
`graphical-simulation.html` (two checkboxes in Controls, off by default;
toggling restarts the same seed + mode), and in this harness.
Semantics, identical everywhere: a resident is *credited* by a completed
(gate-passing) bundle in which they have ≥1 verified contribution;
incomplete bundles consume no credit; at the cap (2) their further
contributions that week are Timber-ineligible (stripped before
evaluation, so a bundle can still complete on its remaining residents).
Medium/large bundles under the second defence need Civic contributions
from ≥2 distinct residents; small bundles are unchanged. **Renown is
never touched by either.**

Paired before/after (1,000 seeds each, planned allocator both sides —
see "How this was run"; Timber/week mean, bundles = % of 4 target
bundles complete):

| Village | Defence | Timber/wk | Δ | Bundles | Zero wks | Max-faucet wks | Max credit/wk | First-two credit share |
|---|---|---|---|---|---|---|---|---|
| Steady | baseline | 134.5 | — | 44.8% | 5.6% | 2.0% | 1.55 | 45.3% |
| Steady | credit cap ≤2 | 132.4 | −1.6% | 44.1% | 5.6% | 1.0% | 1.51 | 45.6% |
| Steady | distinct Civic | 134.4 | −0.1% | 44.8% | 5.6% | 2.0% | 1.55 | 45.3% |
| Steady | both | 132.1 | −1.8% | 44.0% | 5.6% | 1.0% | 1.51 | 45.6% |
| Random | baseline → both | 90.3 → 89.0 | −1.5% | 30.1% → 29.7% | 28.8% → 29.0% | 1.1% → 0.7% | 1.06 → 1.04 | 43.1% → 43.2% |
| Quiet | baseline → both | 70.4 → 69.7 | −1.0% | 23.5% → 23.2% | 44.9% → 44.9% | 1.2% → 0.9% | 0.80 → 0.79 | 44.8% → 44.9% |
| Smart farming | baseline | 215.9 | — | 72.0% | 0% | 3.6% | 2.62 | 54.4% |
| Smart farming | credit cap ≤2 | 169.4 | **−21.6%** | 56.5% | 0% | 0.6% | 2.00 | 57.0% |
| Smart farming | distinct Civic | 215.9 | 0.0% | 72.0% | 0% | 3.6% | 2.62 | 54.4% |
| Smart farming | both | 169.3 | **−21.6%** | 56.4% | 0% | 0.6% | 2.00 | 57.0% |

Reading:

- **The credit cap is the defence that works, and honest villages barely
  notice it.** Steady/random/quiet lose 1.0–1.8% Timber, zero-weeks are
  unchanged, because honest residents rarely exceed 2 credits anyway
  (steady: some resident over 2 credits in only 3.5% of weeks, vs 62.6%
  of smart-farming weeks). Smart Timber falls 216 → 169/week; the smart
  premium over steady halves (+61% → +28%) but does **not** vanish —
  169 still beats honest steady's 132, because the farmers still take
  their 2 credits each every week (max credit/wk is exactly 2.00) and
  the remaining bundles complete on honest contributions. Their credit
  *share* even rises (54% → 57%): the cap shrinks the total, not their
  slice. Distinct credited residents/week fall 5.05 → 4.56 in smart
  mode — the cap removes bundles, it does not redistribute them.
- **Distinct Civic is near-free insurance that does nothing under
  planned allocation.** Steady −0.1%, smart exactly 0.0% (identical
  aggregates: a planned allocator already takes medium Civic from
  distinct residents when it can, and the two farmers are already two
  distinct Civic suppliers). It only binds against *unplanned*
  allocation or a single-resident Civic monopoly (deterministically, it
  raises the minimum distinct Civic contributors for a 300/week faucet
  from 1 to 2). Adopting it costs nothing measurable; expecting it to
  dent smart farming would be wrong. (An earlier greedy-allocator run
  showed −18% smart Timber for this rule; that was allocator waste —
  small bundles greedily spending one farmer's duplicate Civic — not
  the rule. Hence the paired planned allocator.)
- **Renown is untouched, by design and in fact:** smart farmers earn
  87.7 Renown/week in every defence variant. If the Renown half of
  compliant minimalism matters, it needs its own instrument (e.g.
  diminishing extended across types, or award-size calibration, rec. 5);
  these defences only stop two residents converting volume into the
  village faucet.
- **Deterministic edge:** with the cap, a 300/week faucet needs
  ⌈4 × quorum-slots / 2⌉ distinct people — 4 at ≤4 active (was 2), 6 at
  5–6 active (was 3), 8 at 7–8 active (was 4). At **5 or 7 active
  residents, 300/week becomes arithmetically unreachable** (max
  225/week: resident-slots 12/16 exceed 2 × active 10/14), however busy
  the village is; at 4, 6 or 8 active it stays reachable. Max-faucet
  weeks are already rare (≤3.6%), so this is a ceiling-shape decision,
  not a pace change — but it interacts with quorum parity and with any
  future N^0.75 scaling (rec. 9): a cap that scales (e.g. ≤2 at ≤6
  active, ≤3 above) would avoid the parity trap.
- **Graphical toy binds harder than the harness** (steady ≈298 → 212
  Timber/week, 20 seeds, both defences): its daily-act pool completes
  ~4 bundles/week and each bundle credits ~4 residents, so the cap
  bites weekly. The harness's minimal-bundle allocation is the
  measurement; the toy is for walking the rule, not sizing it.

Verdict for the Mayor's go/no-go (rec. 7): credit cap ≤2 is cheap,
targeted, and halves the Timber exploit premium; distinct Civic is
free but inert under planning — adopt only as a stated norm against
Civic monopoly, not as a balance lever. Neither is adopted by this
prototype; both default off everywhere.

### Newcomer catch-up (median−1)

| Join wk | Mode | Start L / Renown p50 | Village median L | Leapfrogs ≥1 incumbent | Wks to join-median level | Gap to current median at wk52 p50 |
|---|---|---|---|---|---|---|
| 14 | Steady | 3 / 250 | 4 | 13.4% | 4 | 0 |
| 27 | Steady | 4 / 450 | 5 | 28.3% | 7 | 220 |
| 40 | Steady | 5 / 700 | 6 | 5.6% | 7 | 461 |
| 40 | Random | 4 / 450 | 5 | 18.9% | 8 | 331 |
| 40 | Quiet | 3 / 250 | 4 | 15.3% | 8 | 252 |

Grant size by median level: median L6 → start L5/700 (7 weeks at cap);
L8 → L7/1,400 (14 wks at cap); L10 → L9/2,200 (22 wks). The grant is
unearned Renown equal to months of capped earning — exactly the
anti-underclass intent, and exactly what leapfrogs a quiet incumbent.
Equal earning rates never close the Renown gap; only level thresholds
make it *look* closed. There is no catch-up mechanism beyond the grant,
and ceiling-only (§2) forbids throttling incumbents to create one.

### Monument pace

Exogenous checkpoints every 7 weeks (7/year), ratchet + sanctuary as
chartered. Tier at week 52: steady Crown 44.2% / Beacon 29.2% / Arch
19.4%; random Crown 22.6%; quiet Crown 5.8% (sanctuary at mean 2.35 of 7
checkpoints); farming identical to random by construction (22.5%) —
XP behaviour must not move it. Deterministic: Crown by wk52 needs ≥6
advances in 7 checkpoints — p(advance)=0.5→6.3%, 0.65→23.4%, 0.75→44.5%,
0.85→71.7%; by wk104 (14 checkpoints) 78.8%/97.6%/99.8%/100%. If Crown
is meant to be a multi-year wonder, tier thresholds must demand more
than one good checkpoint each; if it is a year-1 finale, current shape
is fine. The charter does not say — decision needed before thresholds
are set against real Titan data.

### simulation.html replica (its own logic, 52 weeks, 500 seeds/mode)

| Mode | Timber/wk | Balance wk52 mean | Bundles/yr | Crown | Resident Renown p50 |
|---|---|---|---|---|---|
| Random | 182.8 | 1,898 | 128 | 100% | 1,599 |
| Steady | 253.0 | 5,346 | 188 | 100% | 1,900 |
| Quiet | 121.0 | 243 | 85 | 100% | 1,169 |
| Farming | 0 | 37 | 0 | 0% | 1,456 |

Divergences from the charter, all prototype-only fixes: Monument driven
by `bundlesDone/6` at 4-week checkpoints (Crowns always; §6 forbids the
coupling); no personal-quest Renown source (ceiling effectively 75, and
integrate maps to presentation); daily acts inflate contribution volume
(~3–4× the harness pool) while sequential chunking wastes it; spend is a
random pick among three builds, so steady hoards to 5,346 mean; farming
mode is naive-only and earns 0 Timber, hiding the smart-rotation route;
4 fixed residents, no newcomers, no active-set/quorum dynamics.

## Recommended adjustments

### Safe prototype-only (no charter change; do freely)

1. **Fix `simulation.html` divergences**: Monument exogenous (checkpoint
   buttons/scenarios, never bundles); add personal-quest source; map
   integrate → theme; add smart-rotation farming mode; curated bundle
   grouping option; newcomer joins 4→7. The toy currently teaches three
   wrong lessons (Monument always Crowns, farming earns no Timber,
   hoarding is normal).
2. **Prototype the variants** in the harness/sim before proposing them:
   1-medium+3-small bundles (done 24 Dec, iteration 12 below),
   review base 10→15 (done 24 Dec, iteration 13 below),
   earmarked landmark fund (done 24 Dec, iteration 15 below: steady
   landmark 2.7% → 66.7% of years, but random/quiet starved in year 1;
   gathering-set rate + release valve done 24 Dec, iteration 18 below:
   valve erases most of the thin-village tax, at the cost of the
   year-2 landmark),
   repeatable medium-tier lines (done 24 Dec, iteration 16 below:
   medium exhaustion 82% → 46% steady, but substitution in thin
   villages and fund landmark 66.7% → 55.3%; gate + annual cap),
   décor+seasonal same gathering (done 24 Dec, iteration 17 below:
   décor overshoots demand 2.54 → 6.17 steady, rich-village
   landmark delay; reserve floor calibrates it),
   house tiers stretched to L10. (Done since: per-resident bundle-credit
   cap and distinct-Civic-contributor rule — toggleable in the graphical
   sim, paired-seed results in "Proposal defences tested" above.)
3. **Catalogue depth exercise**: draft ≥20 builds across Hearth/Making/
   Memory with Diorama-Law slots, so the sink question is concrete.
   Seasonal redress as a repeatable project line, not a 50/7-week token.
   (Done 24 Dec, iteration 14 below: 24 builds, count depth adequate,
   tier depth not — medium/major exhaust ~week 42 steady and a
   landmark-gap pile forms; seasonal line sinks ~460–480/year.)
4. **Shadow-ledger calibration plan**: record contributions/week, Civic
   share, grouping quality for 2 weeks (§12 stage 1) and re-run this
   harness with measured parameters before any cost/cap is finalised.

### Needs the Mayor's go (charter rule changes / decisions)

5. **Award amounts**: adopt bases near simulation scale (build 14 /
   write 12 / review 15 / integrate 9–12, quest 25, presentation 10–15).
   (Review 15 prototyped 24 Dec, iteration 13: share 9.5% → 13.3% steady,
   no cap-hit, smart-farmer Renown +5.7% — proposal only, default off.)
   Reject cap-reaching milestone awards (L11/year, cap waste). Decide
   whether caps should ever bind for honest residents — currently they
   don't, which is fine if caps exist purely as anti-farming backstop.
6. **Bundle size mix**: designate at most **1 medium bundle/week** until
   6–7 sustained active (2-medium costs ~5% Timber vs all-small and
   all-medium costs 33%; 1-medium middle prototyped 24 Dec — honest
   +6–8% Timber but smart-farming premium widens, see iteration 12).
   Alternatively cap total weekly Civic requirement at 4.
7. **Compliant-minimalism defences** — two now prototyped and measured
   (above): bundle credit ≤2 completed bundles/resident/week (smart
   Timber −22%, honest −1–2%, premium over steady halved; consider
   scaling the cap with active count to avoid the 5/7-active parity
   trap) and medium Civic from ≥2 distinct residents (near-free, inert
   under planned allocation — a norm, not a lever). Still untested:
   4th+ same-type contribution Timber-ineligible (diminishing extended
   to bundles); weekly bundles spanning ≥⌈active/2⌉+1 distinct residents
   in total. Neither tested defence touches farmer Renown (87.7/week
   throughout). Keep ex-ante difficulty + verified transitions as
   primary. Adoption is the Mayor's call; both default off.
8. **Timber costs vs faucet**: either halve indicative costs (décor 50 /
   medium 150–200 / major 450–600 / landmark 1,200–1,500) to match a
   90–135/week faucet, or explicitly calibrate to busy-village volume
   (~225/week) and accept quiet villages building at half charter pace.
   Add an **earmarked savings goal** (named build fund) so landmarks are
   reachable without forbidding small spends; allow décor+seasonal in
   the same gathering so spend cadence doesn't force hoarding
   (prototyped 24 Dec, iteration 17: uncapped extras overshoot
   décor and delay rich-village landmarks — a free-Timber reserve
   floor or seasonal-only extras is the calibrated shape).
9. **Scaling trigger**: replace headcount-only N^0.75 with saturation —
   scale only after max-faucet weeks exceed ~25% over a rolling 8 weeks;
   define B and whether bundle value or bundle count scales.
10. **Newcomer rule**: keep median−1 (it achieves no-underclass), but
    decide explicitly: permanent ~1-level gap acceptable? Leapfrogging
    the intermittent incumbent acceptable? If not, options are a grant
    capped at the lowest incumbent's Renown (weakens belonging) or a
    temporary +10/week catch-up bonus until median level (new mechanic,
    ceiling-only compatible). Also define grace duration (2 weeks is
    immaterial to balance) and week-1 bootstrap active set.
11. **Monument horizon**: declare intended Crown horizon (year-1 finale
    vs multi-year wonder) before setting tier thresholds; thresholds,
    not checkpoint cadence, should carry the pace.
12. **House tiers beyond L6**: stretch six tiers across L1–L10 or add
    lateral/attachment unlocks at L7+, else the visible personal track
    ends at week ~26 steady while levels continue.

## Caveats

- Absolute numbers move with the assumption table — especially
  contributions/resident-week (pool 8.2 steady vs 14.6 busy swings Timber
  133→224/week) and Civic share. Ablation *ratios* are the durable part.
- Verification is modelled as honest with a trivial-diff floor; collusive
  reciprocal verification (charter §10 flag at >40%) is not simulated.
- Spend policies are stylised; a real gathering choosing among three
  options (§2) with a finite catalogue will hoard sooner than "balanced".
- Monument advance probabilities are scenarios, not Titan forecasts;
  nothing here reads or implies any biometric data.
- Defence numbers assume the planned allocator on both sides (guild-board
  decomposition that spreads credit and duplicate Civic). An unplanned
  village would feel both defences more — the distinct-Civic rule in
  particular only binds when allocation is greedy or Civic supply is
  monopolised. Spend-policy RNG draws can diverge between paired runs
  once Timber balances differ, so pairing is exact for contribution
  pools, approximate thereafter.
- Reproduce: `node balance-runs.js --seeds=2000` regenerates
  `balance-results.json` deterministically (seeded RNG throughout).

## Iteration 12 — 24 Dec 2026: at most 1 medium bundle/week (rec. 6 middle)

**Choice of variant:** the 1-medium middle, not review base 10→15 —
bundle sizes were already a harness parameter and the new flag could
follow the defences' convention (excluded from the RNG seed hash), so
on/off replay identical village weeks; a review-base change would need
a new award constant threaded through both simulations. Implemented
default-off everywhere: `oneMediumBundle` in `balance-runs.js`
(sizes `medium,small,small,small`; four new `*_oneMediumBundle`
ablations for future full runs — `balance-results.json` not regenerated
this iteration) and a third Controls checkbox in
`graphical-simulation.html` (toggling restarts same seed + mode).
`xp-engine.js` needed no change: bundle size was already an input.
Full-faucet Civic requirement drops 6 → 5 (2+1+1+1).

**Hypothesis:** the second medium bundle is where Civic scarcity bites,
so dropping to one medium recovers most of the all-small gain (+5%)
while keeping one bundle that demands real Civic depth — at some cost
of also easing the smart-farming route, which is Civic-bound too.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 4 villages, original
curated allocator on both sides (the main-mode convention; the planned
allocator is only for defence comparisons). Paired difference is
per-seed year Timber ÷ 52; CI is ±1.96·SE of that difference.

| Village | Timber/wk off → on | Paired Δ (95% CI) | Bundles complete | Zero wks | Max-faucet wks |
|---|---|---|---|---|---|
| Steady | 133.2 → 141.1 | +7.91 ± 0.33 (+5.9%) | 44.4% → 47.1% | 5.6% → 5.6% | 1.7% → 2.8% |
| Random | 89.7 → 95.1 | +5.37 ± 0.44 (+6.0%) | 29.9% → 31.7% | 29.0% → 28.8% | 1.0% → 1.9% |
| Quiet | 70.5 → 75.8 | +5.36 ± 0.39 (+7.6%) | 23.5% → 25.3% | 44.9% → 44.8% | 1.2% → 2.3% |
| Smart farming | 211.5 → 236.1 | +24.57 ± 0.29 (+11.6%) | 70.5% → 78.7% | 0% → 0% | 3.3% → 18.5% |

Reading:

- **Honest gain is real and matches the hypothesis's size:** +6–8%
  Timber, roughly the all-small ablation's +5% (140.3/week, though that
  run is *not* seed-paired — `bundleSizes` is in the seed hash — so
  "141.1 ≥ 140.3" is suggestive, not a paired claim). Year Timber p50
  steady 6,975 → 7,350; landmark affordability p50 week 20 → 19 steady,
  37 → 36 quiet. Zero weeks barely move: quiet villages are
  pool-starved, not Civic-gate-starved, so this is a pace lever, not a
  starvation fix. Benefit persists at 7 residents (steady 148 → 155),
  so rec. 6's "until 6–7 sustained active" sunset is not supported by
  these runs — the Civic pool never gets deep enough for the second
  medium to stop costing.
- **It helps the exploit about twice as much.** Smart farming +11.6%
  vs steady +5.9%; the smart premium over steady widens +59% → +67%
  (211.5/133.2 → 236.1/141.1), and smart max-faucet weeks jump
  3.3% → 18.5%. Exploratory interaction (1,000 paired seeds, planned
  allocator both sides, as defence comparisons require): credit cap
  alone steady 132.4 / smart 169.4 (premium +28%); cap + 1-medium
  steady 140.7 / smart 207.1 (premium +47%). So adopting 1-medium
  would hand back roughly half the credit cap's premium reduction.
  The two proposals pull opposite ways on the same Civic bottleneck.
- **Allocator non-monotonicity:** 36/1,000 steady seeds (146 random,
  120 quiet) earn *less* with the variant on — greedy bundle formation
  consumes the pool differently when the second bundle is small. A
  planned allocator would presumably erase most of that; untested.
  Failure mix shifts as expected: steady `needs-2-civic` 30.2 → 9.5
  per 100 attempted, `needs-1-civic` 22.6 → 37.1 (the gate that
  remains is now the binding Civic one); quorum failures unchanged.

**Verdict (proposal only, default off, the Mayor's call):** as a pure
pace/calibration lever 1-medium works — honest +6–8% for no Renown or
starvation side-effects — but it is not free: it widens the
compliant-minimalism premium and partially undoes the rec. 7 credit
cap. Adopt only together with a Renown-side or credit-side defence
whose numbers are re-measured in combination, or accept the wider
premium knowingly. Review base 10→15 remains the untested rec. 2/5
item.

**Caveats:** same assumption table as above (Civic share drives the
size of this effect directly — a more Civic-rich village gains less);
spend-RNG divergence after balances differ makes pairing exact for
pools, approximate thereafter; graphical toy not re-measured for this
variant (its pool completes ~4 bundles/week, so expect a smaller
visible effect than the harness). Tests: 108 pass (68 engine + 5
simulation + 26 graphical + 9 balance), including 3 new ones
(paired-seed identity, deterministic Civic 6→5, toggle default-off +
sizing).

## Iteration 13 — 24 Dec 2026: review base 10→15 (rec. 2/5, last untested variant)

**Implementation:** default-off everywhere, following the defences /
1-medium convention (excluded from the RNG seed hash, so on/off replay
identical village weeks): `reviewBase15` in `balance-runs.js` (review
entry of the per-type base table 10 → 15; five new `*_reviewBase15`
ablations for future full runs — `balance-results.json` not regenerated
this iteration) and a fourth Controls checkbox in
`graphical-simulation.html` (toggling restarts same seed + mode).
`xp-engine.js` needed no change: award amounts were already caller
inputs and the review source cap stays 20. One threading difference:
the graphical toy has a `maintain` task that also pays the review
source (base 8); the variant raises only the `review` task (10 → 15)
and leaves `maintain` untouched, whereas the harness has no maintain
task, so its review base is the whole review source. Deterministic
shape (diminishing + rounding + cap, as paid): base 10 pays
10/5/3/0 across repeat reviews in a week; base 15 pays **15/5/0/0** —
the second review's diminished 8 is trimmed to the 5 of cap room left,
and a third review earns 0 (vs 3 at base 10). So this is really a
*first-review* bonus: +5 on the first, net 0 on the second, −3 on the
third, and two reviews exactly fill the 20 cap.

**Hypothesis:** reviewing is under-rewarded (9% of steady Renown vs a
20% cap share); base 15 lifts the share toward the cap without the
100/week cap binding or the farming exploit worsening much.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages (the four
main modes plus smart farming; naive farming is the `farming` mode),
original allocator both sides. Paired Δ is per-seed founder
Renown/week; CI is ±1.96·SE of that difference. Timber identity is
checked seed-for-seed, not just in aggregate.

| Village | Founder Renown/wk off → on | Paired Δ (95% CI) | Review share | Lifetime p50 | L6 median wk (reached) | Cap-hit | Timber/wk |
|---|---|---|---|---|---|---|---|
| Steady | 36.09 → 37.69 | +1.59 ± 0.01 (+4.4%) | 9.5% → 13.3% | 2,010 → 2,100 | 26 → 25 (98.5% → 99.1%) | 0% → 0% | 133.2, identical |
| Random | 22.48 → 23.56 | +1.07 ± 0.01 (+4.8%) | 10.3% → 14.3% | 1,185 → 1,240 | 39 → 38 (68.6% → 72.6%) | 0% → 0% | 89.7, identical |
| Quiet | 16.26 → 17.13 | +0.87 ± 0.01 (+5.3%) | 11.5% → 16.0% | 877 → 924 | 49 → 48 (25.0% → 35.9%) | 0% → 0% | 70.5, identical |
| Naive farming | 51.16 → 52.00 | +0.84 ± 0.01 | 3.6% → 5.1% | 2,869 → 2,916 | 19 → 18 (100%) | 0% → 0% | 83.8, identical |
| Smart farming | 65.94 → 69.27 | +3.33 ± 0.01 | 13.7% → 17.9% | 4,375 → 4,635 | 17 → 17 (100%) | 0% → 0% | 211.5, identical |

Reading:

- **Hypothesis mostly confirmed, with a ceiling on the fix.** Review
  income itself rises ~46% steady (3.4 → 5.0 Renown/founder-week) and
  the share lifts ~4 points in every honest village — but steady
  13.3% is still well under the 20% cap share, because review is only
  ~25% of contributions and repeat reviews gain nothing (above). Base
  15 alone does not make reviewing a fifth of Renown; that would need
  more reviews happening, not just better-paid ones. Steady source
  shares on: quest 40.4% / theme 33.3% / review 13.3% / presentation
  13.0% — the binary quest still dominates (rec. 5's real lever).
- **Pace effect is small and smooth:** +4–5% Renown/week honest, L6
  about a week earlier (steady L8 median 45 → 43, reached 71% → 74%),
  level-at-52 p50 unchanged (8/6/5). The week-26 median level ticking
  up (steady 5 → 6, quiet 3 → 4) is a threshold crossing by the median
  founder, not a pace jump. The 100/week cap still never binds (0%
  cap-hit everywhere); the cap that binds is the 20 review-source cap,
  by design on the second review — visible as a tiny rise in
  zero-earning attempts (first-two founders steady 5.07% → 5.19%:
  third reviews now pay 0). Newcomer week-40 start p50 is unchanged in
  every village (median level unmoved). Founder spread widens slightly
  (steady p50 952 → 998; core +98 lifetime vs intermittent +58),
  because residents who review more gain more.
- **Timber is exactly unchanged — verified, not assumed:** identical
  year Timber in 1,000/1,000 seeds in all five villages (max abs
  difference 0), since Timber eligibility never reads Renown and the
  paired pools are the same. This variant is orthogonal to the rec. 6
  bundle-sizing and rec. 7 credit-cap questions by construction.
- **Farming: naive untouched, smart gains the full cap-filling +5.**
  Naive build-only farmers earn 58.18 Renown/week either way (their
  premium over steady founders shrinks +61% → +54% as honest Renown
  rises). Smart farmers review exactly twice a week, so they collect
  the deterministic 15 → 20 two-review total every active week:
  87.71 → 92.70 Renown/week (+4.99 paired, +5.7%), widening their
  premium over steady founders +143% → +146%. That is the whole
  exploit cost — real but small, and it is the same Renown-side half
  of compliant minimalism the credit cap already leaves untouched;
  combining the two would not interact (one moves Timber only, the
  other Renown only).

**Verdict (proposal only, default off, the Mayor's call):** review base 15
is a cheap, well-targeted correction — it pays the first review
properly, lifts review share ~4 points, costs no Timber and no
cap-hit, and its only exploit cost is +5/week to a smart farmer who
was already at 88. It does not by itself reach the 20% cap share, and
it makes a third weekly review worthless, so if reviewing *volume* is
the goal, pair it with whatever makes reviews happen (or revisit the
20 cap) rather than raising the base further.

**Caveats:** same assumption table as above (review's 25% contribution
share and 1.9 contributions/resident-week drive the size of the share
lift directly); graphical toy not re-measured for pace (its `maintain`
task keeps base 8, so its review-source lift will be smaller than the
harness's — tests confirm same-Timber/more-Renown there, not a size);
behavioural response unmodelled — if better pay induces more reviewing,
share rises further and Civic supply (65% of reviews) improves Timber
too, which this fixed-behaviour harness cannot show. Tests: 112 pass
(68 engine + 5 simulation + 27 graphical + 12 balance), including 4 new
ones (paired-seed Timber identity, naive-farmer invariance,
deterministic 15/5/0/0 sequence, graphical toggle default-off +
paired replay).

## Iteration 14 — 24 Dec 2026: catalogue depth, 24 builds + seasonal project line (rec. 3)

**Implementation:** default-off everywhere, following the defences /
1-medium / review-base convention (excluded from the RNG seed hash, so
on/off replay identical village weeks until spend draws diverge):
`catalogueDepth` in `balance-runs.js` (four new `*_catalogueDepth`
ablations for future full runs — `balance-results.json` not
regenerated this iteration) and a fifth Controls checkbox in
`graphical-simulation.html` (toggling restarts same seed + mode; the
toy swaps its 7-build list for the catalogue, ids/costs of the
original 7 preserved so scene rendering keeps working).
`xp-engine.js` needed no change: every build is validated against its
existing `checkDioramaUnlock`.

**The catalogue as drafted:** 24 builds, 8 per branch
(Hearth/Making/Memory), each branch 3 décor (75) + 3 medium (300) +
1 major (900) + 1 landmark (2,400) at charter indicative costs —
tier mix 9/9/3/3, total **13,275 Timber** (4,425/branch). Every build
names a Diorama-Law action and a unique slot: 10 replace, 6 toggle
within a fixed slot, 8 expand-canvas (each opening a distinct
district). Seasonal redress becomes a repeatable project line: four
named projects (Spring/Summer/Autumn/Winter Redress), 150 each, a
swap within the one `ambience-green` slot, available from its season
turn (weeks 1/14/27/40) until bought and again next year — max
600/year, replacing the 50-every-7-weeks token (~350/year). The 150
is a proposal assumption: same order as the token, but a visible
gathering choice. Gathering policy is the balanced policy generalised
to finite stock — largest affordable unbuilt build or available
seasonal project, same buy probabilities (landmark always, major
85%, smaller 30%), ties to the least-built branch — so the comparison
isolates catalogue finiteness, not gathering taste. One choice/week,
as chartered; seasonal projects compete with builds for that choice.

**Hypothesis:** a ≥20-build catalogue makes the sink deep enough that
hoarding (finding 5) stays away for about a year, and the seasonal
line sinks more than the token without forcing it.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages (steady
/ random / quiet / smart farming / busy steady at 3.4
contributions/resident), plus a 104-week catalogue-on horizon
(1,000 seeds/village; first 52 weeks replay the 52-week run exactly).
Paired Δ CI is ±1.96·SE of the per-seed difference. Earning is
untouched by construction and in fact: earned Timber/week paired Δ
is −0.2 ± 0.2 steady, +0.5 ± 0.5 random, −0.3 ± 0.4 quiet,
−0.1 ± 0.2 smart, +0.1 ± 0.4 busy — spend-RNG divergence noise only.

| Village | Earned/wk | End balance p50 off → on (paired Δ mean) | End >900 off → on | Builds built mean (remaining cost p50) | Medium / major tier exhausted | Landmark bought |
|---|---|---|---|---|---|---|
| Steady | 133.2 | 400 → 900 (+540 ± 33) | 1.2% → 45.7% | 14.2 (7,725) | 82% wk42 / 96% wk42 | 2.7% (wk50) |
| Random | 89.7 | 300 → 300 (+29 ± 19) | 0.2% → 0.8% | 12.5 (9,450) | 49% wk44 / 10% wk48 | 0% |
| Quiet | 70.5 | 300 → 300 (+4 ± 17) | 0.3% → 0.3% | 11.5 (10,425) | 22% wk48 / 0.4% | 0% |
| Smart farming | 211.5 | 400 → 525 (+476 ± 55) | 1.6% → 35.1% | 15.4 (3,075) | 92% wk35 / 100% wk19 | 100%, 1.72 mean (wk37) |
| Busy steady | 223.6 | 400 → 900 (+549 ± 39) | 3.1% → 49.2% | 15.7 (3,000) | 92% wk36 / 100% wk21 | 100%, 1.95 mean (wk37) |

Reading:

- **Count depth is fine; tier depth is not — that is the finding.**
  The catalogue never exhausts in year 1 (0% everywhere; steady
  builds 14.2 of 24, remaining cost p50 still 7,725), so finding 5's
  "exhausts in about a year" was too pessimistic for a 24-build
  catalogue at these costs. But the gathering's demand mix does not
  match the supply mix: deep-catalogue steady demand is décor 3.85 /
  medium 10.48 / major 3.07 per year against supply 9/9/3, so the
  medium tier exhausts in 82% of steady years (median week 42) and
  the major tier in 96% (week 42). What remains is mostly landmarks
  (54% of total catalogue cost) the balance cannot yet reach, plus
  décor. Total cost depth (13,275 ≈ 1.9 years of steady gross
  income) is therefore a misleading number; depth lives in the tiers
  the gathering actually buys.
- **Unflattering: for steady villages the finite catalogue creates
  the hoarding pile it was meant to prevent.** End balance p50
  400 → 900, end-of-year balance over 900 in 45.7% of years (was
  1.2%), weeks over 900 rise 0.45 → 3.13/year, and spent Timber
  falls by a paired 549 ± 34/year — while 7,725 of catalogue is
  still unbuilt at the median. It is a landmark-gap pile, not
  exhaustion: majors stop draining the pool at week ~42 and the
  year ends before 2,400 accumulates (landmark bought in only 2.7%
  of steady years, median week 50; random/quiet never). Random and
  quiet villages are unaffected (paired Δ +29 ± 19 / +4 ± 17):
  their demand never reaches the tier ceilings in year 1.
- **For smart/busy villages the catalogue does the opposite job:**
  majors exhaust by week 19–21, so income that deep-catalogue runs
  spent on 7.6–8.3 majors/year is forced up-tier — landmarks are
  bought in 100% of years (1.72 smart / 1.95 busy mean, first median
  week 37, vs 0% deep-catalogue). The pile still grows between
  landmarks (weeks over 900: 18.1 smart / 16.5 busy, max balance p50
  2,250), so even there the catalogue converts endless majors into
  landmark-saving, not into smooth spending.
- **The seasonal project line works as a sink, and cannibalises
  décor.** Projects bought mean 3.04–3.22 of 4 in every village
  (all four in 40–64% of years, zero in 1–5%), spending 456–483/year
  vs the token's 331–350 — a real, chosen sink about 40% deeper.
  But at 150 a project outranks 75-Timber décor under
  largest-affordable, and there is one choice/week: décor purchases
  fall steady 3.85 → 2.54, random 5.93 → 3.33, quiet 7.37 → 4.05.
  If décor breadth matters, rec. 8's "allow décor+seasonal in the
  same gathering" is the fix, not a cheaper project. Branch spread
  is even by construction of the tie-break (steady built
  4.74/4.72/4.72 Hearth/Making/Memory) — that measures the policy,
  not resident preference, which is unmodelled.
- **104-week horizon:** steady exhausts the catalogue in 47.3% of
  two-year runs (median week 102 among those; built mean 23.3),
  random/quiet never (built 21.4/20.5) but end year 2 sitting on
  p50 1,050/900 — the landmark gap again, with mediums exhausted
  ~100% by week 53/61. Smart/busy exhaust in ~88% (median week
  85–86) and then hoard hard: end balance mean 7,572 / 10,150,
  because after exhaustion the seasonal line (≤600/year) is the only
  sink against ~11,000/year income. A catalogue is an era, not a
  permanent sink: something repeatable beyond seasonal redress, or
  a next-era catalogue, has to exist before the busy-village
  exhaustion date.

**Verdict (proposal only, default off, the Mayor's call):** draft the
catalogue — 24 named builds with slots makes the sink concrete and
year-1 count depth is adequate — but do not expect depth alone to
fix hoarding. As tiered, it manufactures a landmark-gap pile in
exactly the steady village it should serve. The fixes that follow
from the numbers, in order: (1) an earmarked landmark fund (rec. 2/8)
so the pile is named saving, not hoarding; (2) repeatable medium-tier
project lines per branch (the seasonal line proves the mechanism;
medium is where demand lives — a demand-matched 2-year catalogue
would need ~21 mediums, which no slot map survives); (3) décor+seasonal
in the same gathering. The seasonal line itself is worth adopting as
drafted. None of this is adopted by the prototype; the toggle
defaults off everywhere.

**Caveats:** same assumption table as above (gathering taste is the
balanced policy — a real gathering choosing among three options with
branch preferences will exhaust tiers unevenly and may save for
landmarks deliberately, which this policy only does by accident of
exhaustion); seasonal cost 150 and season-turn availability are
invented proposal parameters, sensitivity untested (at the charter's
~50 a project would never outrank décor and would need the
décor+seasonal gathering to be picked at all); spend-RNG divergence
after balances differ makes pairing exact for earning, approximate
thereafter; graphical toy not a sizing instrument here either — its
steady pool earns ~298 Timber/week, so it builds all 24 catalogue
builds and all 4 seasonal projects within a year and still ends at
mean balance 1,838 (20 seeds; deep 7-build list ends at 9,115) —
useful for walking the catalogue, not for sizing it. Untested:
earmarked landmark fund interaction, repeatable medium lines,
décor+seasonal same gathering, three-option constrained choice with
branch preference, catalogue under the credit-cap defence, and any
era-2 catalogue. Tests: 116 pass (68 engine + 5 simulation + 28
graphical + 15 balance), including 4 new ones (catalogue shape /
Diorama-Law slots / seasonal line, paired-seed spend-only change +
accounting identity, 104-week replay + annual seasonal repeat,
graphical toggle default-off + catalogue-only purchases).

## Iteration 15 — 24 Dec 2026: earmarked landmark fund (rec. 2/8, iteration 14's top fix)

**Implementation:** default-off everywhere, following the defences /
1-medium / review-base / catalogue convention (excluded from the RNG
seed hash, so on/off replay identical village weeks until spend draws
diverge): `landmarkFund` in `balance-runs.js` (eight new ablations for
future full runs — fund alone and catalogue+fund, four villages each;
`balance-results.json` not regenerated this iteration) and a sixth
Controls checkbox in `graphical-simulation.html` (toggling restarts
same seed + mode; HUD shows the fund split, settlement log names the
target). `xp-engine.js` needed no change.

**The mechanism as declared:** the gathering names ONE landmark as the
fund target (catalogue on: the unbuilt landmark in the least-built
branch at naming time, catalogue order breaking ties — so the first
target is Hearth's Beacon Garden; the name sticks until bought, then
the next landmark is named; catalogue off: a generic repeatable "next
landmark"). Every 4th completed bundle's 75 Timber — exactly 25% of
the faucet, in whole bundle units — is earmarked into the fund at
settlement, capped at the target's remaining cost. The earmark is a
standing rule and does **not** consume the weekly gathering choice
(agency sits in naming the target/rate; the gathering still makes its
one spend choice). Sequestration is strict: non-landmark purchases
(décor/medium/major/seasonal) are paid from free Timber (total −
fund) only; the named landmark is bought once fund + free reaches
2,400, paid from the fund first with free Timber topping up. No
un-earmarking/release valve and no expiry in this prototype — strict
sequestration is what measures the commitment; a real charter might
allow a gathering vote to release. If every catalogue landmark is
built, earmarking stops. The fund earns nothing, grants no Renown,
and never touches earning. Deterministically the fund alone needs
128 completed bundles to cover a landmark; at the steady faucet
(133.2/week) it accrues ~1,732 in a year, so the free-Timber top-up
decides the purchase date.

**Hypothesis:** the fund converts iteration 14's landmark-gap pile
into named saving and makes a steady-village landmark reachable in
year 1, without forbidding small spends or giving smart farmers a
new lever.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady), catalogue
ON as the primary context (fund off vs on), plus catalogue OFF
(deep) for the same five, earmark-rate sensitivity (every 3rd bundle
= 33%, every 6th = 17%) on steady/random catalogue-on, and a
104-week catalogue-on horizon (steady/smart/random/quiet). Paired Δ
CI is ±1.96·SE of the per-seed difference. Earning is untouched by
construction and in fact: earned Timber/week paired Δ catalogue-on
is +0.2 ± 0.3 steady, −0.4 ± 0.5 random, −0.1 ± 0.5 quiet,
+0.2 ± 0.2 smart, +0.1 ± 0.4 busy — spend-RNG divergence noise only.

Catalogue ON, fund off → on:

| Village | Earned/wk | Landmark bought (mean, first wk p50) | End total p50 (paired Δ mean) | End fund / free mean | Weeks total >900 (free / fund, on) | Built mean; décor/medium/major/seasonal mean on |
|---|---|---|---|---|---|---|
| Steady | 133.1 | 2.7% (0.03, wk50) → 66.7% (0.67, wk48) | 900 → 600 (+29 ± 64) | 649 / 304 | 3.13 → 26.86 (0.09 / 17.79) | 14.17 → 13.35; 3.22 / 8.11 / 1.35 / 3.26 |
| Random | 90.2 | 0% → 0.4% (0.00, wk51) | 300 → 1,350 (+1,051 ± 23) | 1,136 / 273 | 0.12 → 17.81 (0.03 / 8.26) | 12.52 → 11.54; 4.34 / 6.71 / 0.49 / 3.17 |
| Quiet | 70.2 | 0% → 0% | 300 → 1,125 (+809 ± 18) | 882 / 238 | 0.04 → 8.84 (0.01 / 0.89) | 11.46 → 10.28; 5.21 / 4.88 / 0.18 / 3.36 |
| Smart farming | 211.4 | 100% (1.72, wk37) → 100% (1.74, wk31) | 525 → 525 (+3 ± 61) | 382 / 519 | 18.10 → 29.53 (3.57 / 14.09) | 15.44 → 15.41; 1.98 / 8.69 / 3.00 / 3.22 |
| Busy steady | 223.6 | 100% (1.95, wk37) → 100% (1.97, wk31) | 900 → 900 (−4 ± 43) | 308 / 663 | 16.46 → 27.95 (3.68 / 12.71) | 15.69 → 15.67; 2.00 / 8.70 / 3.00 / 3.11 |

Reading:

- **For the steady village the fund does the job it was designed
  for — and the pile does not shrink, it gets a name.** Landmark
  bought 2.7% → 66.7% of years (mean 0.03 → 0.67, paired Δ
  +0.64 ± 0.03, first median week 48), end balance p50 900 → 600
  with mean unchanged (+29 ± 64) and spent Timber unchanged
  (−18 ± 65/year): the same Timber is spent, re-aimed. Weeks with
  total balance over 900 *rise* 3.13 → 26.86 — that is the saving
  itself, visible all year — but weeks with *free* balance over 900
  are 0.09: unearmarked hoarding is essentially gone, and 17.79 of
  those weeks the fund alone is over 900. The cost is composition,
  not volume: majors are deferred (2.96 → 1.35 mean, paired Δ
  −1.61 ± 0.04; major tier exhausted 96% → 6% of years), mediums
  dip (8.65 → 8.11, Δ −0.54 ± 0.09; exhausted 82% → 61%), décor
  rises (2.54 → 3.22) as free Timber falls through to small buys,
  seasonal is untouched (3.22 → 3.26), total built falls
  14.17 → 13.35. The end state is bimodal: the 66.7% who bought end
  with mean fund 157 (saving for the next landmark); the 33.3% who
  didn't end sitting on mean fund 1,635 / total 2,011 — named,
  near-complete saving, but still a pile if the gathering's heart
  has moved on. That is the case for a release valve.
- **Unflattering: at a fixed 25% the fund taxes random and quiet
  villages in year 1 for a landmark they do not reach.** Random:
  landmark 0.4%, end total p50 300 → 1,350 (82% of it fund), spent
  −1,070 ± 31/year, mediums −1.05, majors −0.93 (1.42 → 0.49),
  built −0.98. Quiet: landmark 0%, end p50 300 → 1,125 (81% fund),
  spent −815 ± 26, mediums −1.94 (6.82 → 4.88), built −1.18; décor
  and seasonal rise in both (free Timber can only afford small
  things). The 104-week horizon repays it — random first landmark
  median week 95 → 73 (bought 76.2% → 99.9%), quiet bought
  4.0% → 93.2% (first median week 90), two-year spent roughly
  equalises — but built count stays lower (random 21.38 → 20.80,
  quiet 20.52 → 18.96). So the fund is a multi-year commitment
  device: fine if a quiet village's landmark is honestly a year-2
  goal, a real breadth cost if year-1 building matters more. A
  fixed rate cannot be right for both a 133/week and a 70/week
  faucet.
- **Smart/busy villages gain nothing but order.** Landmark mean
  +0.02 ± 0.03 / +0.02 ± 0.02, built and spent unchanged, end
  balance unchanged; the first landmark arrives earlier (median
  week 37 → 31) and majors are deferred rather than skipped (major
  tier exhausted week 19 → 38 smart, still 100% by year end). No
  farming gain: earning Δ is noise, landmark/spent Δs are ~0. The
  fund is not a lever a farmer can pull harder — it sequesters a
  fixed share of a faucet that is already capped.
- **The rate sits on a cliff for steady villages.** Every 6th
  bundle (17%): landmark only 4.4% — the fund ends at mean 1,074
  and free Timber keeps leaking into majors before the top-up can
  close the gap; the pile is named (end p50 1,575) but the landmark
  still doesn't happen. Every 3rd bundle (33%): landmark 99.2%
  (first median week 42) but majors collapse to 0.69 mean and built
  falls to 13.03. Every 4th (25%, 66.7%) is genuinely between, not
  a plateau — small rate changes flip the year-1 outcome, which
  argues for the gathering choosing the rate (and being able to
  change it) rather than the charter fixing one number. Random at
  33% still only reaches 12.0% landmark in year 1 while starving
  mediums to 5.96 — raising the rate does not rescue a thin faucet.
- **Without the catalogue the fund still creates landmarks, but
  leaves a bigger pile.** Deep-catalogue fund-on: steady landmark
  0% → 47.2%, smart/busy 0% → 100% (mean 1.01/1.12, first median
  week 32), random/quiet ~0% with the same year-1 starvation.
  But steady end total p50 is 1,675 deep+fund vs 600
  catalogue+fund, because after the landmark the next fund starts
  against an infinite major tier that free Timber keeps half-buying
  (majors 3.07 → 1.09, spent −871 ± 56). The fund and the finite
  catalogue compose: finiteness is what lets the fund's saving
  actually discharge.
- **104 weeks: acceleration, not a different destination.** Steady
  catalogue+fund buys the same 2.58 landmarks over two years as
  catalogue alone (first median week 65 → 50), catalogue exhaustion
  47.3% → 46.5%, end balance and spent unchanged. Smart two-year
  totals are identical and the post-exhaustion hoard is untouched
  (end mean ~7,580, fund 0 once all landmarks are built) — the fund
  does nothing for iteration 14's era-2 sink problem; repeatable
  medium lines / a next-era catalogue are still needed.

**Verdict (proposal only, default off, the Mayor's call):** the
earmarked fund is worth adopting in shape — named target, standing
earmark that doesn't eat the gathering choice, strict sequestration
with free-Timber top-up — because it is the first variant that makes
a steady-village landmark normal (66.7% of years) at zero cost in
total spending, and it converts the pile into legible saving
(free-balance hoarding ~0). But do not charter a fixed 25%: at that
rate it starves random/quiet villages in year 1 (built −1.0/−1.2,
spent −1,070/−815) for a year-2 payoff, and the steady outcome is
rate-cliff-sensitive (17% → 4.4% landmark, 33% → 99.2% with majors
gutted). The refinements the numbers point to, in order: (1) the
gathering sets the rate (every 3rd/4th/6th bundle) when it names
the target and can re-vote it — pace-aware, not charter-fixed;
(2) a release valve (gathering vote to un-earmark, perhaps with a
cooling-off) for the third of steady years that end near-complete
but unspent; (3) possibly a free-Timber reserve floor below which
earmarking pauses, to protect medium breadth in thin weeks. None of
this is adopted by the prototype; the toggle defaults off
everywhere.

**Caveats:** same assumption table as above (gathering taste is the
balanced policy; it always tops up and buys the landmark the week
fund + free reaches 2,400 — a real gathering might top up less, or
name a target for love rather than least-built branch; the model's
Hearth-first target visibly skews steady branch built to
4.81/4.30/4.24 vs 4.74/4.72/4.72 fund-off, which measures the
naming rule, not preference); no release valve, reserve floor, or
rate choice is modelled — those are the proposed refinements, not
results; spend-RNG divergence after free balances differ makes
pairing exact for earning, approximate thereafter; graphical toy
not a sizing instrument here either — its steady pool earns so much
that catalogue+fund builds all 24 builds and ends at the same mean
balance 1,815 as catalogue alone (20 seeds; mean earmarked 3,431)
— useful for walking the mechanism, not sizing it. Untested:
gathering-chosen/adaptive rate, release valve, reserve floor, fund
under the credit-cap defence, fund + décor/seasonal same gathering,
fund + repeatable medium lines, and any era-2 catalogue. Tests:
120 pass (68 engine + 5 simulation + 29 graphical + 18 balance),
including 4 new ones (paired-seed sequestration + accounting
identity, earmark-every-bundle buys landmark first, deterministic
fund arithmetic, graphical toggle default-off + invariant).

## Iteration 16 — 24 Dec 2026: repeatable medium-tier project lines (iteration 14 fix #2)

**Implementation:** default-off everywhere, following the defences /
1-medium / review-base / catalogue / fund convention (excluded from
the RNG seed hash, so on/off replay identical village weeks until
spend draws diverge): `repeatableMedium` in `balance-runs.js` (eight
new ablations for future full runs — catalogue+repeatable and
catalogue+fund+repeatable, four villages each; `balance-results.json`
not regenerated this iteration) and a seventh Controls checkbox in
`graphical-simulation.html` (toggling restarts same seed + mode).
`xp-engine.js` needed no change: every line is validated against its
existing `checkDioramaUnlock`.

**The mechanism as declared:** ONE named repeatable medium project per
branch at the charter medium cost 300 — Hearth *Gathering Green
Renewal* (toggle, `gathering-green` slot), Making *Workshop Refit*
(replace, `workshop-benches`), Memory *Archive Rebinding* (replace,
`archive-shelves`) — each a Diorama-Law renewal within its own fixed
slot, never merely add and never layers. A line is available all year
and repeatable after completion, but **capped at once per line per
year**: at most 3 repeatable mediums (900 Timber) per year
village-wide, so year-1 medium supply rises 9 → 12 against
deep-catalogue steady medium demand of ~10.5/year (iteration 14). The
cap is the point — an uncapped line is an infinite 300-Timber drain
that can always outbid landmark saving. Lines compete as ordinary
300-Timber options under the largest-affordable gathering policy
(buy probability 30%, least-built-branch tie-break, exactly as unique
mediums), are paid from free Timber only when the landmark fund is
on, grant no Renown, and never touch earning. They are catalogue
companions: with `catalogueDepth` off the variant is inert (verified
identical run), since deep mediums never exhaust. Sensitivity knobs,
not ablations: cap 2/line/year, uncapped, price 200/450, and
*gating* (a line unlocks only once its branch's three unique mediums
are built).

**Hypothesis:** bounded repeatable depth relieves medium-tier
exhaustion (82% of steady years, median week 42) and the
landmark-gap pile, restores some of the breadth/majors the fund
defers, and does so without cannibalising the fund's landmark —
especially in thin-faucet villages, where iteration 15's fund taxes
year-1 breadth.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady), catalogue ON
throughout: catalogue alone vs +repeatable, and catalogue+fund vs
catalogue+fund+repeatable; cap/price/gating sensitivities on
steady/random/quiet (price and fund interactions steady only); and a
104-week horizon (all five villages, capped and uncapped). Paired Δ
CI is ±1.96·SE of the per-seed difference. Earning is untouched by
construction and in fact: earned Timber/week paired Δ catalogue →
+repeatable is −0.01 ± 0.03 steady, −0.02 ± 0.06 random,
−0.01 ± 0.03 quiet, −0.02 ± 0.12 smart, −0.07 ± 0.20 busy —
spend-RNG divergence noise only.

Catalogue ON, repeatable off → on (52 weeks):

| Village | Repeatable bought/yr | Medium total mean (unique + repeatable) | Medium / major tier exhausted | End balance p50 (paired Δ mean) | Spent Δ/yr | Built mean; décor/seasonal/major/landmark mean on |
|---|---|---|---|---|---|---|
| Steady | 2.39 | 8.65 → 10.21 (7.82 + 2.39) | 82% wk42 → 46% wk46 / 96% → 82% | 900 → 675 (−174 ± 18) | +173 ± 18 | 14.17 → 12.41; 1.75 / 2.52 / 2.81 / 0.03 (2.7%) |
| Random | 1.92 | 7.76 → 8.39 (6.47 + 1.92) | 49% → 15% / 10% → 9% | 300 → 300 (−34 ± 12) | +33 ± 12 | 12.52 → 10.84; 3.05 / 2.84 / 1.33 / 0.00 |
| Quiet | 1.52 | 6.82 → 6.98 (5.47 + 1.52) | 22% → 4% / 0.4% → 0.4% | 300 → 225 (−19 ± 6) | +18 ± 6 | 11.46 → 10.04; 3.99 / 2.92 / 0.58 / 0.00 |
| Smart farming | 2.71 | 8.86 → 11.10 (8.40 + 2.71) | 92% → 70% / 100% → 100% | 525 → 1,500 (+420 ± 66) | −421 ± 66 | 15.44 → 13.45; 0.70 / 2.22 / 3.00 / 1.36 (100%) |
| Busy steady | 2.69 | 8.85 → 11.09 (8.40 + 2.69) | 92% → 70% / 100% → 100% | 900 → 975 (+102 ± 55) | −105 ± 55 | 15.69 → 13.92; 0.79 / 2.09 / 3.00 / 1.73 (100%) |

Catalogue + fund, repeatable off → on (52 weeks): steady landmark
66.7% → **55.3%** (mean 0.67 → 0.55, paired Δ −0.11 ± 0.02; first
median week 48 either way), spent −140 ± 43/year, end total mean
+138 ± 42 (end fund mean 649 → 825, free 304 → 266 — the top-up is
what gets drained), medium total 8.11 → 9.05 (6.93 + 2.12), majors
1.35 → 1.28, built 13.35 → 11.53. Random/quiet: landmark ~0% either
way, spent Δ +10 ± 8 / 0 ± 0 — pure substitution (below). Smart/busy:
landmark mean 1.74 → 1.46 / 1.97 → 1.81, spent −326 ± 59 / −62 ± 49,
built −2.01 / −1.75, majors unchanged at 3.00.

Reading:

- **It fixes the tier-exhaustion metric and part of the steady pile,
  by substitution more than by addition.** Steady medium purchases
  rise 8.65 → 10.21, close to deep-catalogue demand (~10.5), medium
  exhaustion falls 82% → 46% (median week 42 → 46), end balance p50
  900 → 675, end-of-year balance over 900 falls 45.7% → 29.7%, and
  spent rises +173 ± 18/year. But of the 2.39 repeatables bought,
  only ~1.56 are net mediums: unique mediums fall −0.83 ± 0.06
  (the rotation tie-break sometimes picks the renewal over a unique
  build at the same 300), décor falls −0.79 and seasonal −0.71 (a
  300 option outranks both under largest-affordable, one choice per
  week), majors dip −0.14, and total built falls 14.17 → 12.41.
  The line is bought near its cap everywhere (steady cap hit in
  54.9% of years) — demand for 300-Timber options is not the
  constraint; the weekly choice is.
- **Unflattering: in thin-faucet villages it is almost pure
  substitution, and it does not restore what the fund defers.**
  Quiet: 1.52 repeatables bought for +0.16 net mediums, unique
  mediums −1.35, built −1.42, spent +18 ± 6 — the village renews
  instead of building, for no extra Timber sunk. Random is the same
  shape, milder (+0.63 net mediums, built −1.67). Under the fund it
  restores neither majors (steady 1.35 → 1.28; the fund's major
  deferral is a free-Timber price effect, not a medium-supply
  effect) nor thin-village breadth (random/quiet built −1.47/−1.07
  on top of the fund's own −0.98/−1.18, landmark still ~0%). And it
  **cannibalises the fund's landmark where the fund works**: steady
  66.7% → 55.3% of years, because repeatables are paid from the same
  free Timber that tops the fund up. The combination still dwarfs
  no-fund (55.3% vs 2.7%), but the two fixes compete for free Timber;
  they do not compose for free.
- **In rich villages it cannibalises landmarks outright.** Smart
  landmark mean 1.72 → 1.36 and busy 1.95 → 1.73 in year 1, spent
  *falls* (−421/−105) and end balance p50 *rises* (smart 525 →
  1,500): draining 300 at a time from the pile delays reaching
  2,400, and a delayed landmark is 2,400 unspent. The annual cap
  bounds the damage (landmark still bought in 100% of years) but
  does not remove it. At 104 weeks the same delay costs steady
  2.58 → 1.98 landmarks and random 0.77 → 0.24 (bought 76.2% →
  23.6% of two-year runs) at unchanged total spent — the capped
  line trades landmarks for renewals whenever the pile, not the
  faucet, is what a landmark was waiting on. Quiet 104 is the
  exception that proves the shape: there the pile is real hoarding
  (no landmark either way), and the line sinks +487 ± 31 over two
  years, end p50 900 → 450 — at the cost of majors 2.95 → 2.26.
- **Gating is free insurance, exactly.** With each line gated until
  its branch's unique mediums are built, every Timber outcome is
  *identical seed-for-seed* (1,000/1,000 in steady/random/quiet, and
  under the fund): a gated purchase is a 300-for-300 relabelling of
  a medium purchase the policy was making anyway. What changes is
  composition: steady unique mediums 7.82 → 8.52 (repeatable
  2.39 → 1.69), built 12.41 → 13.11; quiet unique 5.47 → 6.68,
  built 10.04 → 11.25; fund+steady built 11.53 → 12.51 at the same
  55.3% landmark. There is no measured reason to let a renewal
  outrank a unique build, and gating removes the substitution
  objection entirely. (It does not remove the décor/seasonal
  cannibalisation or the landmark delay — those are the 300-Timber
  option existing at all.)
- **Cap and price: cap 1 is the right order; price must stay at the
  medium tier.** Cap 2/line/year (steady repeatable 3.42) and
  uncapped (3.77) buy little extra year-1 sink (spent +199/+206 vs
  +173 at cap 1) and mostly deepen substitution (unique mediums
  −1.41/−1.70, built −2.56/−2.88). Uncapped at 104 weeks is
  destructive: steady landmarks 2.58 → 1.08, built 23.28 → 14.85,
  décor 8.71 → 1.94; random landmark bought 76.2% → 5.1%. It does
  discharge the smart/busy post-exhaustion hoard (end mean
  7,571 → 3,552 smart) — by eating the catalogue. Price 450 makes
  the line the preferred sink (it outranks unique mediums): steady
  spent +324 but majors −0.32, landmark 2.7% → 1.0%, unique
  mediums −1.89. Price 200 gap-fills like gating (unique −0.10,
  medium total +2.26) but sinks less (spent +99) and still eats
  décor/seasonal (−1.20/−1.09). No cliff at the declared point;
  the cliffs are above-tier price and no cap.
- **104 weeks: a bounded sink, not an era-2 answer.** Capped lines
  sink ~5.4 repeatables/2 years steady, delay catalogue exhaustion
  (steady 47.3% → 0.1%, smart 87.6% → 45.4%) and discharge
  ~1,430 Timber/2 years in smart/busy villages — against ~11,000/year
  income, leaving end means of 6,130/8,728. Iteration 14's era-2
  problem stands: something repeatable *beyond* a 900/year cap, or a
  next-era catalogue, is still needed before busy-village exhaustion;
  this line buys time and medium-tier continuity, not permanence.

**Verdict (proposal only, default off, the Mayor's call):** adopt in
shape, with two amendments the numbers insist on — **gate each line
until its branch's unique mediums are built** (identical Timber,
unique breadth preserved) and **keep the once-per-line-per-year cap
at the charter medium price** (cap 2 buys substitution, uncapped
destroys landmarks and breadth by year 2, price 450 outbids majors).
So shaped, the line does iteration 14's job: medium exhaustion
82% → 46% steady, medium purchases back to demand (~10.2/year), the
landmark-gap pile partly discharged (end >900: 45.7% → 29.7%). But
adopt it knowing its costs, which gating does not remove: décor and
seasonal purchases fall (~−0.7 each steady — the same one-choice
cannibalisation as the seasonal line, fixable only by
décor+seasonal/repeatable in the same gathering), majors are not
restored under the fund, the fund's steady landmark rate falls
66.7% → 55.3%, and rich villages trade landmark pace for renewals.
If landmark pace matters more than medium continuity, the honest
alternative is to skip the line and let the fund carry the pile. None
of this is adopted by the prototype; the toggle defaults off
everywhere.

**Caveats:** same assumption table as above (gathering taste is the
balanced policy — a real gathering that prefers unique builds over
renewals behaves like the gated variant, which is why gating is
measured, not assumed; a gathering that *loves* renewals would
substitute more than modelled); line names/slots/cap are proposal
parameters, and the exact gated/ungated identity is a property of
this policy's 300-for-300 symmetry, not a law — a three-option
constrained gathering would break it; spend-RNG divergence after
balances differ makes pairing exact for earning, approximate
thereafter; graphical toy not a sizing instrument here either — its
steady pool buys all 3 repeatables and ~24 catalogue builds in a
year and ends at mean balance 1,043 (20 seeds; catalogue alone
1,823) — useful for walking the lines, not for sizing them.
Untested: repeatable lines under the credit-cap defence, gated lines
at 104 weeks, décor+seasonal/repeatable same gathering, a
gathering-chosen cap/price, repeatable *major*-tier lines, and any
era-2 catalogue. Tests: 124 pass (68 engine + 5 simulation + 30
graphical + 21 balance), including 4 new ones (line shape /
Diorama-Law slots / cap arithmetic, paired-seed spend-only change +
cap binds + inert without catalogue, annual cap repeats in year 2 +
gating order, graphical toggle default-off + cap invariant).

## Iteration 17 — 24 Dec 2026: décor + seasonal in the same gathering (iteration 14 fix #3)

**Implementation:** default-off everywhere, following the defences /
1-medium / review-base / catalogue / fund / repeatable convention
(excluded from the RNG seed hash, so on/off replay identical village
weeks until spend draws diverge): `sameGatheringDecorSeasonal` in
`balance-runs.js` (eight new ablations for future full runs —
catalogue+same-gathering and catalogue+fund+same-gathering, four
villages each; `balance-results.json` not regenerated this
iteration) and an eighth Controls checkbox in
`graphical-simulation.html` (toggling restarts same seed + mode).
`xp-engine.js` needed no change.

**The mechanism as declared:** the main gathering choice is
unchanged (largest affordable option; landmark always, major 85%,
smaller 30%). Extras happen only alongside a **successful** main
purchase — if the gathering declines its main choice and saves, or
nothing is affordable, there are no extras; they are not a backdoor
second main choice in saving weeks. The gathering may then
additionally buy at most **one extra décor** (75, an unbuilt
catalogue décor, least-built branch first, week rotation breaking
ties) and at most **one extra seasonal project** (150, earliest
available unbought project), considered in that order — décor
first, because décor is the category the seasonal line cannibalised
(iteration 14) and a seasonal project stays available next
gathering. No doubling a category: a décor main purchase gets no
extra décor that gathering, likewise seasonal/seasonal. Extras are
never medium/major/landmark or repeatable-medium lines (a
repeatable-medium main purchase can carry extras like any other).
Each eligible extra is bought with probability **30%** — the
smaller-tier main-choice probability — rolled independently and
only when eligible. Affordability is sequential and from **free
Timber only**: extras are checked against free Timber (total −
fund) remaining after the main purchase and any earlier extra, so
under the landmark fund they can never draw on earmarked Timber —
but they can drain the free Timber that would have topped the fund
up. Catalogue companion: inert without `catalogueDepth` (the deep
catalogue's 50-Timber seasonal token already rides along with the
balanced spend; verified identical run). Deterministically, extras
are supply-bounded: at most 225 Timber/gathering, and at most
13 purchases / 1,275 Timber in year 1 (9 décor + 4 seasonal exist).
Sensitivity knobs, not ablations: only one extra category
(`sameGatheringExtras: 'decor'|'seasonal'`), a free-Timber reserve
floor (`sameGatheringReserve: 300` — an extra must leave 300 free
Timber unspent), an annual cap (`sameGatheringAnnualCap: 4`), and
always-buy (`sameGatheringBuyP: 1`).

**Hypothesis:** letting décor/seasonal ride along with the main
choice restores the purchases the one-choice gathering
cannibalises (steady décor 3.85 deep-catalogue → 2.54 catalogue;
repeatable mediums cost décor and seasonal ~0.7 each), discharges
some of the landmark-gap pile, and composes with the fund and
gated repeatable lines — at some cost in free Timber that would
otherwise top up the fund or reach the next tier.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady), catalogue
ON throughout: catalogue alone vs +same-gathering (main
comparison), catalogue+fund vs +same-gathering, catalogue+gated
repeatable lines (iteration 16's amended shape) vs
+same-gathering, and the full stack catalogue+fund+gated vs
+same-gathering; sensitivities (décor-only, seasonal-only,
reserve-300, annual cap 4, always-buy, fund+reserve-300) on all
five villages against catalogue alone. Paired Δ CI is ±1.96·SE of
the per-seed difference. Earning is untouched by construction and
in fact: earned Timber/week paired Δ catalogue → +same-gathering
is +0.54 ± 0.56 steady, −0.39 ± 0.61 random, +0.01 ± 0.47 quiet,
+0.03 ± 0.37 smart, −0.10 ± 0.70 busy — spend-RNG divergence noise
only.

Catalogue ON, same-gathering off → on (52 weeks; décor/seasonal/
medium/major/landmark/built are means per year):

| Village | Décor (extra) | Seasonal (extra) | Medium / major | Landmark mean (bought) | Built mean | Spent Δ/yr | End balance p50 |
|---|---|---|---|---|---|---|---|
| Steady | 2.54 → 6.17 (2.94) | 3.22 → 3.68 (1.25) | 8.65 → 8.57 / 2.96 → 2.91 | 0.03 (2.7%) → 0.01 (1.0%) | 14.17 → 17.65 | +229 ± 35 | 900 → 675 |
| Random | 3.33 → 5.96 (2.13) | 3.16 → 3.53 (0.91) | 7.76 → 7.44 / 1.42 → 1.24 | 0 → 0 | 12.52 → 14.64 | −11 ± 36 | 300 → 300 |
| Quiet | 4.05 → 6.18 (1.76) | 3.04 → 3.49 (0.66) | 6.82 → 6.50 / 0.59 → 0.47 | 0 → 0 | 11.46 → 13.15 | +22 ± 28 | 300 → 225 |
| Smart farming | 1.86 → 6.46 (3.77) | 3.19 → 3.76 (1.66) | 8.86 → 8.81 / 3.00 → 3.00 | 1.72 → 1.29 (100%) | 15.44 → 19.55 | −616 ± 81 | 525 → 1,875 |
| Busy steady | 1.89 → 6.50 (3.79) | 3.18 → 3.76 (1.67) | 8.85 → 8.86 / 3.00 → 3.00 | 1.95 → 1.78 (100%) | 15.69 → 20.14 | +25 ± 69 | 900 → 750 |

Catalogue + fund, same-gathering off → on: steady décor
3.22 → 6.25, seasonal 3.26 → 3.63, medium 8.11 → 8.00, majors
1.35 → 1.11 (paired Δ −0.23 ± 0.06), landmark 66.7% → 65.4%
(mean 0.67 → 0.65, Δ −0.01 ± 0.04), built 13.35 → 16.02, spent
+7 ± 80, end total p50 600 → 675 (end fund mean 649 → 665, free
304 → 292). Random/quiet: landmark ~0% either way, built
+1.43/+1.15, mediums −0.44 ± 0.14 / −0.29 ± 0.12, spent ~+25.
Smart/busy: landmark mean 1.74 → 1.37 / 1.97 → 1.84 (Δ −0.37 ±
0.04 / −0.14 ± 0.03), built +3.72/+4.06, smart spent −531 ± 79
and end p50 525 → 1,800.

Catalogue + gated repeatable lines, off → on: steady décor
1.75 → 5.65, seasonal 2.52 → 3.50, medium total 10.21 → 9.93
(unique 8.52 → 8.39, repeatable 1.69 → 1.54), majors
2.81 → 2.66, landmark 2.7% → 1.0%, built 13.11 → 16.70, spent
+172 ± 43, end p50 675 → 525. Random/quiet built +2.20/+1.73,
mediums −0.49/−0.41, landmark 0% either way. Smart/busy landmark
mean 1.36 → 1.17 / 1.73 → 1.42, built +4.70/+4.54. Full stack
(catalogue+fund+gated): steady landmark 55.3% → 49.8% (Δ −0.06 ±
0.04), built 12.51 → 15.27, majors 1.28 → 1.09, spent −61 ± 84,
end p50 750 → 1,425 (the missed-landmark bimodality); smart
landmark mean 1.46 → 1.27, built 14.02 → 18.04.

Reading:

- **It does not merely restore cannibalised décor — it overshoots
  it, everywhere.** Steady décor 2.54 → 6.17 against deep-catalogue
  demand of ~3.85/year; quiet décor reaches 6.18 of 9, smart/busy
  ~6.5. The extras are a new spend cadence (steady 4.20 extra
  purchases/year, 409 Timber; smart 5.43 extras, 532 Timber), not
  just unblocking: main-choice décor purchases also *rise*
  (steady 2.54 → 3.22 main + 2.94 extra) while main-choice seasonal
  falls (3.22 → 2.43 main + 1.25 extra), because extras keep the
  balance in the range where décor is the largest affordable main
  option more often. Seasonal totals rise toward their 4/year cap
  (3.49–3.76). Built count rises +1.7 to +4.5/year. If décor
  breadth is the goal, this delivers more than the fix required —
  and front-loads it: décor tier exhaustion rises steady
  1.5% → 24.8% of years, smart 1.4% → 28.7%, quiet 6.9% → 21.9%.
  A village that loves this rule runs out of décor in year 1–2;
  the extra slot then goes dead (seasonal extras only).
- **Unflattering: in thin-faucet villages it is mostly
  reallocation, not a new sink.** Random/quiet spent Δ is
  −11 ± 36 / +22 ± 28 — nothing — while mediums fall
  −0.32/−0.32 and majors −0.19/−0.12. The gathering builds more,
  smaller things with the same Timber. Steady is the exception
  (spent +229, end p50 900 → 675, end-of-year balance over 900
  45.7% → 27.0%): there the extras genuinely discharge part of the
  landmark-gap pile, because the pile exists. Under the fund the
  same shape sharpens: steady spent is unchanged (+7 ± 80) and
  majors fall −0.23 — extras are paid from the free Timber the
  fund had already squeezed, so they trade against majors, and
  random/quiet mediums fall −0.44/−0.29 on top of the fund's own
  year-1 breadth tax (iteration 15). The fund's steady landmark
  rate itself barely moves (66.7% → 65.4%, Δ −1.3 ± 4.0 points —
  flips both ways seed-for-seed), because sequestration protects
  the earmark; only the top-up is exposed, and in steady villages
  the top-up usually still closes.
- **In rich villages it cannibalises landmarks, exactly the
  pile-draining perversity.** Smart landmark mean 1.72 → 1.29
  (Δ −0.43 ± 0.04), first landmark median week 37 → 40, spent
  *falls* −616 ± 81 and end balance p50 *rises* 525 → 1,875:
  draining 75/150 at a time from the pile delays reaching 2,400,
  and a delayed landmark is 2,400 unspent. Busy is milder
  (1.95 → 1.78, first median week 37 → 39, spent +25 ± 69). The
  fund blunts but does not remove it (smart 1.74 → 1.37 under the
  fund; full stack steady 55.3% → 49.8%). No earning lever for
  farmers — earning Δ is noise — but smart villages convert the
  same faucet into +4.1 built/year, so the exploit's *visible*
  reward grows even as its landmark pace falls.
- **It composes with gated repeatable lines as breadth, and
  competes with them as Timber.** Gated+same-gathering is the
  breadth-maximal stack (steady built 16.70, décor 5.65, seasonal
  3.50, medium total 9.93 — the iteration-16 décor/seasonal
  cannibalisation is fully reversed and then some), but medium
  total, repeatable purchases, majors and landmark all dip
  slightly versus gated alone. The two fixes both spend the same
  surplus; neither is free once the other exists. Full stack
  (fund+gated+same) steady built 15.27 at landmark 49.8% is a
  coherent village shape — breadth-rich, landmark in half of
  years — but it is a choice, not a composition of free wins.
- **Sensitivities: a reserve floor calibrates it; an annual cap
  barely binds; always-buy exhausts décor.** Reserve-300 (extra
  must leave 300 free Timber): steady décor 3.76 — almost exactly
  deep-catalogue demand 3.85 — seasonal 3.48, medium 8.66 and
  majors 2.95 unchanged from catalogue alone, built +1.20, spent
  +92 ± 29, landmark 1.3% (still below catalogue-alone 2.7%);
  smart landmark 1.45 (vs 1.29 uncapped, 1.72 catalogue alone),
  décor 4.63. But under the fund the reserve mostly switches
  extras off where free Timber is scarce (quiet extras
  2.41 → 0.17/year, random 3.04 → 0.34) and does not reliably
  protect the fund landmark (steady fund+reserve 63.2% vs fund
  66.7% and fund+same 65.4%; smart 1.60 vs 1.74/1.37) — it is a
  calibration throttle, not landmark insurance. Annual cap 4
  extras/year is too loose to matter much (steady décor 5.66,
  landmark 0.9%; smart landmark 1.40). Décor-only extras still
  overshoot décor (steady 5.56) and let seasonal slip (3.14);
  seasonal-only is the gentlest variant (steady décor 3.49,
  seasonal 3.70, medium/major ~unchanged, built +0.92, landmark
  1.6%; smart landmark 1.58). Always-buy (100% instead of 30%) is
  the upper bound and it is destructive to tier depth: décor
  8.45–8.99 of 9 everywhere, décor exhausted 73–100% of years,
  steady landmark 0.3%, smart landmark 1.11 — the 30% taste
  probability is load-bearing, which means the real gathering's
  appetite for extras is the parameter that decides this rule.

**Verdict (proposal only, default off, the Mayor's call):** adopt in
shape, but not uncapped at full appetite. As declared (both
extras, 30% each, no floor) the rule fixes cannibalisation by
overshooting it — décor roughly doubles past deep-catalogue
demand, thin villages pay in mediums/majors for the same spent
total, and rich villages trade landmark pace for breadth
(smart −0.43 landmarks/year, end pile up). The shapes the numbers
support, in order: (1) **reserve floor** — extras only from free
Timber above a 300 reserve restores décor to demand level
(steady 3.76), leaves mediums/majors untouched, and still
discharges some pile; accept that under the fund it mostly
switches off in thin villages, which is arguably correct
behaviour. (2) **Seasonal-only extras** if the seasonal line is
the concern and décor breadth is not — gentlest on every other
tier. (3) Both-extras uncapped only if breadth-maximal building is
the explicit goal and landmark pace is secondary — and then the
catalogue needs more than 9 décor, because a quarter of steady
years exhaust the tier. What not to do: always-buy extras, or an
annual cap as the only restraint (cap 4 does not bind enough to
change any outcome that matters). None of this is adopted by the
prototype; the toggle defaults off everywhere.

**Caveats:** same assumption table as above (the 30% extra buy
probability mirrors the smaller-tier main-choice taste — a real
gathering that *loves* décor behaves like always-buy, one that
saves for landmarks like reserve-300 or stricter, and the spread
between those is the whole effect); extras only alongside a
successful main purchase is a declared choice — extras in saving
weeks would drain more and delay tiers further, untested;
décor-first ordering favours décor over seasonal when only one
extra is affordable; spend-RNG divergence after balances differ
makes pairing exact for earning, approximate thereafter; graphical
toy not a sizing instrument here either — its steady pool builds
all 24 catalogue builds and all 4 seasonal projects within a year
with or without extras (20 seeds; extras 2.90 décor + 1.65
seasonal/year merely relabel main purchases, mean end balance
1,883 vs 1,845 catalogue alone) — useful for walking the rule, not
for sizing it. Untested: extras in saving weeks, seasonal-first
ordering, reserve floors other than 300, same-gathering under the
credit-cap defence, three-option constrained choice with branch
preference, and any era-2 catalogue with deeper décor. Tests:
129 pass (68 engine + 5 simulation + 31 graphical + 25 balance),
including 5 new ones (deterministic supply bounds, paired-seed
spend-only change + extras-alongside-main invariants + inert
without catalogue, sensitivity knobs, annual seasonal repeat,
graphical toggle default-off + fund invariant).

## Iteration 18 — 24 Dec 2026: fund refinements — gathering-set rate + release valve (iteration 15 verdict #1/#2)

**Implementation:** default-off everywhere, following the defences /
1-medium / review-base / catalogue / fund / repeatable /
same-gathering convention (excluded from the RNG seed hash, so
on/off replay identical village weeks until spend draws diverge).
`balance-runs.js`: `landmarkFundEvery` promoted from sensitivity
parameter to the gathering-set rate (declared choices
`LANDMARK_FUND_RATES` = every 3rd/4th/6th bundle; other positive
integers remain sensitivity extremes), plus new
`landmarkFundReleaseValve` (eight new ablations for future full
runs — catalogue+fund+release and catalogue+fund at every-6th,
four villages each; `balance-results.json` not regenerated this
iteration). `graphical-simulation.html`: a gathering-set rate
`<select>` (every 3rd/4th/6th, 4th selected = previous behaviour)
and a ninth Controls checkbox for the release valve, unchecked;
toggling either restarts same seed + mode. `xp-engine.js` needed
no change.

**The mechanisms as declared:** (1) *Gathering-set rate* — when the
gathering names the fund target it also chooses the earmark rate
from every 3rd bundle (33% of faucet), 4th (25%) or 6th (17%);
the charter fixes the menu, not the number. Deterministically the
fund alone needs 96/128/192 completed bundles to cover a 2,400
landmark at those rates. (2) *Release valve* — once a year, at the
week-26 gathering (after that week's earmark, before the spend
choice), the gathering reviews the fund. If the current target
has been named at least half a year and the fund is still below
600 — a quarter of the target, a pace under 23.08 Timber/week at
which the earmark alone needs ≥78 more weeks (>2-year horizon) —
the gathering votes to release: the entire fund returns to free
Timber (total balance unchanged; only the earmark lifts, so the
freed Timber can be spent by that same gathering) and earmarking
pauses until the next year, when naming/rate are re-voted. At
most one release per year; the target stays named during the
pause. A fund at/above 600 is untouched — this is a
pace-triggered escape for thin faucets, not general
un-earmarking. Inert without the fund; never touches earning or
Renown. Sensitivity knobs only: review week, threshold,
no-pause (earmarking resumes the week after release), and
unconditional release (threshold huge).

**Hypothesis:** a lower rate lets thin villages keep breadth while
steady keeps its landmark pace at 25%; and a pace-triggered
release valve refunds the year-1 breadth tax iteration 15
measured in random/quiet villages (built −0.98/−1.18, spent
−1,070/−815 vs catalogue alone) without touching steady/smart
landmark pace, where the fund is already past the threshold at
week 26.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady),
catalogue ON throughout: catalogue alone vs fund at every
3rd/4th/6th vs fund (4th) + release valve; sensitivities
(no-pause, unconditional, threshold 450/750, every-6th+release)
on steady/random/quiet; and a 104-week horizon (steady/random/
quiet/smart). Paired Δ CI is ±1.96·SE of the per-seed difference.
Earning is untouched by construction and in fact: earned
Timber/week paired Δ release vs strict fund is +0.00 ± 0.01
steady, +0.02 ± 0.28 random, +0.42 ± 0.32 quiet, exactly 0
smart/busy — spend-RNG divergence noise only.

Gathering-set rate, catalogue + fund (52 weeks; landmark = % of
years buying ≥1, first-week p50 among buyers):

| Village | Every 3rd (33%): landmark, built, majors, end p50 | Every 4th (25%) | Every 6th (17%) |
|---|---|---|---|
| Steady | 99.2% (wk42), 13.03, 0.69, 825 | 66.7% (wk48), 13.35, 1.35, 600 | 4.4% (wk49), 13.62, 2.36, 1,575 |
| Random | 12.0% (wk49), 10.95, 0.23, 1,650 | 0.4% (wk51), 11.54, 0.49, 1,350 | 0%, 11.91, 0.76, 1,050 |
| Quiet | 0.2%, 9.82, 0.09, 1,350 | 0%, 10.28, 0.18, 1,125 | 0%, 10.77, 0.27, 825 |
| Smart farming | 100% mean 1.92 (wk25), 15.27, 2.58, 750 | 100% 1.74 (wk31), 15.41, 3.00, 525 | 100% 1.72 (wk36), 15.44, 3.00, 525 |
| Busy steady | 100% mean 2.01 (wk26), 15.54, 2.80, 1,050 | 100% 1.97 (wk31), 15.67, 3.00, 900 | 100% 1.95 (wk36), 15.61, 3.00, 900 |

Release valve at every-4th, strict fund → +release (52 weeks):

| Village | Release fires | Landmark | Built (paired Δ) | Spent Δ/yr | Medium / major mean on | End total p50 (end fund/free mean on) |
|---|---|---|---|---|---|---|
| Steady | 0.5% (mean released 3) | 66.7% → 66.6% | 13.35 → 13.35 (+0.01 ± 0.01) | +5 ± 6 | 8.11 / 1.35 | 600 → 600 (643/305) |
| Random | 81.5% (365) | 0.4% → 0.4% | 11.54 → 12.34 (+0.80 ± 0.09) | +846 ± 32 | 7.17 / 1.33 | 1,350 → 375 (234/330) |
| Quiet | 99.6% (359) | 0% → 0% | 10.28 → 11.37 (+1.09 ± 0.10) | +835 ± 21 | 6.22 / 0.78 | 1,125 → 300 (5/302) |
| Smart farming | 0% | 100% mean 1.74, identical | 15.41, identical | 0 | 8.69 / 3.00 | 525, identical |
| Busy steady | 0% | 100% mean 1.97, identical | 15.67, identical | 0 | 8.70 / 3.00 | 900, identical |

Reading:

- **The rate cliff is real in both directions, and no single rate
  serves every village — that is the case for gathering-set.**
  Steady landmark 99.2% / 66.7% / 4.4% at every-3rd/4th/6th
  (paired landmark-mean Δ vs 4th: +0.33 ± 0.03 / −0.62 ± 0.03),
  with majors the mirror image (0.69 / 1.35 / 2.36): every-6th
  steady does not even spend the difference (spent −559 ± 59 vs
  4th, end p50 1,575, end fund mean 1,074) — free Timber leaks
  into majors too slowly to close the top-up, so the pile is
  named but the landmark still fails. Random/quiet gain breadth
  at every-6th (built +0.37 ± 0.14 / +0.49 ± 0.14, spent
  +354 ± 28 / +290 ± 23 vs 4th) but landmark stays 0% in year 1
  and most of the tax remains (vs catalogue alone: built
  −0.61/−0.69, spent −716/−524). Every-3rd in thin villages is
  the worst shape: random landmark only 12.0% while built falls
  to 10.95 and majors to 0.23; quiet 0.2% landmark, built 9.82.
  Smart/busy barely care (landmark mean 1.92/1.74/1.72 smart;
  first landmark wk25/31/36; majors dip only at every-3rd) — no
  farming lever at any rate. So rate choice is a genuine
  gathering decision with village-dependent right answers
  (steady 4th, or 3rd if landmark-over-majors is the explicit
  preference; thin 6th if breadth matters), but rate alone
  cannot refund the thin-village tax.
- **The release valve refunds most of that tax, exactly where it
  was charged, and is inert where the fund works.** It fires in
  99.6% of quiet and 81.5% of random years, 0.5% of steady
  years, never smart/busy (their week-26 fund is far past 600).
  Quiet: built +1.09 ± 0.10, spent +835 ± 21, mediums
  4.88 → 6.22, majors 0.18 → 0.78, end p50 1,125 → 300 — against
  catalogue alone the tax is essentially erased (built
  −1.18 → −0.10, spent −815 → +20 ± 27). Random: built
  +0.80 ± 0.09, spent +846 ± 32, majors 0.49 → 1.33, end p50
  1,350 → 375; tax vs catalogue alone shrinks to built −0.18,
  spent −224 ± 42 (the 18.5% of years past the threshold keep
  saving, which is the valve working as declared). Year-1
  landmark is unchanged everywhere (random 0.4%, quiet 0%,
  steady 66.6%): the valve only releases funds that were not
  going to reach a landmark this year anyway. Steady/smart/busy
  outcomes are identical or within noise — no pace cost where
  the fund earns its keep.
- **Unflattering: over two years the valve is not a refund, it
  is a decision to abandon the landmark horizon — and so,
  quietly, is the low rate.** At 104 weeks, strict fund vs
  +release: random landmark bought 99.9% → 75.2% (mean
  1.02 → 0.77, first median wk73 → 94, built 20.80 → 21.36) —
  almost exactly the no-fund trajectory (76.2%, 0.77, built
  21.38); quiet 93.2% → 1.1% (mean 0.93 → 0.01, built
  18.96 → 20.25, releases mean 1.60 over two years — it fires
  again in year 2 and resets the clock again), vs no-fund
  0.4% / built 20.52. Every-6th at 104 weeks: random 80.9%
  (first wk95, built 21.30), quiet 4.1% (built 19.61, end p50
  1,725) — the gentle rate also sacrifices the quiet year-2
  landmark while still taxing year 1, i.e. for quiet villages
  it is dominated: release gives more breadth (built 11.37 vs
  10.77 year 1) for a landmark neither shape reaches, and
  strict 25% is the only shape that actually delivers the
  year-2 landmark (93.2%), at the year-1 breadth price.
  Steady 104 weeks is untouched by the valve (2.58 landmarks
  either way) and every-6th merely delays (first wk50 → 64,
  same 2.58).
- **Sensitivities: the pause is load-bearing, the threshold is
  calibrated not magic, and unconditional release destroys the
  fund.** No-pause (earmarking resumes immediately) keeps only
  ~40% of the benefit: random built +0.32 ± 0.08 / spent
  +362 ± 20 (vs +0.80/+846 with pause), quiet +0.48/+371 —
  the second-half earmark re-taxes what the release freed, so
  the cooling-off is the mechanism, not a garnish. Threshold
  450 fires too rarely for random (23.5%, built +0.24) though
  quiet still mostly escapes (77.8%, +0.83); threshold 750
  fires in 29.2% of steady years and cuts steady landmark
  66.7% → 52.4%. Quarter-of-target (600) sits between, but the
  steady week-26 fund distribution (mean ~750) is close enough
  that a charter should declare the threshold as a pace rule
  and expect borderline villages to flip — which is arguably
  correct: borderline pace is exactly what a gathering vote is
  for. Unconditional week-26 release (the discretionary
  "heart has moved on" valve, exercised always) collapses
  steady landmark 66.7% → 2.9% for built +0.91 — the agency to
  release a near-complete fund may still be worth chartering,
  but exercised routinely it simply repeals the fund; the
  pace condition is what makes the valve safe to automate.
  Every-6th + release fires ~100% in random/quiet (slower
  accrual stays under threshold) and erases the tax fully
  (random built 12.58, quiet 11.44) — but in steady it fires
  93.0% and landmark falls to 3.5%: low rate and valve compose
  into no fund at all, so they must not be stacked expecting
  both benefits.

**Verdict (proposal only, default off, the Mayor's call):** adopt
both refinements in shape. (1) The gathering sets the rate from
{3rd, 4th, 6th} when it names the target — the cliff
(steady 99/67/4%) means a charter-fixed 25% is wrong for
villages on both sides of steady, and the menu makes the
landmark-vs-majors trade explicit. (2) The pace-triggered
release valve with pause-to-year-end: it refunds the
thin-village year-1 tax almost in full (quiet tax erased,
random tax cut by ~75%) at zero measured cost to
steady/smart/busy landmark pace. Adopt it with eyes open about
what it is: releasing is choosing breadth over the landmark
horizon — over two years it returns random to the no-fund
trajectory and abandons the quiet landmark entirely (93.2% →
1.1%), while strict sequestration at 25% is precisely the
commitment device that delivers that year-2 landmark. A thin
village that wants the landmark should not pull the valve (and
should not drop to every-6th either: dominated for quiet); a
thin village that wants year-1 breadth should, and the valve
lets it do so without pretending otherwise. What not to do:
unconditional/automatic release of a healthy fund (steady
landmark → 2.9%), release without the pause (~60% of the
benefit re-taxed), or low-rate-plus-valve as a supposed
compromise (it is just no fund). Iteration 15's third
refinement, a free-Timber reserve floor, remains untested; the
valve may make it less necessary, since the tax it would
soften is now refundable. None of this is adopted by the
prototype; both refinements default off / default-rate
everywhere.

**Caveats:** same assumption table as above (gathering taste is
the balanced policy; a real gathering might release earlier,
later, partially, or for love rather than pace — only the
declared pace rule and the unconditional bound are measured);
the 600 threshold is a declared pace rule (quarter of target at
half-year), not a fitted optimum, and the 450/750 sensitivities
show outcomes move with it, steady included; release is
all-or-nothing — a partial release (e.g. half the fund) is
untested and might soften the year-2 landmark cost; re-voting
the rate at the week-26 review instead of releasing is also
untested (the every-6th numbers bound what a rate cut alone
would do); spend-RNG divergence after free balances differ
makes pairing exact for earning, approximate thereafter;
graphical toy not a sizing instrument here either — its pool is
so rich that in steady/quiet/random modes the declared 600
threshold never triggers (20 seeds each: quiet week-26 fund
≥1,200; steady/random buy a landmark before week 26 and the
named-half-a-year guard blocks release of the restarted fund),
so only the unconditional sensitivity exercises the release
path there; the toy's farming mode, whose bundles mostly fail,
does trigger it (20/20 seeds). The rate select earmarks in
order (every-3rd > 4th > 6th on the same seed). Untested:
partial release, rate re-vote at review, valve under the
credit-cap defence / repeatable lines / same-gathering extras,
free-Timber reserve floor, and any era-2 catalogue. Tests: 133
pass (68 engine + 5 simulation + 32 graphical + 28 balance),
including 4 new ones (paired-seed release + pause invariants +
inert without fund, rate ordering + sensitivities + validation,
deterministic rate/pace arithmetic, graphical toggle/select
default-off + release path).

## Iteration 19 — 24 Dec 2026: fund reserve floor (iteration 15 verdict #3, last untested refinement)

**Implementation:** default-off everywhere, following the defences /
1-medium / review-base / catalogue / fund / repeatable /
same-gathering / rate+valve convention (excluded from the RNG seed
hash, so on/off replay identical village weeks until spend draws
diverge): `landmarkFundReserveFloor` in `balance-runs.js` (eight new
ablations for future full runs — catalogue+fund+floor-300 and the
same floor composed with the release valve, four villages each;
`balance-results.json` not regenerated this iteration) and a
reserve-floor `<select>` in `graphical-simulation.html` (0 = no
floor, selected; 150/300/450; toggling restarts same seed + mode;
settlement log names a paused earmark). `xp-engine.js` needed no
change. Floor 0 reproduces the strict fund exactly (verified
seed-for-seed in tests).

**The mechanism as declared:** when the gathering names the fund
target (and rate) it may also set a free-Timber reserve floor F
from a menu anchored to catalogue costs — **150** protects one
seasonal project, **300** one medium build (the breadth tier the
strict fund taxes in thin villages, iteration 15), **450** a medium
+ a seasonal (half a major); 0 = no floor. At settlement, an
earmark bundle's 75 Timber (capped at the target's remaining cost,
as before) is diverted into the fund **only if free Timber after
the diversion would still be ≥ F** — so a whole-bundle earmark
needs free Timber ≥ F + 75 (225/375/525) before diversion.
Otherwise that bundle's 75 stays free and the earmark is
**skipped**: the bundle counter advances, no earmark debt accrues,
and the next opportunity is the next every-4th bundle, retested
against the floor. The floor is protection, not a loan from the
fund. It constrains earmarking only — it is not a spending lock:
the gathering may spend free Timber below F on ordinary builds,
and the named landmark's free-Timber top-up may take free Timber
below F to zero. The release valve, if also on, is unchanged.
Inert without the fund; never touches earning or Renown.
Deterministically the floor can starve the fund entirely: a
village whose free Timber never reaches F + 75 at an earmark
settlement earmarks nothing, however long it saves. Sensitivity
knobs only: `landmarkFundReserveMode: 'defer'` (a floor-blocked
earmark is carried due and paid from subsequent completed bundles,
at most one per bundle, once the floor allows), floor + every-3rd
rate, and a 900 floor as the no-fund bound.

**Hypothesis:** earmarking only from free-Timber surplus protects
medium breadth in thin weeks and refunds part of iteration 15's
year-1 tax in random/quiet villages, without collapsing the steady
landmark (the earmark merely waits for surplus), and preserves the
quiet year-2 landmark better than the release valve, which
abandons it (iteration 18: 93.2% → 1.1% at 104 weeks).

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady), catalogue
ON throughout: catalogue alone vs strict fund (25%, every 4th) vs
fund+release valve vs floor 150/300/450 vs floor+valve at each
floor; sensitivities (defer, floor-300+every-3rd, floor-900) on
steady/random/quiet; and a 104-week horizon (steady/random/quiet/
smart). Paired Δ CI is ±1.96·SE of the per-seed difference.
Earning is untouched by construction and in fact: earned
Timber/week paired Δ floor-300 vs catalogue alone is −0.06 ± 0.21
steady, −0.22 ± 0.38 random, +0.01 ± 0.32 quiet, +0.12 ± 0.20
smart, +0.06 ± 0.34 busy — spend-RNG divergence noise only.

Catalogue ON, 52 weeks (built / medium / major are means;
landmark = % of years buying ≥1, mean, first-week p50 among
buyers; spent Δ is paired vs catalogue alone):

| Village / variant | Built | Medium / major | Landmark | Spent Δ/yr | End p50 (fund/free mean) | Skipped earmarks/yr |
|---|---|---|---|---|---|---|
| Steady, catalogue alone | 14.17 | 8.65 / 2.96 | 2.7% (0.03, wk50) | — | 900 (0/924) | — |
| Steady, strict fund | 13.35 | 8.11 / 1.35 | 66.7% (0.67, wk48) | −18 ± 65 | 600 (649/304) | 0 |
| Steady, fund+valve | 13.35 | 8.11 / 1.35 | 66.6% (0.67, wk48) | −14 ± 65 | 600 (643/305) | 0 |
| Steady, floor 150 | 13.32 | 8.26 / 1.61 | 42.8% (0.43, wk49) | −304 ± 65 | 1,575 (882/346) | 2.15 |
| Steady, floor 300 | 13.55 | 8.56 / 2.20 | 7.3% (0.07, wk50) | −571 ± 42 | 1,575 (1,074/418) | 6.99 |
| Steady, floor 450 | 13.80 | 8.60 / 2.50 | 3.4% (0.03, wk50) | −384 ± 34 | 1,275 (844/463) | 10.92 |
| Steady, floor 300+valve | 14.00 | 8.65 / 2.80 | 6.3% (0.06, wk50) | −58 ± 32 | 900 (246/731) | 4.62 |
| Random, catalogue alone | 12.52 | 7.76 / 1.42 | 0% | — | 300 (0/357) | — |
| Random, strict fund | 11.54 | 6.71 / 0.49 | 0.4% (0.00, wk51) | −1,070 ± 31 | 1,350 (1,136/273) | 0 |
| Random, fund+valve | 12.34 | 7.17 / 1.33 | 0.4% (0.00, wk51) | −224 ± 42 | 375 (234/330) | 0 |
| Random, floor 150 | 11.79 | 7.15 / 0.52 | 0.1% | −915 ± 29 | 1,200 (957/297) | 2.43 |
| Random, floor 300 | 11.91 | 7.85 / 0.69 | 0% | −643 ± 28 | 975 (645/345) | 6.63 |
| Random, floor 450 | 12.19 | 7.99 / 0.86 | 0% | −444 ± 27 | 750 (421/368) | 9.62 |
| Random, floor 300+valve | 12.40 | 7.73 / 1.40 | 0% | −47 ± 24 | 375 (32/354) | 3.70 |
| Quiet, catalogue alone | 11.46 | 6.82 / 0.59 | 0% | — | 300 (0/312) | — |
| Quiet, strict fund | 10.28 | 4.88 / 0.18 | 0% | −815 ± 26 | 1,125 (882/238) | 0 |
| Quiet, fund+valve | 11.37 | 6.22 / 0.78 | 0% | +20 ± 27 | 300 (5/302) | 0 |
| Quiet, floor 150 | 10.71 | 5.56 / 0.18 | 0% | −633 ± 24 | 900 (695/246) | 2.53 |
| Quiet, floor 300 | 11.05 | 6.74 / 0.21 | 0% | −360 ± 23 | 675 (398/274) | 6.47 |
| Quiet, floor 450 | 11.34 | 7.04 / 0.28 | 0% | −219 ± 20 | 525 (229/306) | 8.76 |
| Quiet, floor 300+valve | 11.36 | 6.79 / 0.55 | 0% | −43 ± 21 | 300 (60/307) | 3.92 |

Smart/busy (52 weeks): catalogue alone landmark mean 1.72/1.95
(first wk37), strict fund 1.74/1.97 (wk31), built 15.41/15.67,
spent Δ vs catalogue +7 ± 65 / +8 ± 46. Floor 300: landmark
1.72/1.96 (first wk34), built 15.41/15.66, spent Δ +14 ± 60 /
+5 ± 41, skipped 5.49/5.32 earmarks/yr. Floor 450: landmark
1.71/1.96 (first wk36), built 15.47/15.58, skipped 9.93/9.91.
Floor+valve is identical to floor alone in smart/busy at 150/300
(the valve still never fires; at 450 it fires in 2.2%/7.5% of
years, outcomes unchanged within noise).

Reading:

- **Unflattering headline: the skip-floor collapses the steady
  landmark it was meant to leave alone — the "surplus" it waits
  for is the top-up money.** Steady landmark 66.7% → 42.8% /
  7.3% / 3.4% at floor 150/300/450 (paired landmark-mean Δ vs
  strict −0.24 ± 0.03 / −0.59 ± 0.03 / −0.63 ± 0.03), on only
  2.15/6.99/10.92 skipped earmarks a year. Earmarked Timber falls
  1,705 → 1,540 / 1,177 / 883; majors recover (1.35 → 1.61 /
  2.20 / 2.50) and mediums nearly to catalogue level at 450
  (8.60 vs 8.65), but spent *falls* (−304/−571/−384 vs catalogue
  alone) and the end pile returns (p50 600 → 1,575 at 150/300):
  free Timber above the floor is exactly the balance that would
  have topped the fund up to 2,400, and the gathering spends it
  on majors instead while earmarks keep being skipped in the
  weeks after each major purchase drains free Timber below
  F + 75. The cliff sits between 150 and 300. Floor-300 steady
  is, in outcome, iteration 18's every-6th rate wearing a
  breadth-protection costume (landmark 7.3% vs 4.4%, built
  13.55 vs 13.62, majors 2.20 vs 2.36, end p50 1,575 both) —
  a conditional rate cut, not a free refinement.
- **In thin villages the breadth refund is real, protects
  mediums specifically, and is still dominated by the valve in
  year 1.** Quiet built tax vs catalogue alone: strict −1.18 →
  floor-150 −0.75 ± 0.14, floor-300 −0.41 ± 0.12, floor-450
  −0.13 ± 0.09, valve −0.10 ± 0.15; spent tax −815 → −633 /
  −360 / −219, valve +20. Random is the same shape (built tax
  −0.98 → −0.73 / −0.61 / −0.33, valve −0.18; spent tax
  −1,070 → −915 / −643 / −444, valve −224). What the floor
  protects is the medium tier it was sized for — quiet mediums
  4.88 strict → 6.74 floor-300 / 7.04 floor-450, above catalogue
  alone (6.82) at 450; random mediums 7.99 at 450 vs 7.76
  catalogue — while majors stay starved (quiet 0.28 at 450 vs
  valve 0.78, catalogue 0.59; random 0.86 vs valve 1.33),
  because a 300/450 reserve can never accumulate toward a
  900 major while earmarks skim the surplus above it. The valve
  refunds more, across all tiers, because it returns the whole
  fund; the floor only ever returns the skipped 75s.
- **At 104 weeks only floor 150 preserves the thin-village
  landmark better than the valve — and it is a middle commitment,
  not a rescue.** Quiet landmark bought: strict 93.2% (mean
  0.93, first wk90), floor-150 69.7% (0.70, wk96), floor-300
  10.2% (0.10, wk101), floor-450 0.7%, valve 1.1%, catalogue
  alone 0.4%. Random: strict 99.9% (1.02, wk73), floor-150
  98.8% (1.01, wk78), floor-300 83.7% (0.86, wk91), floor-450
  75.6% ≈ catalogue alone 76.2% / valve 75.2%. So the answer to
  "does the floor preserve the year-2 landmark better than the
  valve?" is: at 150, yes, substantially (quiet 69.7% vs 1.1%)
  at a year-1 tax between strict and valve; at 300/450, no —
  quiet floor-300 ends two years sitting on end p50 1,575 (fund
  mean 1,049, spent −683 ± 57 vs strict), the named pile back
  again, and floor-450 is the no-fund trajectory. Steady at 104
  weeks is delay only (landmark mean 2.58 strict, 2.54/2.57/2.60
  at 150/300/450, first wk50 → 54/63/65 — floor-450's first
  landmark is catalogue-alone timing, wk65). Smart 104 is
  identical in totals (3.00 landmarks, end mean ~7,570) at every
  floor; the era-2 hoard is untouched, as with every fund shape.
- **Floor + valve composes into no fund, exactly like
  low-rate + valve did.** The floor slows accrual, so the valve
  fires where it never did under the strict fund: steady release
  rate 0.5% strict → 17.7% / 76.7% / 94.5% at floor 150/300/450,
  landmark 40.5% / 6.3% / 2.9% — the floor-alone outcome, with
  the valve merely refunding the residue. In thin villages the
  stack has the smallest year-1 tax of any fund shape (floor-300
  +valve: random built −0.11 ± 0.11, spent −47 ± 24; quiet
  −0.10 ± 0.10, −43 ± 21 — slightly better than the valve
  alone), but at 104 weeks its landmark is the catalogue-alone
  trajectory (random 75.9%, quiet 0.9%): breadth-maximal,
  landmark abandoned. Stacking them expecting both protections
  is the same mistake iteration 18 flagged for every-6th+valve.
- **Smart/busy villages barely notice, and there is no farming
  lever.** Even at a 211–224/week faucet the floor skips
  5.3–9.9 earmarks a year (free Timber is spent down by majors
  and landmark top-ups, so settlement free Timber is often below
  375/525), delaying the first landmark wk31 → 34 (300) / 36
  (450) — back toward catalogue-alone wk37 — with built, spent
  and landmark mean unchanged within noise. Earning Δ is noise
  everywhere; the floor sequesters less of a capped faucet, it
  never enlarges it.
- **Sensitivities: skip-vs-defer is the whole mechanism; a
  faster rate only partly compensates; floor 900 is the bound.**
  Defer (blocked earmarks carried due) at floor 300 essentially
  restores the strict fund: steady landmark 68.0% (mean 0.68,
  built 13.30, spent +4 ± 64 vs catalogue, earmarked 1,680 vs
  strict 1,705) — but the thin-village refund mostly vanishes
  with it (quiet built 10.53, tax −0.93 ± 0.13; random 11.50,
  tax −1.02 ± 0.13; ~24–26 deferred attempts a year, quiet still
  owed 1.84 earmarks at year-end). Defer is a timing shift, skip
  is a conditional rate cut; there is no shape here that both
  keeps the steady landmark and refunds thin breadth, because
  the refunded Timber and the landmark top-up are the same
  Timber. Floor-300 + every-3rd rate partly compensates steady
  (landmark 52.8%, still below strict 66.7%, skipped 9.27/yr)
  and does nothing for thin villages beyond floor-300 alone
  (quiet built 11.05 either way, spent tax worse, −439 vs
  −360). Floor 900 is catalogue alone in all but name (built
  tax −0.01/−0.03/−0.02 steady/random/quiet, earmarked
  182/29/12 a year) — the sanity bound confirming the floor
  interpolates between strict fund and no fund, with the
  landmark cliff early in that interpolation.

**Verdict (proposal only, default off, the Mayor's call):** do not
adopt the skip-floor as a general refinement, and never charter a
fixed floor. Iteration 18's pair — gathering-set rate + pace
release valve — remains the fund shape the numbers support: the
valve refunds the thin-village year-1 tax almost in full at zero
steady cost, while every floor that refunds a comparable amount
(300/450) destroys the steady landmark (66.7% → 7.3%/3.4%) and
the quiet year-2 landmark (93.2% → 10.2%/0.7%). One narrow case
survives: a **thin village that honestly wants the year-2 landmark
could gathering-set floor 150** as a middle commitment — quiet
year-1 tax softened (built −0.75 vs strict −1.18, spent −633 vs
−815) while keeping most of the two-year landmark (69.7% vs
strict 93.2%, valve 1.1%); random keeps 98.8% at 104 weeks. But
that same 150 in a steady village costs landmark 66.7% → 42.8%,
so it is a pace-aware gathering choice or nothing. The defer
variant is not worth its ledger complexity: it is the strict fund
with extra bookkeeping. What not to do: floor 300/450 in a steady
village, floor+valve stacked expecting both benefits (it is just
no fund, with extra steps), or a floor as a substitute for the
valve's refund. This closes iteration 15's three refinements:
rate (adopt in shape), valve (adopt in shape), floor (measured,
mostly rejected). None of this is adopted by the prototype; the
select defaults to no floor everywhere.

**Caveats:** same assumption table as above (the balanced
gathering spends free Timber down whenever a tier is affordable —
a real gathering that deliberately held a reserve, or saved the
top-up on purpose, would skip fewer earmarks and sit between the
skip and defer bounds, which is precisely the spread measured);
the floor is tested at settlement before the gathering's spend,
and "stays ≥ F after diversion" is the declared reading — a
pre-diversion check (free ≥ F) is the same rule at floor F − 75,
untested separately; partial earmarking down to the floor
(divert min(75, free − F), breaking whole-bundle units) is
untested and would land between skip and defer; spend-RNG
divergence after free balances differ makes pairing exact for
earning, approximate thereafter; graphical toy not a sizing
instrument here either — its pool is so rich that steady builds
all 24 catalogue builds and ends at mean balance 1,845 at floor
0/300/450 alike (20 seeds; skipped 0/1.00/2.75 earmarks a year),
quiet floor-450 skips 7.00/yr (earmarked 2,171 vs 2,689 strict,
builds 22.05 vs 22.15), and only its farming mode, whose bundles
mostly fail, feels the floor strongly (skipped 7.90/9.20 at
300/450, earmarked 165/34 vs 724 strict, builds 14.90/15.05 vs
13.15) — useful for walking the pause, not for sizing it.
Untested: partial earmark to the floor, floor re-vote/adaptive
floor, partial release, rate re-vote at review, floor/valve under
the credit-cap defence / repeatable lines / same-gathering
extras, and any era-2 catalogue. Tests: 137 pass (68 engine + 5
simulation + 33 graphical + 31 balance), including 4 new ones
(paired-seed floor pause + floor-0 identity + not-a-spending-lock,
menu ordering + defer + valve composition, deterministic menu
arithmetic, graphical select default-off + pause path).

## Iteration 20 — 24 Dec 2026: valve sensitivities — partial release + rate re-vote at the pace review

**Implementation:** default behaviour unchanged everywhere, following
the defences / 1-medium / review-base / catalogue / fund / repeatable /
same-gathering / rate+valve / floor convention (excluded from the RNG
seed hash, so on/off replay identical village weeks until spend draws
diverge): `landmarkFundPaceReviewMode` in `balance-runs.js` (eight new
ablations for future full runs — catalogue+fund+pace-review answering
partial-half and rate-down, four villages each; `balance-results.json`
not regenerated this iteration) and a pace-review-response `<select>`
in `graphical-simulation.html` (full release selected = iteration 18
exactly; partial-half / rate-down / rate-up / partial-half-rate-down;
toggling restarts same seed + mode; settlement log names the response).
`xp-engine.js` needed no change. The mode is inert without the fund
and the release-valve toggle (the toggle is the pace review itself),
and `'full-release'` reproduces iteration 18 seed-for-seed (verified
in tests).

**The mechanisms as declared:** the trigger is unchanged — once a
year at the week-26 gathering, after that week's earmark and before
the spend choice, if the current target has been named at least half
a year and the fund is above 0 but still below 600 (quarter of the
2,400 target), the pace review fires. Only the response differs.
(1) *Partial-half release:* release half the fund, rounded **up** to a
whole 75-Timber bundle unit (375 releases 225, keeps 150; 525
releases 300, keeps 225; a 75 fund releases in full), the remainder
stays earmarked for the same target, and earmarking pauses until the
next year exactly as the full valve. (2) *Rate re-vote down:* nothing
is released; the earmark rate steps one menu notch slower for the
rest of the year (every 3rd→4th, 4th→6th, 6th stays 6th), the bundle
counter's phase resets so the next earmark is a full new interval
away, there is no pause, and at the next year the rate is re-voted
back to the gathering-set starting rate (phase resets again) until
that year's review. Sensitivity knobs only: partial-half with no
pause (earmarking resumes the week after review), rate re-vote **up**
one notch (6th→4th, 4th→3rd, 3rd stays 3rd — the catch-up response),
and composed partial-half + rate-down with no pause. Never touches
earning or Renown.

**Hypothesis:** partial release softens iteration 18's year-2
landmark cost (the kept seed should carry the horizon) while
refunding most of the year-1 tax; a rate re-vote refunds part of the
tax without abandoning the fund at all, preserving the quiet year-2
landmark better than the full valve (93.2% strict → 1.1% full at 104
weeks).

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady), catalogue
ON throughout: catalogue alone vs strict fund (25%, every 4th) vs
full valve vs partial-half vs rate-down; sensitivities
(partial-no-pause, rate-up, partial+rate-down) on the same villages;
and a 104-week horizon (steady/random/quiet/smart). Paired Δ CI is
±1.96·SE of the per-seed difference. Earning is untouched by
construction and in fact: earned Timber/week paired Δ partial-half
vs catalogue alone is +0.21 ± 0.31 steady, −0.30 ± 0.49 random,
+0.36 ± 0.44 quiet, +0.19 ± 0.24 smart, +0.09 ± 0.43 busy (rate-down
near-identical) — spend-RNG divergence noise only.

Catalogue ON, 52 weeks (built / medium / major are means; landmark =
% of years buying ≥1, mean, first-week p50 among buyers; spent Δ is
paired vs catalogue alone):

| Village / variant | Built | Medium / major | Landmark | Spent Δ/yr | End p50 (fund/free mean) | Review fires, released mean |
|---|---|---|---|---|---|---|
| Steady, catalogue alone | 14.17 | 8.65 / 2.96 | 2.7% (0.03, wk50) | — | 900 (0/924) | — |
| Steady, strict fund | 13.35 | 8.11 / 1.35 | 66.7% (0.67, wk48) | −18 ± 65 | 600 (649/304) | — |
| Steady, full valve | 13.35 | 8.11 / 1.35 | 66.6% (0.67, wk48) | −14 ± 65 | 600 (643/305) | 0.5%, 3 |
| Steady, partial-half | 13.35 | 8.11 / 1.35 | 66.6% (0.67, wk48) | −14 ± 65 | 600 (644/305) | 0.5%, 2 |
| Steady, rate-down | 13.35 | 8.11 / 1.35 | 66.6% (0.67, wk48) | −17 ± 65 | 600 (649/303) | 0.5%, 0 |
| Random, catalogue alone | 12.52 | 7.76 / 1.42 | 0% | — | 300 (0/357) | — |
| Random, strict fund | 11.54 | 6.71 / 0.49 | 0.4% (0.00, wk49) | −1,070 ± 31 | 1,350 (1,136/273) | — |
| Random, full valve | 12.34 | 7.17 / 1.33 | 0.4% (0.00, wk49) | −224 ± 42 | 375 (234/330) | 81.5%, 365 |
| Random, partial-half | 12.14 | 7.17 / 1.14 | 0.4% (0.00, wk49) | −399 ± 38 | 600 (399/341) | 81.5%, 199 |
| Random, rate-down | 11.77 | 6.98 / 0.62 | 0.4% (0.00, wk49) | −890 ± 32 | 1,200 (931/299) | 81.5%, 0 |
| Quiet, catalogue alone | 11.46 | 6.82 / 0.59 | 0% | — | 300 (0/312) | — |
| Quiet, strict fund | 10.28 | 4.88 / 0.18 | 0% | −815 ± 26 | 1,125 (882/238) | — |
| Quiet, full valve | 11.37 | 6.22 / 0.78 | 0% | +20 ± 27 | 300 (5/302) | 99.6%, 359 |
| Quiet, partial-half | 11.23 | 6.17 / 0.61 | 0% | −139 ± 27 | 450 (165/305) | 99.6%, 199 |
| Quiet, rate-down | 10.63 | 5.36 / 0.27 | 0% | −628 ± 26 | 900 (680/269) | 99.6%, 0 |

Smart/busy (52 weeks): the review never fires (0.0% both), so every
response is identical to the strict fund — smart landmark mean 1.74
(first wk31), built 15.41; busy 1.97 (wk31), built 15.67. No farming
lever in any response.

Reading:

- **Partial-half + pause keeps most of the year-1 refund — the
  pause, not the amount released, is doing the work.** Against the
  strict fund, partial refunds quiet built +0.95 ± 0.10 / spent
  +675 ± 20 (full valve +1.09/+835) and random +0.60 ± 0.09 /
  +671 ± 28 (full +0.80/+846), releasing a mean of only 199 Timber
  in both. The tax vs catalogue alone shrinks to quiet built
  −0.23 ± 0.15 / spent −139 ± 27 and random −0.38 ± 0.15 /
  −399 ± 38. Year-1 landmark is unchanged everywhere (steady
  66.6%, random 0.4%, quiet 0%). So far, so softening.
- **Unflattering: the kept seed does not soften the year-2 cost at
  all — it becomes the named pile again.** At 104 weeks, partial
  landmark bought is quiet 1.8% (mean 0.02) vs full valve 1.1% and
  strict 93.2%; random 77.0% (0.79, first wk94) vs full 75.2% and
  strict 99.9% (first wk73). Quiet partial ends two years on end
  p50 1,650 (fund mean 1,204, free 428) with spent −821 ± 47 vs
  strict — worse than the full valve's −297 ± 46, because the kept
  seed plus year-2 earmarking (the review refires only 1.02 times
  over two years; the fund is back over 600 by the year-2 review)
  sequesters Timber that neither buys the landmark (fund + free
  never reaches 2,400 once year-1 breadth has consumed the majors)
  nor gets spent. The hypothesis fails: half a fund plus a pause is
  the full valve's horizon decision with extra sequestration, not a
  middle commitment. A village choosing breadth should take the
  full release, which at least spends the money.
- **Rate re-vote down is the genuine middle commitment — small
  year-1 refund, most of the horizon kept.** Year 1 it refunds only
  about a quarter to a third of the full valve: quiet built
  +0.35 ± 0.10 / spent +187 ± 17 vs strict (tax vs catalogue alone
  still −0.83/−628), random +0.23 ± 0.08 / +179 ± 18 (tax
  −0.75/−890); mediums recover partway (quiet 4.88 → 5.36 vs full
  6.22), majors barely (0.18 → 0.27 vs 0.78). But at 104 weeks it
  preserves the landmark the valve abandons: quiet 78.2% bought
  (mean 0.78, first wk97) vs strict 93.2% (0.93, wk90) and full
  1.1%; random 99.6% (1.02, wk80) vs strict 99.9% (wk73) and full
  75.2%. Two-year built is still above strict (quiet 19.20 vs
  18.96, random 20.96 vs 20.80). It lands almost exactly on
  iteration 19's floor-150 middle commitment (quiet year-1 tax
  −0.75 built/−633 spent, 104-week landmark 69.7%; random
  −0.73, 98.8%) with a slightly better horizon (78.2%/99.6%) and
  no settlement-time floor bookkeeping — the rate menu the gathering
  already votes on is the only ledger it needs.
- **Sensitivities: removing the pause converts partial into a
  rate-down-like shape; composing softeners breaks quiet again;
  rate-up is strict-plus.** Partial-no-pause refunds little in
  year 1 (quiet +0.36/+215, random +0.20/+193 vs strict — the
  resumed earmark re-taxes the release, as iteration 18's no-pause
  sensitivity showed) but preserves the horizon best of the
  releasing shapes (104 weeks: quiet 81.8%, first wk96; random
  99.7%, wk80) — a one-off 199-Timber transfer, not a valve.
  Composed partial+rate-down (no pause) refunds a middle amount in
  year 1 (quiet +0.56/+394, random +0.36/+374) yet collapses the
  quiet horizon to 38.6% at 104 weeks (end p50 1,650, fund mean
  949; random 97.6%) — stacking two softeners is the same mistake
  as low-rate+valve and floor+valve: each alone is a commitment,
  together they are neither. Rate-up (catch-up) taxes year 1 harder
  than strict (quiet built 10.12, spent −942 vs catalogue alone;
  random 11.35 but year-1 landmark 1.7% vs strict 0.4%) and beats
  strict on the horizon (104 weeks: quiet 96.2%, first wk88;
  random 100%, wk69) — a real option only for a village that
  explicitly ranks the landmark over breadth at the review.
- **Steady/smart/busy are untouched by every response.** The
  trigger still fires in only 0.5% of steady years and never in
  smart/busy; steady landmark 66.6–66.7% and built 13.35 under all
  five responses, smart/busy identical to strict. The response menu
  is, like the valve itself, a thin-village instrument only.

**Verdict (proposal only, default off, the Mayor's call):** do not
adopt partial-half release as a softener — measured, it is not one:
it refunds most of the year-1 tax (quiet +0.95 built vs strict) for
the full valve's year-2 landmark cost (quiet 1.8% vs full 1.1%,
strict 93.2%) plus a worse end pile (p50 1,650, spent −821 vs
strict over two years). If the gathering wants breadth, the full
release is the honest, cleaner shape. **Do adopt the rate re-vote
as a declared alternative response at the pace review** — not as an
automatic replacement for the valve (its year-1 refund is only
~¼–⅓ of the valve's: quiet spent +187 vs +835), but as the middle
commitment on the review menu: full release for breadth, rate-down
for breadth-leaning-but-landmark-keeping (quiet 78.2% / random
99.6% at 104 weeks), no action (strict) for the full horizon, and
rate-up available if the gathering explicitly doubles down. That
menu makes the review a genuine gathering decision with measured
prices on each option, and it supersedes iteration 19's floor-150
as the middle commitment (similar year-1 tax, better horizon, no
new ledger). What not to do: partial+pause expecting a softened
horizon, partial+rate-down composed (quiet horizon 38.6%), or
rate-down sold as a tax refund — it is a horizon-preserving
concession, and the year-1 tax mostly remains. None of this is
adopted by the prototype; the select defaults to full release and
the valve itself defaults off everywhere.

**Caveats:** same assumption table as above (each response is
modelled as a fixed policy exercised at every firing — a real
gathering choosing among responses at the review would select on
information this model does not have, so the menu's value is the
spread of measured prices, not any single row); partial is tested
only at half, rounded up to whole 75s, with the full pause (a
quarter/three-quarter fraction or a shorter pause is untested, and
partial-no-pause shows the pause length is the load-bearing knob);
rate re-vote is one menu notch with phase reset and year-end expiry
(a two-notch drop, a permanent step, or carrying the stepped rate
into the next year's starting vote are untested); the 600 trigger
and week-26 timing are inherited from iteration 18, sensitivities
there apply unchanged; spend-RNG divergence after free balances
differ makes pairing exact for earning, approximate thereafter;
graphical toy not a sizing instrument here either — at the declared
600 threshold the review fires in 0/20 seeds each in steady/quiet/
random modes under partial-half and rate-down alike (its pool is
too rich, as in iteration 18), and 20/20 in farming mode (partial
releases a mean of 180 there), so only the unconditional sensitivity
exercises the new responses in the toy (quiet seed: fund 1,350 at
week 26, partial releases 675 and keeps 675, rate-down steps
4th→6th). Untested: other partial fractions, shorter/repeated
pauses, two-notch or permanent rate steps, discretionary choice
among responses, pace review under the credit-cap defence /
repeatable lines / same-gathering extras / reserve floor, and any
era-2 catalogue. Tests: 141 pass (68 engine + 5 simulation + 34
graphical + 34 balance), including 4 new ones (paired-seed
partial-half seed-keeping + no-pause sensitivity, rate re-vote
stepping/boundary/expiry + composed + validation, deterministic
partial/rate-step arithmetic, graphical select default-full +
partial/rate paths).

## Iteration 21 — 24 Dec 2026: pace-review trigger sensitivities — threshold × timing

**Implementation:** no mechanism change and defaults unchanged
everywhere. The sensitivity knobs already existed from iteration 18
(`landmarkFundReleaseWeek` / `landmarkFundReleaseBelow`, excluded
from the RNG seed hash, valve default off, declared trigger week 26 /
below 600); iteration 18 spot-checked thresholds 450/750, but the
trigger shape itself was inherited, never systematically tested.
This iteration measures it, adds a deterministic trigger/threshold
grid to `balance-runs.js` (`deterministic().landmarkFund.releaseValve
.triggerGrid` / `.thresholdGrid`, documentation arithmetic only;
`balance-results.json` not regenerated), and pins the semantics in
tests. `graphical-simulation.html` is untouched — the toy never
fires at the declared trigger (iterations 18/20), so exposing
sensitivity knobs there would measure nothing; its defaults are
unchanged. `xp-engine.js` needed no change.

**The trigger as declared, restated as a pace rule:** once a year at
the review gathering (after that week's earmark, before the spend
choice), if the fund is above 0 but below the threshold, the whole
fund releases to free Timber and earmarking pauses to year-end
(iteration 18 full release; iteration 20's other responses are not
re-tested here). Two semantics matter for the sensitivities. (1) The
named-target guard scales with the review week (target named at
least `reviewWeek − 1` weeks ago), so in year 1 only the *first*
target can ever fire — a target named after a landmark purchase is
always guard-blocked that year, however high the threshold. (2)
Fund balances are whole 75-Timber bundle units, so a threshold's
largest firing fund is the largest multiple of 75 strictly below it
(600 fires at fund ≤525; 450 at ≤375; 900 at ≤825): thresholds
between multiples are equivalent. Arithmetically the trigger is a
pace cutoff: fund < T at week w fires iff the earmark pace is under
T/w per week. The declared 600/26 is 23.08/week (quarter of the
2,400 target at half a year); the pace-equivalent thresholds at
weeks 13/20/33/39 are 300/462/762/900, while holding T = 600 and
moving the week moves the cutoff pace to 46.2/30.0/18.2/15.4 per
week — and also changes the pause length (39/32/19/13 weeks to
year-end).

**Hypothesis:** 600 at week 26 sits on a plateau — small threshold
or timing changes leave fire rates and outcomes roughly where they
are — because it was declared as a round pace rule, not fitted.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 5 villages
(steady / random / quiet / smart farming / busy steady), catalogue
ON, fund every-4th, full release + pause throughout: the full
5 × 5 grid (thresholds 300/450/600/900/1,200 × review weeks
13/20/26/33/39), the pace diagonal's two off-grid points (462@20,
762@33; 300@13 and 900@39 are grid corners), strict fund and
catalogue alone as references; and a 104-week horizon
(steady/random/quiet) for the threshold sweep at week 26, the
timing sweep at 600, and the pace diagonal. Paired Δ CI is
±1.96·SE of the per-seed difference. Earning is untouched by
construction and in fact: earned Timber/year paired Δ vs strict
fund at the most divergent corner (600@13) is −13 ± 12 steady,
+6 ± 24 random, +14 ± 20 quiet, 0 ± 1 smart, +3 ± 12 busy —
spend-RNG divergence noise only. Baseline 600/26 reproduces
iterations 18/20 exactly (fire 0.5/81.5/99.6/0/0%, steady landmark
66.6%, random built 12.34, quiet built 11.37).

Fire rate at week 26 by threshold (fund@26 is the strict-fund
balance at the review, mean with p10–p90):

| Village | Fund@26 mean (p10–p90) | Pace/wk | Fire% at 300 / 450 / 600 / 900 / 1,200 |
|---|---|---|---|
| Steady | 752 (675–825) | 28.9 | 0 / 0 / 0.5 / 92.8 / 100 |
| Random | 479 (375–600) | 18.4 | 0.5 / 23.5 / 81.5 / 100 / 100 |
| Quiet | 362 (300–450) | 13.9 | 6.9 / 77.8 / 99.6 / 100 / 100 |
| Smart farming | 1,276 (1,275–1,425) | 49.1 | 0 / 0 / 0 / 0 / 0 |
| Busy steady | 1,209 (1,125–1,425) | 46.5 | 0 / 0 / 0 / 0 / 9.6 |

Fire rate at threshold 600 by review week 13 / 20 / 26 / 33 / 39:
steady 100 / 44.5 / 0.5 / 0 / 0; random 99.8 / 99.7 / 81.5 / 18.9 /
1.4; quiet 99.1 / 100 / 99.6 / 76.9 / 35.0; smart 0.3 / 0 / 0 / 0 /
0; busy 36.3 / 0 / 0 / 0 / 0.

Pace diagonal (300@13 / 462@20 / 600@26 / 762@33 / 900@39), fire% /
built / landmark% at 52 weeks:

| Village | 300@13 | 462@20 | 600@26 | 762@33 | 900@39 |
|---|---|---|---|---|---|
| Steady | 6.5 / 13.42 / 63.8 | 10.8 / 13.43 / 61.8 | 0.5 / 13.35 / 66.6 | 0.1 / 13.35 / 66.7 | 0 / 13.35 / 66.7 |
| Random | 83.2 / 12.35 / 0.3 | 95.7 / 12.48 / 0.3 | 81.5 / 12.34 / 0.4 | 89.6 / 12.41 / 0.4 | 69.0 / 12.19 / 0.4 |
| Quiet | 97.2 / 11.38 / 0 | 100 / 11.36 / 0 | 99.6 / 11.37 / 0 | 99.9 / 11.21 / 0 | 99.7 / 11.24 / 0 |
| Smart / busy | 0, strict-identical at every diagonal point | | | | |

104-week landmark bought% (strict / threshold sweep at week 26 /
timing sweep at 600 / pace diagonal):

| Village | Strict | 300 / 450 / 600 / 900 @26 | 600@13 / 20 / 33 / 39 | 300@13 / 462@20 / 762@33 / 900@39 |
|---|---|---|---|---|
| Quiet | 93.2 | 87.6 / 22.2 / 1.1 / 0.9 | 1.2 / 0.3 / 23.0 / 63.1 | 3.2 / 0.3 / 0.5 / 0.7 |
| Random | 99.9 | 99.7 / 87.8 / 75.2 / 75.9 | 74.9 / 73.7 / 88.5 / 98.7 | 74.8 / 73.4 / 77.1 / 75.9 |
| Steady | 100 (mean 2.58, first wk50) | 100 at every threshold (900/1,200: mean 2.60, first wk64/65) | 100 at every week (13: first wk65) | 100, mean 2.57–2.58 |

Reading:

- **The hypothesis fails in an instructive way: 600/26 is on a
  plateau for each village and on a cliff between them, because
  fund-at-review distributions are tight.** Earmarking is a
  near-deterministic share of the faucet, so week-26 fund p10–p90
  spans only ~150 Timber within a village (steady 675–825, random
  375–600, quiet 300–450), while village mean paces are far apart
  (quiet 13.9, random 18.4, steady 28.9, smart/busy ~47–49 per
  week). The declared cutoff, 23.08/week, sits in the gap between
  random and steady — so steady/quiet/smart/busy outcomes are
  flat around it (steady fire 0% at 450, 0.5% at 600; quiet 99.6%
  at 600, 100% at 900; year-1 built/spent/landmark unchanged
  within noise), but the neighbouring grid points cross village
  distributions whole. Down to 450 (cutoff 17.3/week, below
  random's mean pace): random fire 81.5% → 23.5%, built
  12.34 → 11.78 (+0.24 ± 0.05 vs strict, against +0.80 ± 0.09 at
  baseline), spent refund +846 ± 32 → +222 ± 27; quiet still
  mostly escapes (77.8%, built 11.11). Up to 900 (34.6/week, above
  steady's pace): steady fire 92.8%, landmark 66.6% → 8.8%, built
  13.35 → 14.22 — catalogue alone in all but name — while random
  gains only +0.23 built over baseline (12.56, fire 100%) and
  quiet +0.01. Threshold 300 is the strict fund except in quiet
  (fire 6.9%, built +0.08 ± 0.03); 1,200 adds nothing over 900
  for thin villages and takes steady landmark to 2.9% (busy
  starts firing, 9.6%, at no measured cost). There is no
  threshold that refunds random more without releasing steady:
  the refund/horizon trade is priced by which side of a village's
  pace the cutoff falls.
- **Timing at a fixed threshold is not a rescheduling, it is a
  different trigger — and both directions break it.** Earlier at
  600: steady fire 44.5% at week 20 (landmark 43.4%, built
  13.79) and 100% at week 13 (landmark 2.6%, built 14.25, the
  catalogue-alone outcome; busy fires 36.3%, smart 0.3%). Thin
  villages gain a little from the shorter tax (random built
  12.50/12.51 at weeks 13/20 vs 12.34 baseline, spent refund
  ~+1,055 vs strict; quiet built 11.40/11.36 vs 11.37 — a null),
  but only by repealing the fund for steady. Later at 600: the
  fund crosses the fixed threshold and the valve silently stops
  existing — random fire 18.9% at week 33 / 1.4% at week 39
  (built 11.68/11.56, back toward strict 11.54), quiet 76.9% /
  35.0% (built 10.96/10.56 vs strict 10.28). A late review with
  an unscaled threshold is the strict fund in disguise, tax and
  all.
- **Timing per se, pace held constant, is second-order — close
  to a null.** Along the pace diagonal, fire rates and year-1
  outcomes roughly preserve (table above): random built
  12.19–12.48, quiet 11.21–11.38, steady landmark 61.8–66.7%,
  smart/busy never fire. The residuals are systematic, not
  noise: earmark pace accelerates over the year as residents
  join (steady mean fund pace 26.5/week by week 13 → 30.9 by
  week 39; random 15.3 → 20.5), so early diagonal points fire
  slightly more than baseline in steady (6.5/10.8% vs 0.5%,
  landmark 63.8/61.8% vs 66.6%) and late points slightly less
  in random (69.0% at 900@39 vs 81.5%); and a later review pays
  the sequestration tax longer before refunding it (quiet
  mediums 6.22 at baseline → 5.38 at 900@39, majors 0.78 →
  1.00, built −0.13 vs baseline; random built −0.15). Nothing
  here argues for moving the review off week 26; if it ever
  moves, the threshold must scale with it or the trigger's
  meaning changes.
- **At 104 weeks, softening the trigger only interpolates the
  refund↔horizon trade; there is no sweet spot, and iteration
  20's rate-down response dominates it as a middle commitment.**
  Quiet landmark: 87.6% at 300/26 (fire 6.9% — nearly strict),
  22.2% at 450/26, 1.1% at baseline; 63.1% at 600@39, 23.0% at
  600@33, ~1% at 600@13/20. Random is floored at the no-fund
  trajectory (~75–76%) whenever fire is common, and recovers
  toward strict 99.9% only as fire gets rare (87.8% at 450/26,
  98.7% at 600@39). Compare rate-down at the declared trigger
  (iteration 20): quiet two-year built 19.20 / landmark 78.2%,
  random 20.96 / 99.6% — against the best trigger-softenings,
  quiet 600@39 (built 19.23 / landmark 63.1%) and random 450/26
  (20.97 / 87.8%), rate-down keeps materially more horizon at
  the same built count. If a village wants a middle commitment,
  change the response, not the trigger. Steady at 104 weeks is
  delay only under every trigger that fires (landmark mean
  2.58–2.60, first week 50 → 64/65 at 900/1,200@26 or 600@13).
- **Smart/busy are untouched except at extreme corners, and
  even there the cost is tiny — no farming lever at any
  trigger.** They fire only when the cutoff pace approaches
  their own (smart 100% at 900@13 and 1,200@20; busy 36.3% at
  600@13, 100% at 900@13, 99.9% at 1,200@20, 9.6% at 1,200@26),
  and a 100% fire rate costs landmark mean 1.74 → 1.72 (smart)
  / 1.97 → 1.96 (busy), first landmark week 31 → 36/37, built
  +0.04–0.09. Late reviews never fire for them at any threshold
  tested: the restarted-target guard blocks week-33/39 reviews
  outright (prior landmark in 69–100% of years), which is the
  guard doing quiet work — a rich village's second saving cycle
  is never pace-reviewed in its first year.

**Verdict (proposal only, default off, the Mayor's call):** keep the
declared trigger — week 26, fund below 600 — but charter it as
what it is: a **pace rule** (below a quarter of the target at half
a year, i.e. earmark pace under ~23 Timber/week implies a >2-year
horizon), not as two magic numbers. It sits in the measured gap
between thin-village pace (14–18/week) and steady pace (29/week),
which is exactly where a pace trigger should sit; every tested
move off it is worse in a named direction — 450 strands most
random villages (fire 23.5%), 900 releases steady (landmark
66.6% → 8.8%), earlier-at-600 repeals the fund for steady, and
later-at-600 silently reinstates the strict fund for thin
villages. If the review week ever moves, scale the threshold with
it (300@13 / 462@20 / 762@33 / 900@39 are the same rule; outcomes
along that diagonal are within ~0.15 built of baseline). One
honest consequence of the tight distributions: a real village
whose pace sits near the 23/week cutoff — between the random and
steady archetypes, a case this model does not contain — would
flip fire/no-fire year to year on small pace changes. If that
borderline case matters, the shape the numbers suggest is a
discretionary band (auto-release well below the cutoff, gathering
vote near it, no release well above — at week 26, roughly below
450 / 450–900 / above 900, which auto-releases most quiet years,
puts most random and steady years to a vote, and never touches
smart/busy) — but that band is a proposal inferred from the fire
table, not a measured policy. What not to do: raise the threshold
to refund random in full (it releases steady), lower it to save
the quiet horizon (rate-down does that better), or move the
review week without scaling the threshold. None of this is
adopted by the prototype; the valve defaults off and the trigger
defaults to week 26 / below 600 everywhere.

**Caveats:** same assumption table as above (full release +
pause is the only response measured here — trigger × response
interaction, e.g. rate-down at 450 or week 20, is untested, and
iteration 20's dominance comparison crosses iterations on
identical seeds/settings); the guard's scaling with review week
is the existing code's semantics, declared here explicitly —
a fixed half-year guard would make early reviews inert for the
first target and is a different mechanism, untested; village
archetypes bracket the cutoff but none sits on it, so borderline
flip risk is inferred from distribution tightness, not measured
on a borderline village; pace accelerates as residents join, so
the pace diagonal is equivalent only approximately (residuals
above); the discretionary band is untested as a policy; spend-RNG
divergence after free balances differ makes pairing exact for
earning, approximate thereafter; graphical toy untouched and not
a sizing instrument here (it never fires at the declared trigger,
iterations 18/20). Untested: trigger under the credit-cap
defence / repeatable lines / same-gathering extras / reserve
floor, repeated reviews within a year, a borderline-pace village
archetype, the discretionary band, and any era-2 catalogue.
Tests: 144 pass (68 engine + 5 simulation + 34 graphical + 37
balance), including 3 new ones (threshold boundary + default
identity, review-week timing + restarted-target guard,
deterministic trigger-grid arithmetic).

## Iteration 22 — 24 Dec 2026: discretionary-band pace-review trigger

**Implementation:** proposal only, defaults unchanged/off everywhere.
New opt-in variant in `balance-runs.js` (`landmarkFundPaceBand`,
inert without fund + pace-review valve; band off is the declared
week-26 / below-600 trigger exactly). Band on, at the week-26 review
(after that week's earmark, before the spend choice, same
named-target guard): fund **below 450 auto-releases** in full and
earmarking pauses to year-end; fund **450–900 inclusive goes to a
gathering vote** (release = the same full release + pause, keep =
nothing changes); fund **above 900 is untouched**. Whole-75 funds
make the effective zones ≤375 / 450–900 / ≥975. Composition is
rejected rather than silently ignored: band + a non-`full-release`
pace-review mode or a non-default review week/threshold throws.
`graphical-simulation.html` untouched (its pool never reaches the
band decision at the declared trigger, iterations 18/20/21);
`balance-results.json` not regenerated — vote scenarios are human
outcomes, not a single policy to add to the ablation registry.

**Vote scenarios (declared, because a vote is human):**
`landmarkFundPaceBandVote` is one of `always` (gathering always
releases a band fund — exactly a 901 trigger), `never` (never
releases — exactly a 450 trigger; the default scenario, so no
discretionary release happens unless one is declared), `coin-flip`
(release with p = 0.5 from a separate seeded stream keyed by
(seed, review week), never drawing from the village RNG), and
`second-check` (the gathering defers: earmarking continues, and at
week 39, after that week's earmark and before the spend choice, the
fund releases in full + pauses to year-end iff it is still **below
900 for the same target named at the vote** — 900 at week 39 is the
pace-equivalent of the declared 600 at week 26, 23.08/week;
at/above 900, a bought/renamed target, or an empty fund keeps the
earmark; one check per vote, no re-vote). No village archetype is
invented for the vote: always/never are its bounds, coin-flip is an
uninformed vote, second-check is a vote conditioned on one more
declared pace observation.

**Borderline-pace sensitivity village (declared, not a default):**
iteration 21 inferred flip risk for a village pacing near the
23.08/week cutoff but contained no such village. This iteration
adds one as a labelled sensitivity only: steady activity and
propensities with Civic probability −10 points per type
(`civicBoost: -0.10`, an existing sensitivity knob, in the seed
hash — so policies pair within this family, not against steady).
Its week-26 fund under the strict fund is mean 626 (p10–p90
525–675, pace 24.1/week, just above the cutoff), against quiet 362
(13.9/week), random 479 (18.4), steady 752 (28.9). It is calibrated
to sit on the cutoff, not claimed as a real archetype.

**Hypothesis:** the band softens the cliff for borderline villages —
auto-release where pace is clearly too slow, human judgement where
it is ambiguous, no interference where it is clearly fine.

**Method:** paired seeds, 1,000 seeds × 52 weeks × 6 villages
(quiet / random / steady / borderline sensitivity / smart farming /
busy steady at 3.4 contributions), catalogue ON, fund every-4th,
full release + pause whenever a release happens; policies: strict
fund, current 600 trigger, iteration 20 rate-down, and the band
under all four vote scenarios. Plus a 104-week horizon
(quiet/random/steady/borderline, same policies). Paired Δ CI is
±1.96·SE of the per-seed difference. Baseline reproduces iterations
18/20/21 exactly (current fire 99.6/81.5/0.5% quiet/random/steady,
quiet built 11.37, random 12.34, steady landmark 66.6%). Band-never
≡ 450 trigger and band-always ≡ 901 trigger seed-for-seed (verified
200 seeds × quiet/random/steady, 0 mismatches). Earning paired Δ vs
strict is spend-RNG divergence noise only (largest: quiet current
+22 ± 17 Timber/year; coin-flip no larger, its stream is separate).

Zone at the week-26 review (auto / vote / untouched-or-guard, % of
years) and release rate by policy (% of years with a release):

| Village | Fund@26 mean | Auto / vote / none | Strict | Current 600 | Band always / never / coin / 2nd-check |
|---|---|---|---|---|---|
| Quiet | 362 | 77.8 / 22.2 / 0 | 0 | 99.6 | 100 / 77.8 / 88.1 / 99.7 |
| Random | 479 | 23.5 / 76.5 / 0 | 0 | 81.5 | 100 / 23.5 / 59.3 / 69.0 |
| Steady | 752 | 0 / 99.6 / 0.4 | 0 | 0.5 | 99.6 / 0 / 47.4 / 0 |
| Borderline (sens.) | 626 | 0.1 / 99.9 / 0 | 0 | 18.5 | 100 / 0.1 / 47.5 / 3.1 |
| Smart / busy | — | 0 / 0 / 100 | 0 | 0 | 0 / 0 / 0 / 0 |

52-week built mean / landmark bought% (rate-down releases nothing;
its review fires at the current trigger's rate):

| Village | Strict | Current 600 | Rate-down | Band always | Band never | Band coin | Band 2nd-check |
|---|---|---|---|---|---|---|---|
| Quiet | 10.28 / 0 | 11.37 / 0 | 10.63 / 0 | 11.37 / 0 | 11.11 / 0 | 11.23 / 0 | 11.36 / 0 |
| Random | 11.54 / 0.4 | 12.34 / 0.4 | 11.77 / 0.4 | 12.56 / 0 | 11.78 / 0.4 | 12.16 / 0.2 | 12.22 / 0.4 |
| Steady | 13.35 / 66.7 | 13.35 / 66.6 | 13.35 / 66.6 | 14.26 / 3.2 | 13.35 / 66.7 | 13.77 / 36.7 | 13.35 / 66.7 |
| Borderline | 12.70 / 13.9 | 12.91 / 13.3 | 12.74 / 13.3 | 13.83 / 0.2 | 12.70 / 13.9 | 13.23 / 6.7 | 12.73 / 13.9 |
| Smart / busy | 15.41 / 100, 15.67 / 100 — identical under every policy | | | | | | |

104-week landmark bought% / built mean (quiet/random/steady/
borderline): strict 93.2/18.96, 99.9/20.80, 100/23.20, 100/22.50;
current 1.1/20.25, 75.2/21.36, 100/23.20, 100/22.50; rate-down
78.2/19.20, 99.6/20.96, 100/23.20, 100/22.50; band-always
0.9/20.48, 75.9/21.45, 100/23.31, 100/22.64; band-never 22.2/19.66,
87.8/20.97, 100/23.20, 100/22.50; band-coin 12.4/20.07, 81.4/21.19,
100/23.24, 100/22.55; band-second-check 0.9/20.39, 75.7/21.30,
100/23.20, 100/22.50. Steady/borderline horizon cost at 104 weeks
is delay only under every scenario (landmark mean 2.58–2.60 steady,
1.88–1.89 borderline; first landmark week 50 → 65 steady and
59 → 77 borderline under always, 57/67 under coin, unchanged under
never/second-check).

Reading:

- **The band does not remove the cliff; it moves the decision to a
  vote almost every year, at full stakes.** Steady and borderline
  villages vote in 99.6/99.9% of years (the current trigger fires in
  0.5/18.5%), random in 76.5%, quiet in 22.2%. Inside the vote zone
  the always-vs-never stakes are the whole refund↔horizon trade:
  borderline +1.13 ± 0.08 built / +1,077 ± 46 spent for landmark
  13.9% → 0.2%; steady +0.92 ± 0.09 built for 66.7% → 2.9% (spent
  −19 ± 64 — the release buys majors instead of the landmark, not
  more spend); random +1.02 ± 0.11 built / +1,101 ± 29 spent;
  quiet +1.17 ± 0.22 / +931 ± 46. A band is therefore not a
  softener by construction — it is a recurring governance decision
  whose value depends entirely on information/preference the model
  does not have.
- **An uninformed vote merely interpolates and adds variance.**
  Coin-flip built lands on the always/never midpoint in every
  village (quiet 11.23 vs midpoint 11.24, random 12.16 vs 12.17,
  steady 13.77 vs 13.80, borderline 13.23 vs 13.26; landmark%
  likewise, steady 36.7 vs 34.9, borderline 6.7 vs 7.1), with built
  SD at or above both bounds for borderline (2.41 vs 2.38 never /
  2.34 always). Conditional on the coin inside the vote zone, the
  horizon becomes a lottery: steady release-years buy the landmark
  3.4% vs keep-years 66.7%; borderline 0% vs 12.8% (built 13.78 vs
  12.72). The current trigger's borderline flip (18.5% fire on fund
  < 600) is at least pace-informed; a coin vote replaces a small
  pace-informed flip with a 47.5% uninformed one.
- **The bounds are the known trigger moves, with known costs.**
  Always (= 901 trigger) refunds random a little more than current
  (+0.23 ± 0.05 built) and quiet not at all (+0.01 ± 0.01), by
  releasing steady/borderline almost every year (landmark 66.6% →
  3.2%, 13.3% → 0.2% at 52 weeks; delay-only by 104). Never (= 450
  trigger) strands most random years (built 11.78, −0.55 ± 0.08 vs
  current) and part of quiet's refund (11.11, −0.25 ± 0.06), and at
  104 weeks its horizon (quiet 22.2%, random 87.8%) is dominated by
  rate-down at the declared trigger (78.2% / 99.6%, built
  19.20/20.96 vs never 19.66/20.97) — iteration 20/21's conclusion
  again: change the response, not the trigger, for a middle
  commitment.
- **Second-check is the only scenario carrying new information,
  and it is a stricter, later pace test — protective, not
  dominant.** It releases 98.6% of quiet votes, 59.5% of random
  votes, 3.0% of borderline votes and 0% of steady votes at week
  39, so steady is strict-identical and borderline nearly so
  (release 3.1% vs current 18.5%). Against the current trigger it
  trades a little breadth for that protection: built −0.01 ± 0.05
  quiet, −0.11 ± 0.08 random, 0 steady, −0.18 ± 0.04 borderline at
  52 weeks (spent −140 ± 33 random, −189 ± 31 borderline); at 104
  weeks landmark is current-like (quiet 0.9 vs 1.1%, random 75.7 vs
  75.2%) with built +0.14 ± 0.06 quiet / −0.06 ± 0.06 random. It
  reclassifies the borderline village as a keeper (its pace
  accelerates past 23.08/week by week 39) where the current trigger
  releases its slowest 18.5% of years. That is a defensible
  declared rule for a deferring gathering, not a measured
  improvement on 600-at-26.
- **Smart/busy are untouched under every scenario** (0 auto, 0
  votes — fund above the band or a restarted target the guard
  blocks; built/landmark identical to strict). No farming lever,
  and no vote burden where pace is clearly fine.

**Verdict (proposal only, default off, the Mayor's call):** do not
adopt the discretionary band as a trigger replacement. Measured, it
does not help borderline villages in expectation: it converts a
pace-informed 18.5% flip into a near-annual vote at full stakes,
and every modelled vote outcome is either a known trigger move
(always/never), a variance-adding interpolation (coin), or a
stricter later pace test that protects steady/borderline by
refunding less (second-check). Keep the declared 600-at-26 pace
rule. If the gathering's agency near the cutoff is wanted for its
own sake, the band is the honest shape for it — but charter it with
declared vote guidance and measured prices (the table above), e.g.
second-check deferral or the iteration-20 response menu (full
release / rate-down / keep) inside the band, never an unguided
always-release: that is the 901 trigger that takes steady landmark
66.6% → 3.2%. What not to do: adopt the band expecting softness,
let the vote be uninformed, or read coin-flip's midpoint as a
compromise a real gathering would reliably land on. None of this
is adopted by the prototype; the valve defaults off, the trigger
defaults to week 26 / below 600, and the band defaults off with
vote scenario `never`.

**Caveats:** same assumption table as above; the vote scenarios are
declared outcome models, not a model of deliberation — a real
gathering voting its true breadth-vs-horizon preference, or
conditioning on information outside the fund balance, could beat
every row here, and that agency value is unmeasured by construction;
the borderline village is a calibrated sensitivity (steady with
Civic −10 points), so its exact fire/vote rates are illustrative
of pace-at-cutoff behaviour, not an archetype measurement; band
edges 450/900 and the week-39 second check are the iteration-21
suggestion tested as declared, not fitted (other edges, a second
check at a different week/threshold, repeated votes, and band ×
rate-down/partial responses — rejected in code — are untested);
second-check's same-target rule means a landmark bought between
vote and check cancels the release; spend-RNG divergence after free
balances differ makes pairing exact for earning, approximate
thereafter; graphical toy untouched and not a sizing instrument
here. Untested: band under the credit-cap defence / repeatable
lines / same-gathering extras / reserve floor, discretionary choice
among responses inside the band, and any era-2 catalogue. Tests:
149 pass (68 engine + 5 simulation + 34 graphical + 42 balance),
including 5 new ones (deterministic zone boundaries 449/450/900/901,
default identity + auto zone + inertness, always/never bounds,
coin-flip determinism, second-check release/keep + composition
rejection).

## Iteration 23 — 24 Dec 2026: era-2 catalogue after the first landmark

**Implementation:** proposal only, defaults unchanged/off everywhere.
New opt-in variant in `balance-runs.js` (`era2Catalogue`, inert
without `catalogueDepth`; excluded from the RNG seed hash, so on/off
replay identical village weeks until spend draws diverge). Era 2 is
12 invented builds — 4 per branch, one per tier (décor 75 / medium
300 / major 900 / landmark 2,400, total 11,025; combined enabled
catalogue 36 builds / 24,300) — with era-2-specific Diorama-Law
slots. Declared mechanism: era 2 **unlocks when the first era-1
landmark is built**; before unlock the gathering's options are era 1
exactly, after unlock era-2 builds are ordinary options under the
same largest-affordable policy and buy probabilities, paid from free
Timber only under the fund except a named era-2 landmark. Era-2
landmarks join the fund's named-target pool at unlock (least-built
branch first, era-1 order before era-2 on ties), so earmarking no
longer stops at the third era-1 landmark. Mirror prices are the
control (only depth/unlock change). Sensitivities: `era2Unlock`
'all-landmarks' (opens only after all three era-1 landmarks) and
'immediate' (available week 1), and `era2Premium` (era 2 repriced
150/450/1,350/3,600, total 16,650). The pace-review trigger, valve
and rate-down are unchanged (week 26, below 600, same named-target
guard) — including under premium, where 600 is a sixth of a 3,600
landmark, not a quarter. Tier/catalogue exhaustion is measured over
the enabled catalogue; era-1-only exhaustion is recovered from the
log (era-2 entries carry `era: 2`). `graphical-simulation.html`
untouched; `balance-results.json` not regenerated (four era-2
ablations registered for future full runs).

**Hypothesis:** a second era mostly matters after the first landmark,
so it should leave the year-1 valve/rate-down/trigger conclusions
(iterations 18/20/21/22) intact, while giving rich villages a sink
past era-1 exhaustion; the risks are era-2 majors diverting the
free-Timber top-up from subsequent landmarks, and a landmark-gated
unlock making the valve's horizon cost larger than it looks.

**Method:** paired seeds, 1,000 seeds × 104 weeks × 6 villages
(quiet / random / steady / borderline sensitivity / smart farming /
busy steady) × 3 fund policies (strict / full-release valve /
rate-down) × era 2 off/on, catalogue ON, fund every-4th (36,000
runs; 52-week figures read off the same runs, whose first 52 weeks
replay the 52-week runs). Plus unlock/premium sensitivities
(1,000 × quiet/random/steady/smart, valve, 104 weeks) and a
156-week dead-end horizon (valve, quiet/steady/smart/busy; no-fund
steady/smart). Paired Δ CI is ±1.96·SE of the per-seed difference.
Baseline reproduces iterations 18/20/22 exactly (valve fire
99.6/81.5/18.5/0.5/0/0% quiet/random/borderline/steady/smart/busy,
quiet built 11.37, random 12.34, steady landmark 66.6%). Earning
paired Δ era-on minus era-off is spend-RNG divergence noise only
(largest at 104 weeks: busy +19 ± 33 Timber; all others within
±15). Default-off behaviour is hash-identical to the pre-iteration
code on a 12-configuration spot check.

52 weeks, valve, era 2 off → on (built / landmark mean / spent /
end-balance p50 / fire at week 26 / unlocked% / era-2 built):

| Village | Off | On | Paired Δ built / spent |
|---|---|---|---|
| Quiet | 11.37 / 0 / 3,358 / 300 / 99.6% | identical | 0 / 0 (unlock 0%) |
| Random | 12.34 / 0.00 / 4,110 / 375 / 81.5% | identical | 0 / 0 (unlock 0.4%, era-2 built 0) |
| Borderline | 12.91 / 0.13 / 4,582 / 1,650 / 18.5% | 12.92 / 0.13 / 4,583 / 1,650 / 18.5% | +0.01 ± 0.01 / +2 ± 1 (unlock 13.3%) |
| Steady | 13.35 / 0.67 / 5,981 / 600 / 0.5% | 13.43 / 0.67 / 6,011 / 600 / 0.5% | +0.07 ± 0.02 / +29 ± 7 (unlock 66.6%) |
| Smart | 15.41 / 1.74 / 10,103 / 525 / 0% | 16.13 / 1.01 / 9,528 / 1,500 / 0% | +0.72 ± 0.07 / −575 ± 55 (unlock 100%) |
| Busy | 15.67 / 1.97 / 10,663 / 900 / 0% | 16.71 / 1.18 / 10,231 / 1,575 / 0% | +1.04 ± 0.08 / −432 ± 54 (unlock 100%) |

104 weeks, valve, era 2 off → on (built era-1+era-2 / landmark mean
/ spent / end balance mean / weeks free Timber >900 / unlocked%,
mean unlock week):

| Village | Off | On | Paired Δ built / landmarks / spent |
|---|---|---|---|
| Quiet | 20.25 / 0.01 / 6,898 / 1,108 / 1.5 | 20.24+0.02 / 0.01 / 6,899 / 1,107 / 1.5 | +0.01 ± 0.01 / 0 / +1 ± 1 (unlock 1.1%, wk 93) |
| Random | 21.36 / 0.77 / 8,894 / 1,152 / 4.0 | 20.61+1.95 / 0.76 / 9,081 / 969 / 3.6 | +1.21 ± 0.10 / −0.01 ± 0.01 / +187 ± 27 (75.2%, wk 88) |
| Borderline | 22.50 / 1.89 / 11,651 / 925 / 5.1 | 19.61+6.01 / 1.28 / 11,265 / 1,306 / 1.6 | +3.13 ± 0.14 / −0.61 ± 0.03 / −386 ± 65 (100%, wk 62) |
| Steady | 23.20 / 2.58 / 13,323 / 1,094 / 9.6 | 20.20+6.78 / 1.96 / 13,594 / 821 / 0.3 | +3.78 ± 0.15 / −0.62 ± 0.03 / +270 ± 61 (100%, wk 51) |
| Smart | 23.67 / 3.00 / 14,332 / 7,588 / 44.5 | 21.39+9.24 / 4.09 / 20,444 / 1,470 / 11.4 | +6.97 ± 0.18 / +1.09 ± 0.02 / +6,112 ± 39 (100%, wk 31) |
| Busy | 23.67 / 3.00 / 14,316 / 10,182 / 49.1 | 21.40+10.33 / 5.27 / 23,245 / 1,273 / 15.5 | +8.06 ± 0.19 / +2.27 ± 0.03 / +8,929 ± 63 (100%, wk 31) |

Policy effects vs strict fund, era off → on (paired Δ built at 52 /
104 weeks; Δ landmark mean at 104):

| Village | Valve off | Valve on | Rate-down off | Rate-down on |
|---|---|---|---|---|
| Quiet | +1.09 / +1.28; −0.92 | +1.09 / −0.19; −0.92 | +0.35 / +0.24; −0.15 | +0.35 / −0.29; −0.15 |
| Random | +0.80 / +0.56; −0.25 | +0.80 / −0.72; −0.25 | +0.23 / +0.16; 0.00 | +0.23 / −0.03; 0.00 |
| Borderline | +0.21 / −0.01; 0.00 | +0.21 / +0.11; −0.03 | +0.04 / 0.00; +0.01 | +0.04 / +0.01; −0.03 |
| Steady | +0.01 / 0.00; 0.00 | +0.01 / 0.00; 0.00 | +0.01 / 0.00; 0.00 | +0.01 / 0.00; 0.00 |
| Smart / busy | 0 / 0; 0 | 0 / 0; 0 | 0 / 0; 0 | 0 / 0; 0 |

156-week dead-end check, valve, era off → on (built / landmarks /
spent / end balance mean / catalogue exhausted% at mean week /
weeks with no fund target): quiet 22.41/1.41/11,121/1,229/0%/0 →
27.37/1.00/11,390/950/0%/0; steady 24.00/3.00/14,960/6,933/100%
wk 106/53.2 → 33.78/3.88/20,859/1,024/0%/0; smart
23.99/3.00/14,955/17,879/99.9% wk 89/92.9 →
35.91/6.00/25,888/6,935/96.2% wk 127/36.1; busy
24.00/3.00/14,939/22,436/100% wk 88/97.8 →
35.88/6.00/25,848/11,541/95.1% wk 121/50.5. No-fund steady/smart
at 156 weeks are near-identical to valve (steady built 33.81,
end 1,031; smart 35.94, end 6,997) — by then the catalogue, not
the fund, is the binding constraint.

Reading:

- **The trigger, valve and rate-down conclusions survive era 2 —
  in year 1 they are literally unchanged where they were decided.**
  Fire rates at week 26 are identical era-off/era-on in every
  village and policy (99.6/81.5/18.5/0.5/0/0%), as are week-78
  fire rates (quiet 60.3%, random 8.8%, rest 0) and rate-down
  review/re-vote counts (quiet 1.00, random 0.82, borderline 0.18,
  steady 0.01, smart/busy 0 per 104 weeks). Quiet and random
  year-1 built/spent are seed-for-seed identical (era 2 is still
  locked: unlock 0%/0.4% by week 52); steady/borderline move by
  +0.07/+0.01 built. The mechanism is structural: the first
  landmark lands after the review (mean unlock week 51 steady, 62
  borderline, 88–93 thin villages under the valve), earmark pace
  is sequestered from spend options, and the restarted-target
  guard blocks pace reviews of second saving cycles in their first
  year. Nothing here argues for moving the 600-at-26 trigger or
  re-pricing the valve/rate-down menu because an era 2 exists.
- **But gating era 2 on the landmark makes the landmark a key, and
  that changes the horizon accounting — it strengthens rate-down
  against full release.** Unlock by week 104: quiet strict 93.2% /
  rate-down 78.2% / valve 1.1%; random 99.9% / 99.6% / 75.2%. So
  the valve-vs-strict built gap at 104 weeks flips sign with era 2
  on (quiet +1.28 → −0.19, random +0.56 → −0.72) and rate-down's
  does too (quiet +0.24 → −0.29, random +0.16 → −0.03) — not
  because either policy builds less era 1 (valve era-1 built at 104
  is 20.24 quiet / 20.61 random vs strict 18.24 / 18.50), but
  because strict villages unlock cheap era-2 breadth (quiet +2.21
  era-2 builds, random +4.79) that valve villages mostly never
  reach. Landmark preservation is unchanged (−0.92 quiet / −0.25
  random for the valve, −0.15 / 0.00 for rate-down), so iteration
  20's ranking stands and its stakes rise: if era 2 is valued,
  full release now also forfeits era-2 access, and built-count
  alone is no longer an honest scoreboard for the valve.
- **For steady/borderline villages era 2 is a breadth-for-landmarks
  trade, not a free sink.** Built +3.78/+3.13 at 104 weeks (majors
  3.00 → 3.95/3.19, mediums 9.00 → 11.97/11.91, weeks with free
  Timber over 900 nearly vanish in steady, 9.6 → 0.3), but landmark
  mean falls 2.58 → 1.96 / 1.89 → 1.28 and no era-2 landmark is
  bought by week 104 in either village: era-2 majors/mediums
  divert the free-Timber top-up that used to close the second and
  third era-1 landmarks. Borderline even ends richer (+382 ± 61,
  end fund mean 911 vs 291) — a named pile waiting on a top-up the
  gathering keeps spending elsewhere. Smart/busy show the same
  diversion in year 1 (landmarks 1.74 → 1.01 / 1.97 → 1.18, end
  p50 525 → 1,500 / 900 → 1,575, spent down) before depth wins.
  Whether that trade is good is a gathering preference; the model
  only prices it.
- **For smart/busy villages era 2 is the dead-end fix iteration 14
  asked for — at 104 weeks.** Catalogue exhaustion 86.9%/86.1% →
  0%/3.2%, no-target weeks 40.9/45.8 → 0/0.7, end balance
  7,588 → 1,470 / 10,182 → 1,273, landmarks 3.00 → 4.09/5.27
  (era-2 landmarks actually bought: mean 1.10/2.27). It is also
  where era 2 pays out most in absolute terms, because rich
  villages unlock earliest (week 31): catalogue depth rewards the
  faucet. No farming lever appears — smart is identical across
  strict/valve/rate-down with era 2 on or off, and Renown is
  untouched — but a charter should not pretend era 2 is
  distributionally neutral.
- **Era 2 postpones hoarding; it does not abolish it.** At 156
  weeks smart/busy exhaust the combined 36-build catalogue in
  96.2%/95.1% of runs (mean week 127/121, vs era-1 exhaustion at
  week 89/88) and end holding 6,935/11,541 mean, because after
  exhaustion the only sink is the seasonal line (≤600/year)
  against ~210–240 Timber/week of income. Steady is the village
  era 2 actually rescues at this horizon (not exhausted by 156,
  spent/earned 68% → 95%, end 6,933 → 1,024); quiet never reaches
  a dead-end either way. An era is a postponement with a date on
  it: a busy village needs era 3, repeatable lines, or another
  sink chartered before roughly week 120.
- **Unlock timing is the real design choice, and first-landmark is
  the middle that works.** 'All-landmarks' preserves steady
  landmarks (2.58, vs 1.96 first-landmark) but built falls −3.38 ±
  0.15 vs first-landmark, steady unlocks only 57.9% by week 104,
  and quiet/random never unlock at all (0%) — pure continuation
  for rich villages, nothing for thin ones. 'Immediate' is just a
  deeper catalogue: thin-village built rises (quiet 22.86, random
  24.40 at 104) but landmarks collapse (random 0.76 → 0.26, quiet
  0.01 → 0) because era-2 majors divert the top-up before the
  first landmark exists; fire rates still do not move. Premium
  prices are mostly inert where era 2 arrives late (quiet/random
  Δbuilt 0/−0.05, steady landmarks 1.97 vs 1.96 mirror, built
  −0.45) and bite where it arrives early: smart landmarks
  4.09 → 3.00, spent −548 ± 47, end balance +552 — a premium
  era-2 landmark (3,600; 192 bundles of earmark alone at every-4th)
  becomes a saving pile, and the unrescaled 600 trigger never
  fires for smart villages anyway. No thin/steady village buys an
  era-2 landmark by week 104 under either price, so a pace review
  of a premium target is unmeasured, not measured-safe.

**Verdict (proposal only, default off, the Mayor's call):** era 2 does
not change the valve/rate-down/trigger conclusions — keep the
declared 600-at-26 pace rule and the iteration-20 response menu.
If an era-2 catalogue is adopted, unlock it at the first landmark
(not immediately, which cannibalises the first landmark in thin
villages; not at all-landmarks, which thin villages never reach),
at mirror prices (premium mainly delays rich villages' era-2
landmarks and creates a pile), and charter it honestly as
breadth bought partly with subsequent-landmark pace in
steady/borderline villages. Two follow-ons are priced but not
solved here: protecting later landmarks from era-2 diversion
(e.g. gating era-2 majors, or a fund top-up reserve — both
untested), and the next sink after era 2 for busy villages
(exhaustion ~week 121–127 at 156-week horizon). Judge the valve
with era 2 on by landmark + era-access, not built count alone.
None of this is adopted by the prototype; era 2 defaults off.

**Caveats:** same assumption table as above; the 12-build era-2
catalogue, its branch/tier mix and mirror prices are invented for
this exercise (a deeper era 2, e.g. a full 24-build mirror, would
postpone exhaustion further and divert more top-up; a shallower
one less of both); gathering taste is the largest-affordable
policy throughout, so the breadth-for-landmarks trade is partly
that policy's, not a law — a gathering that names era-2 items only
after era-1 landmarks would land nearer the all-landmarks row;
fund target naming (least-built branch, era-1 before era-2) decides
which landmarks era 2 competes with; residents stop joining after
week 40, so 104/156-week villages are 7-resident villages earning
at year-1 rates; spend-RNG divergence after balances differ makes
pairing exact for earning, approximate thereafter; graphical toy
untouched and not a sizing instrument here. Untested: era 2 under
the credit-cap defence / discretionary band / repeatable lines /
same-gathering extras / reserve floor (code composes, numbers
don't exist), a pace review whose target is a premium era-2
landmark, era-3/repeatable sinks past combined exhaustion, and
gathering preference between era-1 completion and era-2 breadth.
Tests: 154 pass (68 engine + 5 simulation + 34 graphical + 47
balance), including 5 new ones (era-2 structure/slots/deterministic
totals, default identity + inertness, unlock gating + fund
continuation, unlock-timing bounds, premium repricing).

## Iteration 24 — 24 Dec 2026: pace review of a premium era-2 landmark target

**Implementation:** proposal only, defaults unchanged/off everywhere.
Three opt-in knobs in `balance-runs.js`, all excluded from the RNG
seed hash: `landmarkFundReleaseBelowMode: 'target-quarter'` (review
threshold = a quarter of the *current* target's cost — 600 at a
2,400 era-1/mirror target, seed-for-seed identical to the declared
fixed trigger; 900 at a 3,600 premium era-2 target; composition with
the discretionary band rejected), `landmarkFundTargetPreference:
'era1-first'|'era2-first'` (sensitivity naming: restrict the fund's
target pool to that era's unbuilt landmarks while any are available,
least-built branch within the era; default `'least-built'` is the
declared rule), and `era2PremiumLandmarkOnly` (era-2 landmarks at
3,600, other era-2 tiers at mirror prices, isolating the target's
price from the full premium era). Every review week is now also
recorded (`landmarkFund.releaseValve.reviewLog`: target id/era/cost/
age, fund before any response, effective threshold, eligible,
triggered — recording only, valve or not), which is what makes a
premium-target review countable at all. Four ablations registered
for future full runs (catalogue+fund+valve+era-2-premium+
target-quarter, four villages; `balance-results.json` not
regenerated). `graphical-simulation.html` and `xp-engine.js`
untouched.

**Hypothesis:** the declared trigger — fund below 600 at week 26 —
is a quarter of a 2,400 target but only a sixth of a 3,600 premium
target, so it should under-fire (never/spuriously late) for premium
targets, leaving thin villages sequestered toward a horizon the
pace cannot reach; rescaling the threshold to a quarter of the
target (900, pace cutoff 23.08 → 34.62 Timber/week) should restore
the iteration-18/20 behaviour.

**Method:** paired seeds, 1,000 seeds × 156 weeks (52/104 read off
the same runs), catalogue + fund every-4th throughout, two arms.
(1) *Naturalistic:* era 2 unlocks at the first landmark as declared
(iteration 23), era-2 off vs mirror vs full premium, policies strict
/ valve-fixed / valve-target-quarter / rate-down-fixed /
rate-down-target-quarter, villages steady/quiet/random/smart
(proportional duplicates fixed except under premium, so those cells
were not re-run). (2) *Controlled declared-target:* era 2 immediate
+ target preference, so the week-26 review's target is known — era-1
landmark (2,400) vs era-2 mirror landmark (2,400) vs era-2 premium
landmark (3,600, landmark-only premium) — same policies, plus the
borderline sensitivity village (steady, Civic −10 points, iteration
22). The controlled arm is a declared-target sensitivity, not the
natural unlock path; it exists because arm 1 (below) almost never
presents an eligible premium target to review. Sensitivity: a
pace-equivalent rescaling, threshold 900 at review week 39 (same
23.08/week cutoff, iteration 21's diagonal), controlled premium
only. Paired Δ CI is ±1.96·SE of the per-seed difference. Baseline
reproduces iterations 18/23 exactly (era-2-off valve week-26 fire
99.6/81.5/0.5/0% quiet/random/steady/smart, built52
11.37/12.34/13.35/15.41; mirror-valve built104 within 0.01 of
iteration 23 in every village). Era-1-first and era-2-mirror-first
controlled rows are identical in every village and policy — at equal
price the target's era is irrelevant, so every controlled difference
below is price, not era. Earning paired Δs are spend-RNG divergence
noise only (largest: quiet valve-prop vs strict −11 ± 42 Timber over
156 weeks).

Naturalistic premium reviews (1,000 villages × 3 review weeks,
strict fund; valve/rate rows differ by ≤3 reviews):

| Village | Premium-target reviews | Eligible (age ≥25, fund >0) | Eligible fund <600 / 600–825 / ≥900 | Triggered fixed / target-quarter |
|---|---|---|---|---|
| Steady | 719 | 95 | 0 / 3 / 92 | 0 / 3 (per 1,000 villages, 156 wks) |
| Quiet | 0 | 0 | — | 0 / 0 |
| Random | 22 | 2 | 0 / 0 / 2 | 0 / 0 |
| Smart | 1,413 | 36 | 0 / 0 / 36 | 0 / 0 |

Controlled week-26 review (fund is a pure pace reading — identical
across era-1/mirror/premium targets on paired seeds except smart,
where a mirror landmark is sometimes already bought):

| Village | Fund@26 mean (pace/wk) | Fund <600 / 600–825 / ≥900 | Fire% fixed 600 | Fire% target-quarter 900 | Strict premium bought by wk104 (median first) |
|---|---|---|---|---|---|
| Quiet | 362 (13.9) | 99.6 / 0.4 / 0% | 99.6 | 100 | 0% (wk144, 91.9% by 156) |
| Random | 479 (18.4) | 81.5 / 18.5 / 0% | 81.5 | 100 | 10.8% (wk116, 100% by 156) |
| Borderline | 626 (24.1) | 18.6 / 81.3 / 0.1% | 18.6 | 99.9 | 96.5% (wk94) |
| Steady | 752 (28.9) | 0.5 / 92.3 / 7.2% | 0.5 | 92.8 | 100% (wk83) |
| Smart | 1,339 (51.5) | 0 / 0 / 100% | 0 | 0 | 100% (wk53) |

Controlled premium target, outcomes (built52 / built104 / premium
bought% by 104 / built156 / premium landmarks mean by 156):

| Village / policy | Strict | Valve fixed | Valve target-quarter | Rate-down fixed | Rate-down target-quarter |
|---|---|---|---|---|---|
| Steady | 13.54 / 26.91 / 100 / 32.41 / 2.00 | 13.55 / 26.92 / 99.7 / 32.41 / 2.00 | 14.94 / 27.83 / 53.0 / 32.95 / 1.00 | 13.54 / 26.91 / 99.9 / 32.41 / 2.00 | 13.82 / 27.26 / 99.5 / 32.40 / 1.97 |
| Borderline | 12.95 / 25.63 / 96.5 / 31.74 / 1.80 | 13.16 / 25.82 / 79.4 / 31.77 / 1.69 | 14.16 / 27.20 / 0.3 / 32.22 / 0.36 | 12.98 / 25.65 / 83.9 / 31.74 / 1.80 | 13.24 / 25.95 / 52.6 / 31.74 / 1.76 |
| Random | 11.69 / 23.29 / 10.8 / 29.62 / 1.00 | 12.53 / 24.33 / 5.7 / 30.36 / 0.65 | 12.78 / 25.74 / 0 / 31.05 / 0.02 | 11.90 / 23.48 / 6.1 / 29.80 / 1.00 | 11.97 / 23.60 / 0.7 / 29.84 / 1.00 |
| Quiet | 10.43 / 21.15 / 0 / 27.02 / 0.92 | 11.49 / 22.86 / 0 / 28.89 / 0.01 | 11.49 / 23.28 / 0 / 29.78 / 0.00 | 10.75 / 21.50 / 0 / 27.31 / 0.60 | 10.75 / 21.50 / 0 / 27.31 / 0.60 |
| Smart | 16.03 / 29.95 / 100 / 35.92 / 3.00 | identical | identical | identical | identical |

Reading:

- **Naturally, the premium pace review almost never happens — and
  the blocker is the named-target guard and timing, not the 600
  threshold.** Over 156 weeks the fixed trigger fires on a premium
  target zero times in every village, but so, nearly, does the
  rescaled one (3 releases per 1,000 steady villages; zero
  elsewhere; outcomes identical to 2dp). Premium targets are named
  late (after era-1 landmarks, least-built naming) and renamed
  often, so 87% of steady and 97% of smart premium reviews are
  guard-blocked (target age <25 weeks; median age 7 steady at week
  130, 4–16 smart), and the few eligible ones are old targets with
  fund ≥900 in 92/95 steady, 36/36 smart, 2/2 random cases — a
  village that has held a premium target for half a year at these
  paces is already past even the rescaled threshold. Quiet never
  names a premium target at a review at all. So iteration 23's
  "unmeasured, not measured-safe" resolves, on the natural path,
  to *structurally inert*: neither trigger misfires there because
  neither is ever really asked. Any charter worry about premium
  targets must be about a village that *declares* one early — the
  controlled arm.
- **Controlled, the fixed trigger under-fires exactly as the
  arithmetic says — and the under-firing is mostly benign, because
  the quarter-rule's earmark-alone horizon ignores the free-Timber
  top-up.** At week 26 the 600–825 band (below a quarter of 3,600,
  above the fixed trigger) holds 92.3% of steady, 81.3% of
  borderline and 18.5% of random villages. Their earmark-alone
  horizons to 3,600 are 124/150/196 weeks, yet under the strict
  fund (and valve-fixed, which fires 0.5/18.6/81.5% at week 26)
  steady buys the premium landmark in 100% of villages by week 104
  (median 83; fund 752 + free 304 at week 26, total already 29% of
  the price), borderline 96.5% (median 94), random 100% by 156
  (median 116). The fixed 600 keeps the pace cutoff (23.08/week) in
  the measured gap between random (18.4) and borderline/steady
  (24.1/28.9) from iteration 21 — it is a pace rule that happens
  to be a quarter at 2,400, and as a pace rule it does not misfire
  at 3,600: the villages it spares are the ones that deliver.
  Where it does fire (quiet 99.6%, random 81.5%) the pace is
  genuinely slow (earmark horizon 259/196 weeks) — no spurious
  fires measured.
- **Rescaling the threshold to target-quarter at week 26 does not
  fix the under-firing; it repeals the fund for premium targets in
  exactly the villages that were delivering.** The 900 threshold
  raises the pace cutoff to 34.62/week, above steady pace, so
  valve-target-quarter fires at week 26 in 92.8% of steady and
  99.9% of borderline villages (100% random/quiet; smart still 0 —
  its pace clears even 34.62). Paired vs valve-fixed: steady
  built52 +1.39 ± 0.08 but premium-by-104 99.7% → 53.0% and premium
  landmarks by 156 2.00 → 1.00 (−1.00 ± 0.03; total landmarks rise
  2.46 → 3.01 because cheaper era-1 landmarks substitute — breadth
  and count up, the named premium goal abandoned); borderline
  premium-by-104 79.4% → 0.3%, by 156 1.69 → 0.36; random
  premium-by-156 0.65 → 0.02, and because a released fund rebuilds
  to still below 900 by the next review it fires again (2.91
  releases/village over 156 weeks random, 3.00 quiet — every year),
  so the premium landmark is not delayed but permanently
  un-savable under the rescaled valve. Quiet is the one village
  where rescaling is a pure gain on its own terms (built156
  +0.89 ± 0.06 vs valve-fixed, spent +799 ± 53, end pile
  1,701 → 899 — the fixed valve leaves a sequestered residue the
  rescaled one spends; premium was already abandoned under both).
- **Rate-down vs valve ranking does not change; if anything it
  strengthens, and rate-down is the only response under which a
  rescaled trigger is survivable.** Under target-quarter, rate-down
  preserves the premium horizon the valve destroys (premium by 156:
  steady 1.97 vs valve 1.00, borderline 1.76 vs 0.36, random 1.00
  vs 0.02, quiet 0.60 vs 0.00) at built156 cost −0.55/−0.48/−1.21/
  −2.47 — iteration 20's middle commitment, same shape, larger
  stakes. Rate-down-target-quarter vs rate-down-fixed is a small,
  real trade: steady built104 +0.36 ± 0.14, premium-by-104
  99.9% → 99.5%, by 156 2.00 → 1.97; borderline built104
  +0.31 ± 0.13 but premium-by-104 83.9% → 52.6% (delay, recovered
  by 156: 1.76 vs 1.80); random built104 +0.12 ± 0.07,
  premium-by-104 6.1% → 0.7%, by 156 unchanged 1.00; quiet
  identical (it already fired). So even the gentle response pays
  a premium-delay price for the rescaled trigger in borderline
  villages, for a breadth gain the fixed trigger mostly already
  delivers.
- **If the quarter-of-target reading is wanted, rescale the timing
  with the threshold, not the threshold alone.** Sensitivity:
  900 at review week 39 (the pace-equivalent of 600 at 26,
  iteration 21) on the controlled premium target fires 0% steady,
  3% borderline, 69% random, 100% quiet at the first review, and
  outcomes sit between strict and valve-fixed (premium by 156:
  steady 2.00, borderline 1.79 valve / 1.80 rate-down, random 0.69
  / 1.00, quiet 0.00 / 0.77; built104 within 0.01–0.25 of strict
  except quiet/random breadth gains). That is the declared pace
  rule wearing quarter-of-target clothes: same 23.08/week cutoff,
  judged later. It is measured here only as a global week/threshold
  sensitivity on an all-premium target path; a per-target review
  week (26 for 2,400 targets, 39 for 3,600) is unimplemented.

**Verdict (proposal only, default off, the Mayor's call):** do not
rescale the threshold to a quarter of the target at week 26. The
declared 600-at-26 trigger does not misfire for premium era-2
landmarks: on the natural unlock path it is structurally inert
(guard + late naming; eligible premium funds are ≥900 anyway, and
target-quarter changes three releases per thousand steady villages
over three years), and for a village that declares a premium target
early it under-fires only in the arithmetic sense — the villages in
the 600–825 band (steady/borderline) deliver the premium landmark
by week 104 in 96–100% of strict-fund villages via the free-Timber
top-up, while the villages it releases (quiet/random) are genuinely
too slow. Charter the trigger as the pace rule iteration 21
identified (below ~23 Timber/week at half a year), explicitly
*not* as a quarter-of-target rule, so a pricier landmark does not
silently raise the cutoff above steady pace. If a quarter-of-target
reading is preferred for legibility, pair it with a proportionally
later review (900 at week 39 measured: premium preserved, breadth
between strict and valve) — never 900 at week 26 with a full-release
valve, which makes the premium landmark permanently un-savable in
random/quiet villages (releases every year) and halves it in
steady. The iteration-20 response menu is unchanged: full release
for breadth, rate-down for the middle commitment — under a premium
target rate-down's horizon advantage over the valve grows, it does
not shrink. None of this is adopted by the prototype; the threshold
defaults to fixed 600, target preference to least-built, and
premium-landmark-only off everywhere.

**Caveats:** same assumption table as above; the controlled arm's
immediate unlock + era-first naming is a declared-target sensitivity
(a real gathering naming a premium landmark in week 1, before any
era-1 landmark, is a preference this model cannot price — era-1 vs
era-2-mirror identity shows only that price, not era, drives the
differences); naturalistic premium is full-premium pricing while
controlled premium is landmark-only, so cross-arm premium numbers
are not directly comparable; the borderline village is the
iteration-22 calibrated sensitivity; 900-at-39 is a global
sensitivity, not a per-target review week, and its guard scales
with the week (age ≥38) as in iteration 21; partial-half and the
discretionary band under a premium target are untested (band +
target-quarter composition is rejected in code); a premium target
declared mid-saving-cycle (renaming an existing fund to a pricier
landmark) is untested; spend-RNG divergence after balances differ
makes pairing exact for earning, approximate thereafter; graphical
toy untouched and not a sizing instrument here. Untested:
per-target review week, premium target under band/partial-half/
reserve floor/repeatable lines/same-gathering extras, renaming to a
premium target mid-cycle, and any era-3 catalogue. Tests: 159 pass
(68 engine + 5 simulation + 34 graphical + 52 balance), including 5
new ones (deterministic threshold-scaling arithmetic, default +
2,400-target identity + inertness + validation, declared premium
target fixed-vs-rescaled + rate-down + paired fund@26 identity,
landmark-only premium pricing + target preference, natural-unlock
guard-blocked premium reviews).

## Iteration 25 — 24 Dec 2026: per-target review week (quarter-of-target at the pace-equivalent week)

**Implementation:** proposal only, defaults unchanged/off everywhere.
One opt-in knob in `balance-runs.js`, excluded from the RNG seed
hash: `landmarkFundPerTargetReviewWeek`. On, the calendar review
week *and* the threshold scale with the current fund target's price
relative to the 2,400 landmark the declared trigger was calibrated
on (`paceReviewSchedule`): 26wk/600 at 2,400 — identical to the
declared trigger — and 39wk/900 at a 3,600 premium target, so the
threshold stays a quarter of the target while the pace cutoff stays
23.08 Timber/week. The named-target guard scales with the week
(age ≥25 at 2,400, ≥38 at 3,600; the naming deadline is week 1 of
the review year either way). The review is still once per calendar
year, in the week-of-year the *current* target's price implies, so
renaming across the boundary can skip a year's review (premium
bought after week 26, cheaper target named) or add a guard-blocked
log entry (cheaper target reviewed at 26, premium named before 39 —
age <38, cannot trigger; at most one triggered review per year
still holds). A week-39 release pauses earmarking for 13 weeks, not
26; a week-39 rate-down likewise steps the rate for 13 weeks.
Composition with the discretionary band is rejected. Four ablations
registered for future full runs (catalogue+fund+valve+era-2-premium+
per-target, four villages; `balance-results.json` not regenerated).
`graphical-simulation.html` and `xp-engine.js` untouched. Default
off is seed-identical to the pre-iteration code (hash of outcomes,
catalogue logs, review logs and weekly fund state over 5 configs ×
50 seeds unchanged by the edit), and at a 2,400 target the variant
replays the declared trigger seed for seed (tested, valve and
rate-down).

**Hypothesis:** iteration 24's last untested corner. Rescaling the
threshold alone to a quarter of a premium target at week 26 repeals
the fund (pace cutoff 23.08 → 34.62/week); judging the same quarter
at the pace-equivalent week (900 at week 39, measured there only as
a global sensitivity) should preserve the premium horizon while
keeping the quarter-of-target reading — and generalising it
per-target should leave 2,400-target villages exactly as declared.

**Method:** paired seeds, 1,000 seeds × 156 weeks (52/104 read off
the same runs), catalogue + fund every-4th throughout, two arms as
iteration 24. (1) *Controlled declared-target:* era 2 immediate +
era2-first naming + premium-landmark-only, villages quiet / random /
borderline (steady, Civic −10 points) / steady / smart (smart 250
seeds — every policy was identical there in iteration 24, and is
again), policies strict / valve-fixed (600@26) / valve-target-
quarter (900@26) / valve-per-target (900@39 premium, 600@26
otherwise) / rate-down-fixed / rate-down-per-target; plus the
global 900@39 sensitivity on 250 seeds/village for identity
checking. (2) *Naturalistic:* era 2 unlocks at the first landmark,
full premium, least-built naming, quiet/random/steady/smart,
policies strict / valve-fixed / valve-per-target / rate-down-
per-target. Paired Δ CI is ±1.96·SE of the per-seed difference.
Baseline reproduces iteration 24 exactly (controlled strict/valve-
fixed/valve-target-quarter built and premium numbers identical to
the published table in every village, e.g. steady strict
13.54/26.91/100%/32.41/2.00 and valve-target-quarter
14.94/27.83/53.0%/32.95/1.00; naturalistic strict premium reviews
719/95 eligible steady, 22/2 random, 1,413/36 smart, 0 quiet).
Earning paired Δs are spend-RNG divergence noise only (largest:
random valve-per-target vs strict +45 Timber over 156 weeks).

Controlled premium target, first review (fund is a pure pace
reading; per-target judges it 13 weeks later):

| Village | Fund@26 → fund@39 mean | Fire% fixed 600@26 | Fire% target-quarter 900@26 | Fire% per-target 900@39 | Pace events/156wk fixed → per-target |
|---|---|---|---|---|---|
| Quiet | 362 → 593 | 99.6 | 100 | 99.7 | 1.96 → 2.36 |
| Random | 479 → 801 | 81.5 | 100 | 69.0 | 0.91 → 0.78 |
| Borderline | 626 → 1,030 | 18.6 | 99.9 | 3.0 | 0.19 → 0.03 |
| Steady | 752 → 1,224 | 0.5 | 92.8 | 0.0 | 0.01 → 0.00 |
| Smart (250) | 1,341 → 2,027 | 0 | 0 | 0 | 0 → 0 |

Controlled premium target, outcomes (built52 / built104 / premium
bought% by 104 / built156 / premium landmarks mean by 156):

| Village / policy | Strict | Valve fixed | Valve target-quarter | Valve per-target | Rate-down fixed | Rate-down per-target |
|---|---|---|---|---|---|---|
| Steady | 13.54 / 26.91 / 100 / 32.41 / 2.00 | 13.55 / 26.92 / 99.7 / 32.41 / 2.00 | 14.94 / 27.83 / 53.0 / 32.95 / 1.00 | 13.54 / 26.91 / 100 / 32.41 / 2.00 | 13.54 / 26.91 / 99.9 / 32.41 / 2.00 | 13.54 / 26.91 / 100 / 32.41 / 2.00 |
| Borderline | 12.95 / 25.63 / 96.5 / 31.74 / 1.80 | 13.16 / 25.82 / 79.4 / 31.77 / 1.69 | 14.16 / 27.20 / 0.3 / 32.22 / 0.36 | 12.98 / 25.64 / 94.1 / 31.75 / 1.79 | 12.98 / 25.65 / 83.9 / 31.74 / 1.80 | 12.95 / 25.63 / 95.7 / 31.75 / 1.80 |
| Random | 11.69 / 23.29 / 10.8 / 29.62 / 1.00 | 12.53 / 24.33 / 5.7 / 30.36 / 0.65 | 12.78 / 25.74 / 0 / 31.05 / 0.02 | 12.34 / 24.04 / 8.0 / 30.31 / 0.69 | 11.90 / 23.48 / 6.1 / 29.80 / 1.00 | 11.73 / 23.27 / 8.5 / 29.73 / 1.00 |
| Quiet | 10.43 / 21.15 / 0 / 27.02 / 0.92 | 11.49 / 22.86 / 0 / 28.89 / 0.01 | 11.49 / 23.28 / 0 / 29.78 / 0.00 | 11.34 / 22.81 / 0 / 29.32 / 0.00 | 10.75 / 21.50 / 0 / 27.31 / 0.60 | 10.59 / 21.41 / 0 / 27.20 / 0.77 |
| Smart (250) | 16.03 / 29.95 / 100 / 35.92 / 3.00 | identical | identical | identical | identical | identical |

Naturalistic premium reviews (1,000 villages × 156 weeks, valve
policies; per-target logs a second, guard-blocked entry in years
where the target crosses from era-1 at week 26 to premium by
week 39, which inflates its review count without adding eligible
reviews):

| Village | Premium reviews fixed → per-target | Eligible fixed → per-target | Triggered | Outcomes per-target vs fixed |
|---|---|---|---|---|
| Steady | 718 → 1,019 | 94 → 93 | 0 → 0 | identical 1,000/1,000 seeds |
| Quiet | 0 → 0 | 0 → 0 | 0 → 0 | identical 1,000/1,000 |
| Random | 11 → 19 | 1 → 1 | 0 → 0 | identical 1,000/1,000 |
| Smart | 1,413 → 1,988 | 36 → 32 | 0 → 0 | identical 1,000/1,000 |

Reading:

- **Per-target does what iteration 24's global sensitivity
  promised, and is slightly more permissive than the fixed trigger
  it would replace.** First-review fire rates fall *below* fixed in
  every delivering village (borderline 18.6% → 3.0%, random
  81.5% → 69.0%, steady 0.5% → 0.0% — zero firings in 1,000 steady
  villages over 156 weeks, outcomes strict-identical) despite the
  identical 23.08/week pace cutoff: earmark pace rises within the
  year as residents join (weeks 14/27/40) and the bundle pool
  deepens, so a village pacing under the cutoff in weeks 1–26 is
  often over it by week 39. Premium delivery follows: borderline
  premium-by-104 79.4% (fixed) → 94.1% (per-target), within 2.4
  points of strict's 96.5%; random 5.7% → 8.0% (strict 10.8%),
  premium by 156 0.65 → 0.69. Against target-quarter@26 the
  contrast is iteration 24's repeal undone: paired valve-per-target
  minus valve-target-quarter premium-by-104 is +93.8 points
  borderline, +47.0 steady, +8.0 random, at built104 cost
  −1.55 ± 0.15 / −0.92 ± 0.15 / −1.70 ± 0.18 — that built count was
  the released fund being spent, not a gain. On the 250-seed subset
  per-target is metric-identical to the global 900@39 sensitivity
  in every village (targets stay premium at reviews on the
  controlled path); per-target is that sensitivity made safe for
  2,400 targets, which it leaves exactly as declared.
- **The cost is later, weaker intervention for genuinely slow
  villages — breadth arrives later, and quiet releases more
  often.** Paired valve-per-target minus valve-fixed: built52
  −0.14 ± 0.11 quiet, −0.19 ± 0.09 random, −0.18 ± 0.05
  borderline; built104 −0.05/−0.29/−0.17. Quiet, which fires under
  every trigger, ends ahead on breadth by 156 (built156
  +0.43 ± 0.08 vs fixed, end pile −369 ± 72) because a week-39
  release pauses earmarking for only 13 weeks and the 900
  threshold is easier to stay under — pace events 2.36 vs fixed
  1.96 vs target-quarter 3.00, premium abandoned under all three
  (0.00–0.01 by 156). So per-target sits between fixed and
  target-quarter for quiet breadth (built156 29.32 vs 28.89 /
  29.78) while sitting at-or-above fixed for premium preservation
  everywhere else. There is no village where per-target is the
  worst of the three on either axis.
- **Rate-down per-target is the gentlest combination measured.**
  It fires at the per-target rates (3.0% borderline, 69.0% random,
  99.7% quiet, 0% steady) but only steps the rate, for 13 weeks:
  borderline premium-by-104 95.7% (rate-down-fixed 83.9%, strict
  96.5%) at built104 −0.01 ± 0.06 vs rate-down-fixed; random
  premium-by-104 8.5% and 1.00 premium by 156 (full strict
  horizon) at built156 −0.07 ± 0.06; quiet premium by 156
  0.77 vs rate-down-fixed 0.60 — the only policy besides strict
  (0.92) that keeps a quiet premium landmark mostly alive — at
  built156 −0.11 ± 0.06. Iteration 20's ranking survives again:
  full release for breadth, rate-down for commitment, and
  per-target timing softens both.
- **Naturally, per-target is exactly as inert as fixed — outcome-
  identical in 1,000/1,000 seeds in every village.** Premium
  targets are still named late and renamed often; eligible premium
  reviews barely move (steady 94 → 93, smart 36 → 32 per 1,000
  villages over 156 weeks) and triggered premium reviews stay at
  zero. The only visible change is bookkeeping: review-log entries
  rise (steady 718 → 1,019, smart 1,413 → 1,988) because a year
  whose target crosses era-1 → premium between weeks 26 and 39 now
  logs both dates, the second always guard-blocked. Anyone counting
  reviews from the log must count eligible ones, or per-target will
  look busier than it is.

**Verdict (proposal only, default off, the Mayor's call):** if the
quarter-of-target reading is wanted for legibility, per-target
review week is its correct form — 26wk/600 at 2,400, 39wk/900 at
3,600 — and this closes iteration 24's untested corner in its
favour: it preserves the premium horizon at least as well as the
fixed 600@26 trigger (better in borderline/random, strict-identical
in steady), never repeals the fund the way 900@26 does, and is
outcome-identical to fixed on the natural unlock path. It is not
strictly better than fixed: intervention for genuinely slow
villages comes 13 weeks later and breadth with it (built52
−0.14…−0.19), quiet villages release more often (2.36 vs 1.96
events/156wk), and the calendar anchoring has two bookkeeping
edges (skipped review year on a premium→cheaper rename after week
26; double-logged guard-blocked entry on a cheaper→premium rename
before week 39). So the choice is legibility vs simplicity: charter
600@26 as the pace rule (iteration 24's recommendation) if the
pace reading is acceptable; charter per-target if "below a quarter
of the target" is the sentence the village should be able to say —
never 900@26. Either way the response menu is unchanged, and
rate-down + per-target is the gentlest pairing measured. None of
this is adopted by the prototype; per-target defaults off
everywhere.

**Caveats:** same assumption table as above; controlled arm is the
declared-target sensitivity (immediate unlock + era2-first naming),
naturalistic arm is full-premium pricing while controlled is
landmark-only, so cross-arm premium numbers are not directly
comparable; smart controlled is 250 seeds (all policies identical,
as at 1,000 in iteration 24) and the global-900@39 identity check
is 250 seeds/village, metric-identity not log-identity; the
within-year pace rise that makes per-target fire less than fixed
depends on the modelled resident growth (4→7, joins at weeks
14/27/40) — a village at constant size would fire at closer to the
fixed rate; a premium target declared mid-saving-cycle by renaming
an existing fund (rather than named from week 1 or reached
naturally) is still untested, as are per-target under the
discretionary band (composition rejected), partial-half, reserve
floor, repeatable lines and same-gathering extras; spend-RNG
divergence after balances differ makes pairing exact for earning,
approximate thereafter; graphical toy untouched and not a sizing
instrument here. Untested: renaming to a premium target mid-cycle,
per-target under band/partial-half/reserve floor, a target price
other than 2,400/3,600 (the schedule formula generalises, the
measurement does not), and any era-3 catalogue. Tests: 163 pass
(68 engine + 5 simulation + 34 graphical + 56 balance), including 4
new ones (deterministic schedule arithmetic, default-off +
2,400-target identity + band rejection, declared premium target
judged at week 39 valve/rate-down/strict-logged, natural-unlock
guard-blocked at the scaled week).

## Iteration 26 — 24 Dec 2026: mid-cycle rename to a premium target

**Implementation:** proposal only, defaults unchanged/off everywhere.
Two opt-in knobs in `balance-runs.js`, both excluded from the RNG
seed hash: `landmarkFundRenameToPremiumWeek` (null = off) and
`landmarkFundRenameResetsGuard` (default true). At the start of the
declared rename week, if the fund's current target is cheaper than
an available unbuilt era-2 landmark, the fund is renamed to that
premium landmark (least-built branch among era-2 landmarks); fund
balance, bundle counter, earmark rate and any pause carry over
unchanged, and the attempt is logged (`landmarkFund.rename.log`)
whether or not it applied. With `landmarkFundRenameResetsGuard`
true — the literal reading of the named-target guard — the renamed
target counts as named at the rename week; false is the
guard-preserved sensitivity, where the clock follows the saving
cycle and the rename does not reset it. After the renamed target
is bought, naming returns to `landmarkFundTargetPreference` as
usual. Composition with the discretionary band is rejected. Eight
ablations registered for future full runs (rename at week 14,
valve fixed and per-target, four villages;
`balance-results.json` not regenerated).
`graphical-simulation.html` and `xp-engine.js` untouched. Default
off is seed-identical to the pre-iteration code (hash of outcomes,
catalogue logs, review logs and weekly fund state over 5 configs ×
50 seeds unchanged by the edit).

**Hypothesis:** iterations 24–25 measured a premium target named
from week 1 or reached naturally; a fund renamed to a premium
landmark mid-saving-cycle is the remaining corner. The guard is
the crux: if renaming resets the named-target clock, a rename
after week 1 of a review year evades that year's review under
both the fixed 600@26 trigger (age at week 26 < 25) and the
per-target 900@39 trigger (age at week 39 < 38) — the naming
deadline is week 1 either way — so the fixed-vs-per-target choice
would be moot for a renamed fund, and only a guard that follows
the saving cycle would let either trigger judge the new, pricier
commitment.

**Method:** paired seeds, 1,000 seeds × 156 weeks (52/104 read off
the same runs), catalogue + fund every-4th throughout, controlled
declared-target arm as iterations 24–25 but with the rename as the
event: era 2 immediate + premium-landmark-only + era1-first
naming, so the fund saves toward a 2,400 era-1 landmark and is
renamed at week 14 (quarter-year gathering) to a 3,600 premium
era-2 landmark, fund carried over; after that premium landmark is
bought, era1-first naming resumes, so exactly one saving cycle is
premium (smart villages exhaust era 1 and buy further premium
landmarks late). Villages quiet / random / borderline (steady,
Civic −10 points) / steady / smart (250 seeds). Policies under
the literal guard (rename resets it): strict / valve-fixed
(600@26) / valve-per-target (900@39 premium, 600@26 otherwise) /
rate-down-fixed / rate-down-per-target. Controls: no-rename
strict / valve-fixed / rate-down-fixed (era1-first throughout).
Sensitivity arm: guard-preserved rename under the same four
valve/rate-down policies. Timing sensitivity: rename at week 27
(just after the fixed review of the cheaper target), strict /
valve-fixed / valve-per-target, 250 seeds/village. Paired Δ CI is
±1.96·SE of the per-seed difference. The rename applied in 100%
of villages in every arm. Baseline reproduces iterations 24–25:
no-rename and guard-preserved first-review fire rates are
99.6/81.5/18.6/0.5% quiet/random/borderline/steady fixed and
99.7/69.0/3.0/0% per-target, exactly as published. Earning paired
Δs are spend-RNG divergence noise only (largest headline
comparison: steady rename-valve vs no-rename-valve −39 ± 37 Timber
over 156 weeks).

Rename and first review (fund means; fire% is the first review
triggering under each reading — the renamed fund itself never
triggers in year 1 under the literal guard):

| Village | Fund@14 rename | Fund@26 | Fund@39 | Fire% fixed, no-rename / guard-preserved | Fire% per-target, guard-preserved | Fire% rename, literal guard (either schedule) | Premium reviews triggered /156wk, rename valve |
|---|---|---|---|---|---|---|---|
| Quiet | 153 | 362 | 593 | 99.6 | 99.7 | 0 | 0 |
| Random | 199 | 479 | 801 | 81.5 | 69.0 | 0 | 0 |
| Borderline | 278 | 626 | 1,030 | 18.6 | 3.0 | 0 | 0 |
| Steady | 345 | 752 | 1,224 | 0.5 | 0.0 | 0 | 0 |
| Smart (250) | 656 | 1,341 | 2,028 | 0 | 0 | 0 | 0 |

Outcomes (built52 / built104 / built156 / premium bought% by 104 /
premium landmarks mean by 156). "Rename, literal guard" is one
column because strict, valve-fixed, valve-per-target,
rate-down-fixed and rate-down-per-target are outcome-identical
there (see below):

| Village | Rename, literal guard (all 5 policies) | No-rename strict | No-rename valve | Guard-preserved valve fixed | Guard-preserved valve per-target | Guard-preserved rate-down fixed | Guard-preserved rate-down per-target |
|---|---|---|---|---|---|---|---|
| Quiet | 10.43 / 21.15 / 27.02 / 0 / 0.92 | 10.43 / 21.32 / 27.30 / 0 / 0.00 | 11.49 / 22.86 / 28.97 / 0 / 0.00 | 11.49 / 22.86 / 28.89 / 0 / 0.01 | 11.34 / 22.81 / 29.32 / 0 / 0.00 | 10.75 / 21.50 / 27.31 / 0 / 0.60 | 10.59 / 21.41 / 27.20 / 0 / 0.77 |
| Random | 11.69 / 23.29 / 29.66 / 10.8 / 1.00 | 11.69 / 23.59 / 29.96 / 0 / 0.00 | 12.53 / 24.40 / 30.66 / 0 / 0.00 | 12.53 / 24.33 / 30.41 / 5.7 / 0.65 | 12.34 / 24.04 / 30.35 / 8.0 / 0.69 | 11.90 / 23.48 / 29.84 / 6.1 / 1.00 | 11.73 / 23.27 / 29.77 / 8.5 / 1.00 |
| Borderline | 12.95 / 25.63 / 32.07 / 96.5 / 1.00 | 12.98 / 25.77 / 32.68 / 0 / 0.00 | 13.18 / 25.91 / 32.65 / 0 / 0.00 | 13.16 / 25.82 / 32.07 / 79.4 / 1.00 | 12.98 / 25.64 / 32.07 / 94.1 / 1.00 | 12.98 / 25.65 / 32.07 / 83.9 / 1.00 | 12.95 / 25.63 / 32.07 / 95.7 / 1.00 |
| Steady | 13.54 / 26.91 / 33.19 / 100 / 1.00 | 13.66 / 27.25 / 33.20 / 0 / 0.30 | 13.68 / 27.25 / 33.20 / 0 / 0.30 | 13.55 / 26.92 / 33.19 / 99.7 / 1.00 | 13.54 / 26.91 / 33.19 / 100 / 1.00 | 13.54 / 26.91 / 33.20 / 99.9 / 1.00 | 13.54 / 26.91 / 33.19 / 100 / 1.00 |
| Smart (250) | 16.27 / 30.78 / 35.87 / 100 / 3.00 | 16.36 / 30.79 / 35.89 / 85.2 / 3.00 | 16.36 / 30.79 / 35.89 / 85.2 / 3.00 | identical to rename | identical | identical | identical |

Rename-at-week-27 sensitivity (250 seeds/village, literal guard;
the cheaper target is judged at week 26 before the rename):

| Village | Triggers/156wk valve-fixed → per-target | Built156 strict / valve-fixed / per-target | Premium by 156 strict / valve-fixed / per-target |
|---|---|---|---|
| Quiet | 1.96 → 2.35 | 27.00 / 28.90 / 29.30 | 0.92 / 0.01 / 0.01 |
| Random | 0.93 → 0.93 | 29.72 / 30.46 / 30.46 | 1.00 / 0.68 / 0.68 |
| Borderline | 0.20 → 0.20 | 32.06 / 32.08 / 32.08 | 1.00 / 1.00 / 1.00 |
| Steady | 0.01 → 0.01 | 33.23 / 33.24 / 33.24 | 1.00 / 1.00 / 1.00 |
| Smart | 0 → 0 | 35.87 / 35.87 / 35.87 | 3.00 / 3.00 / 3.00 |

Reading:

- **Under the literal named-target guard, renaming repeals the
  pace review for that saving cycle — under both schedules, and
  the response menu with it.** Zero premium-target reviews
  triggered in 4,250 villages over 156 weeks under valve-fixed,
  valve-per-target, rate-down-fixed and rate-down-per-target
  alike; all five literal-guard policies are outcome-identical to
  strict in 1,000/1,000 seeds in quiet/borderline/steady and
  250/250 smart, and in 999/1,000 random (the one exception is a
  year-3 trigger on a later era-1 target, after the premium
  landmark was bought — still zero premium triggers). Year 1 is
  guard-blocked by construction (age 12 at week 26, 25 at week
  39); years 2–3 do not catch up, because by then the fund is a
  *stock* that has had 64+ weeks to accumulate: eligible premium
  reviews do occur (mean 1.94/1.10/1.00/0.87 per village fixed,
  quiet/random/borderline/steady) and every one finds the fund
  at/above the threshold. A pace trigger judged on a balance can
  only bite near the start of a cycle, and the rename moves the
  start. Fixed vs per-target is therefore moot for a renamed
  fund: per-target changes only the log (review weeks/counts),
  never an outcome.
- **The evasion is worth a premium landmark, paid for in breadth
  the valve would have bought.** Paired rename-valve minus
  no-rename-valve: built156 −1.95 ± 0.07 quiet, −0.99 ± 0.07
  random, −0.58 ± 0.05 borderline, −0.01 ± 0.05 steady, against
  premium-by-156 +0.92/+1.00/+1.00/+0.70. Most of the quiet/random
  breadth cost is the foregone release, not the premium price
  itself: rename-strict minus no-rename-strict built156 is only
  −0.28 ± 0.06 quiet and −0.29 ± 0.06 random (borderline
  −0.61 ± 0.05, where the valve rarely fires anyway; steady
  −0.01). The renamed commitment does deliver: premium by 104 in
  96.5% borderline and 100% steady, and even quiet villages buy
  the premium landmark by 156 in 91.9% of cases (mean first
  premium week 142.5) — sequestration works, it is just never
  reviewed. Whether that is a loophole or legitimate recommitment
  is a charter question the model cannot settle: the rename here
  is exogenous, not a gathering vote taken with the pace in view.
- **Guard-preserved, everything from iterations 24–25 replays
  exactly.** First-review fire rates match the declared-premium
  arm village for village, and the response ranking is unchanged:
  full release for breadth (quiet built156 28.89 fixed / 29.32
  per-target, premium abandoned at 0.01/0.00), rate-down for the
  middle commitment (quiet premium by 156 0.60 fixed / 0.77
  per-target; random 1.00 under both rate-downs vs 0.65/0.69
  under the valve; borderline premium-by-104 83.9/95.7 rate-down
  vs 79.4/94.1 valve vs 96.5 strict). Per-target vs fixed within
  guard-preserved is iteration 25's trade again: fewer, later
  firings (triggers/156wk quiet 2.36 vs 1.96 is the exception —
  a week-39 release pauses only 13 weeks, so quiet re-fires;
  random 0.78 vs 0.91, borderline 0.03 vs 0.19), premium
  preserved better, breadth slightly later. So the guard reading,
  not the schedule, is the whole decision for renamed funds.
- **Timing is the other half of the guard.** Rename at week 27 —
  one week after the fixed review — and the cheaper target is
  judged first: the valve fires as in the no-rename control
  (triggers/156wk 1.96 quiet, 0.93 random on 250 seeds), the
  rename then applies to a released, paused fund, and the premium
  landmark is mostly abandoned in slow villages (by 156: quiet
  0.01, random 0.68, vs strict 0.92/1.00). Per-target adds its
  guard-blocked week-39 log entry and, in quiet villages, genuine
  year-2/3 triggers (2.35 vs 1.96) because the release-and-pause
  restarts the fund below 900 at weeks 91/143 — breadth 29.30 vs
  28.90, premium equally abandoned. A rename one week earlier
  (week 14, or any week 2–26) evades; a rename at week 27 does
  not. Any charter sentence about renaming has to reckon with
  that cliff edge, or villages will learn to rename in week 25.

**Verdict (proposal only, default off, the Mayor's call):** charter
the guard clock explicitly. If the pace review is meant to judge
a saving cycle's pace, the clock must follow the fund, not the
name: a mid-cycle rename to a pricier target should preserve the
guard (measured: iterations 24–25 conclusions then apply
unchanged, rate-down + per-target still the gentlest pairing), or
the rename gathering itself should be a pace review / rate
re-vote. Under the literal named-target guard, renaming after
week 1 silently repeals the review for that cycle under fixed
600@26 and per-target 900@39 alike — no schedule choice fixes
that — and converts the valve's breadth in quiet/random villages
(−1.95/−0.99 built by 156) into a premium landmark that is
delivered but never pace-checked. If that recommitment is wanted
as agency, it should be a declared, voted act with the pace in
view, not an artefact of when the name changed. None of this is
adopted by the prototype; the rename defaults off everywhere and
the guard defaults to the literal reading only inside the
sensitivity.

**Caveats:** same assumption table as above; the rename timing
(week 14, fund mean 153–656 depending on village) and its
exogeneity are declared scenario choices — a gathering that
renames *because* pace is strong, or at a fund-balance milestone,
is unmodelled, and week 27 is the only other timing measured
(250 seeds/village); era 2 is immediate, so this is a
declared-target sensitivity — on the natural unlock path a
premium rename can only happen after the first landmark, saving
toward a later target, which is untested; era1-first naming
resumes after the premium purchase, so later cycles are not
premium (smart villages exhaust era 1 and buy more premium
landmarks regardless); rename under the discretionary band is
rejected in code, and under partial-half / reserve floor /
repeatable lines / same-gathering extras is untested; repeated
renames and renaming to a cheaper target are untested; spend-RNG
divergence after balances differ makes pairing exact for earning,
approximate thereafter; graphical toy untouched and not a sizing
instrument here. Untested: natural-unlock rename, rename timing
other than weeks 14/27, repeated or downward renames, rename as
an immediate review event, and any era-3 catalogue. Tests: 167
pass (68 engine + 5 simulation + 34 graphical + 60 balance),
including 4 new ones (deterministic guard-age arithmetic,
default-off identity + inertness + validation, fund carry-over +
guard-reset evasion under both schedules and both responses,
guard-preserved clock + week-27 boundary).

## Iteration 27 — 24 Dec 2026: next-sink timing past era-2 exhaustion

**Implementation:** proposal only, defaults unchanged/off everywhere.
New opt-in variant in `balance-runs.js` (`era3Catalogue`, inert
without `catalogueDepth` AND `era2Catalogue`; excluded from the RNG
seed hash, so on/off replay identical village weeks until spend
draws diverge). Era 3 is 12 invented builds — 4 per branch, one per
tier (décor 75 / medium 300 / major 900 / landmark 2,400, total
11,025; combined enabled catalogue 48 builds / 35,325) — with
era-3-specific Diorama-Law slots. Mirror prices throughout, so only
unlock timing varies. Declared mechanism: era 3 **unlocks when the
first era-2 landmark is built**, parallel to era 2 unlocking at the
first era-1 landmark (iteration 23); before unlock the gathering's
options are eras 1–2 exactly, after unlock era-3 builds are ordinary
options under the same largest-affordable policy and buy
probabilities, paid from free Timber only under the fund except a
named era-3 landmark. Era-3 landmarks join the fund's named-target
pool at unlock (least-built branch first, era order on ties), so
earmarking continues past the sixth landmark; a fund left targetless
by era-2 exhaustion names an era-3 landmark at unlock and its guard
clock starts that week. Timing sensitivities (`era3Unlock`):
'all-era2-landmarks', 'era2-exhausted' (unlocks the week the last
era-2 build is bought; era-3 buys start the following gathering, as
with era 2), 'era2-exhausted-delayed-26' (available from the start
of week exhaustion+26 — a half-year charter/design lag), and
'immediate' (week 1). Tier/catalogue exhaustion is measured over
the enabled catalogue; era-3 log entries carry `era: 3`.
`graphical-simulation.html` and `xp-engine.js` untouched;
`balance-results.json` not regenerated (four era-3 ablations
registered for future full runs). Default off is seed-identical to
the pre-iteration code (hash of outcomes, catalogue logs, review
logs and weekly fund state over 5 configs × 50 seeds unchanged by
the edit).

**Hypothesis:** iteration 23 left era 2 as "a postponement with a
date on it" (smart/busy exhaust the combined catalogue ~week
121–127). If the next sink is chartered in advance, its unlock
timing should matter mainly at the extremes: immediate era 3 is
just a deeper competing catalogue (iteration 23's cannibalisation,
one era later), while a sink that arrives only after exhaustion —
worse, after a charter lag — leaves rich villages idle-piled with
no fund target; a landmark-gated unlock in between should rescue
the dead-end without competing with era-2 saving.

**Method:** paired seeds, 1,000 seeds × 156 weeks (smart 250),
catalogue + fund every-4th + release valve + era 2 (first-landmark
unlock, mirror prices) throughout, era-3 timing the only variable:
none / immediate / first-era2-landmark / all-era2-landmarks /
era2-exhausted / era2-exhausted-delayed-26. Villages quiet / random /
borderline (steady, Civic −10 points) / steady / smart. Plus a
208-week horizon for steady (1,000) and smart (250), where steady
villages also reach exhaustion. Paired Δ CI is ±1.96·SE of the
per-seed difference. Baseline reproduces iteration 23 exactly at
156 weeks (quiet built 27.37 / landmarks 1.00 / end 950; steady
33.78 / 3.88 / 1,024, exhaustion 0%; smart on 250 seeds 35.96 /
6.00 / 6,895, exhaustion 97.6% at mean week 127.3 vs iteration 23's
1,000-seed 35.91 / 6.00 / 6,935 / 96.2% / week 127). Earning paired
Δs are spend-RNG divergence noise only (largest: smart immediate
+31 ± 53 Timber over 156 weeks).

156 weeks (built156 / landmarks156 / end balance mean / weeks with
no fund target). "Identical" means outcome-identical to no-era-3 in
1,000/1,000 seeds:

| Village | None | Immediate | First era-2 landmark | All era-2 landmarks | Era-2 exhausted | Exhausted +26 |
|---|---|---|---|---|---|---|
| Quiet | 27.37 / 1.00 / 950 / 0 | 30.32 / 0.39 / 1,044 / 0 | identical (unlock 0%) | identical | identical | identical |
| Random | 30.33 / 1.49 / 1,251 / 0 | 34.42 / 1.18 / 1,356 / 0 | identical (unlock 0.2%, wk 156) | identical | identical | identical |
| Borderline | 32.67 / 2.79 / 986 / 0 | 37.37 / 2.27 / 1,214 / 0 | 32.85 / 2.79 / 954 / 0 (unlock 12.6%, wk 147.6) | identical | identical | identical |
| Steady | 33.78 / 3.88 / 1,024 / 0 | 39.22 / 2.98 / 1,002 / 0 | 35.66 / 3.73 / 794 / 0 (unlock 89.2%, wk 146.3) | identical | identical | identical |
| Smart (250) | 35.96 / 6.00 / 6,895 / 35.9 | 44.74 / 6.97 / 945 / 0 | 44.58 / 6.97 / 899 / 0 (unlock 100%, wk 93.7) | 44.29 / 6.97 / 906 / 0 (100%, wk 121.1) | 44.22 / 7.03 / 926 / 3.7 (99.6%, wk 124.7) | 39.98 / 7.74 / 1,561 / 28.1 (86.8%, wk 148.0) |

208-week horizon (built208 / landmarks208 / end balance / no-target
weeks / catalogue exhausted% at mean week):

| Village | None | Immediate | First era-2 landmark | All era-2 landmarks | Era-2 exhausted | Exhausted +26 |
|---|---|---|---|---|---|---|
| Steady | 36.00 / 6.00 / 2,807 / 21.7 / 100% wk 187.3 | 44.06 / 5.09 / 1,245 / 0 / 0% | 44.01 / 5.10 / 1,198 / 0 / 0% (unlock wk 147.7) | 41.14 / 6.00 / 1,134 / 0 / 0% (wk 187.3) | 41.14 / 6.00 / 1,133 / 0 / 0% (wk 187.3) | 36.46 / 6.20 / 2,169 / 21.0 / 0% (unlock 19.7%) |
| Smart (250) | 36.00 / 6.00 / 17,215 / 87.9 / 100% wk 128.2 | 47.96 / 9.00 / 6,293 / 32.4 / 98.8% wk 178.4 | 48.00 / 9.00 / 6,224 / 32.1 / 100% wk 178.7 | 47.96 / 9.00 / 6,198 / 31.9 / 98.0% wk 178.9 | 47.97 / 9.00 / 6,197 / 35.9 / 98.0% wk 179.0 | 47.86 / 9.00 / 6,201 / 63.1 / 92.8% wk 184.2 |

Reading:

- **At 156 weeks only smart villages need the next sink, and any
  pre-chartered timing rescues them almost equally.** No honest
  village exhausts eras 1–2 by week 156 (era-2 exhaustion 0% in
  quiet/random/borderline/steady), so all-era2-landmarks,
  era2-exhausted and delayed era 3 are outcome-identical to no era 3
  in 1,000/1,000 seeds in every honest village; first-era2-landmark
  unlocks late (steady 89.2% at mean week 146.3, borderline 12.6%
  at 147.6, random 0.2%, quiet 0%) and buys steady breadth
  (+1.89 ± 0.11 built, end pile −231 ± 31) at a small landmark cost
  (−0.15 ± 0.02). Smart villages are the dead-end iteration 23
  priced (end 6,895, 35.9 no-target weeks, 51.1 weeks with free
  Timber over 900): immediate / first / all / exhausted all land at
  built 44.22–44.74, end 899–945, landmarks 6.97–7.03 — paired
  built156 vs first-era2-landmark is +0.16 ± 0.29 immediate,
  −0.29 ± 0.29 all-landmarks, −0.36 ± 0.30 exhausted. The timing
  choice among pre-chartered unlocks is second-order for the
  villages that need the sink; having it chartered is first-order
  (+8.26…+8.78 built, end pile −5,950…−5,996 vs none).
- **A charter lag is the one timing that fails.** Delayed-26 smart
  villages unlock in only 86.8% of runs by week 156 and sit through
  the lag with the seasonal line (≤600/year) as the only sink:
  built156 39.98 (−4.60 ± 0.31 vs first-era2-landmark), end 1,561,
  28.1 no-target weeks, 44.4 weeks with free Timber over 900 (vs
  19.9 first). The lag does convert the idle pile into landmarks
  once the sink arrives (landmarks156 7.74, era-3 landmarks 1.74 —
  the highest of any arm; breadth-for-landmarks again), and by 208
  weeks smart outcomes converge (built 47.86–48.00, end
  6,197–6,293 in every era-3 arm) — but the delay buys that
  convergence with 63.1 no-target weeks vs 32.1, and for steady
  villages at 208 weeks a 26-week lag is nearly no sink at all
  (unlock 19.7%, built 36.46 vs 41.14 exhausted-unlock, end 2,169
  vs 1,133, no-target 21.0 vs 0). Delay is idle time, not savings.
- **Immediate era 3 repeats iteration 23's cannibalisation, one
  era later and larger.** In honest villages it is breadth bought
  with landmarks: built156 +2.96 ± 0.12 quiet / +4.08 ± 0.12 random
  / +4.70 ± 0.11 borderline / +5.44 ± 0.12 steady, landmarks156
  −0.61 / −0.31 / −0.52 / −0.89, spent flat-to-down and end piles
  up in thin villages (quiet 950 → 1,044) — era-3 majors/mediums
  divert the free-Timber top-up before era-1/2 landmarks exist
  (quiet era-2 built collapses 5.43 → 1.89; era-3 built 8.01 with
  zero era-3 landmarks). It is not a next sink; it is a competing
  catalogue from week 1, and only smart villages (which finish
  everything anyway) are indifferent to it.
- **At 208 weeks the first-vs-late choice is the familiar
  breadth-for-landmarks trade, and late unlock loses nothing
  else.** Steady villages exhaust eras 1–2 in 100% of runs (mean
  week 187.3, end 2,807, 21.7 no-target weeks without era 3).
  First-era2-landmark (unlock week 147.7) ends at built 44.01 /
  landmarks 5.10; all-era2-landmarks and era2-exhausted — the same
  week on average in steady villages (187.3; the last era-2
  landmark is typically the last era-2 build), and 3.6 weeks apart
  in smart (121.1 vs 124.7) — end at built 41.14 / landmarks 6.00,
  spent the same (28,233 vs 28,175), end pile the same (1,134 vs
  1,198), zero no-target weeks. Early unlock also postpones era-2
  completion itself (steady era-2 exhaustion 187.3 → 205.8 mean,
  only 11.9% by week 208; smart 124.7 → 143.3) because era-3
  breadth competes with finishing era 2. And era 3 is itself a
  postponement: smart villages exhaust all 48 builds at mean week
  178–184 in every timing arm and end holding ~6,200 — the next
  sink after era 3 is due around week 180 for a smart village,
  ~50 weeks after era-2 exhaustion, whatever the timing.

**Verdict (proposal only, default off, the Mayor's call):** charter
the next era *before* exhaustion, with zero lag. Immediate unlock
is rejected (landmarks −0.31…−0.89 in honest villages for breadth
they did not need yet) and a post-exhaustion charter lag is
rejected (smart built156 −4.60 vs first-landmark unlock, 28.1 idle
no-target weeks; steady at 208 weeks barely unlocks at all).
Between the pre-chartered gates, all-era2-landmarks is the
landmark-preserving choice — it rescues smart villages as fully
as first-era2-landmark (built156 −0.29 ± 0.29, landmarks equal,
zero no-target weeks, unlike era2-exhausted's 3.7) and steady
villages keep all six era-1/2 landmarks by 208 weeks — while
first-era2-landmark is the breadth choice (steady +1.89 built by
156, +2.87 by 208, at −0.15/−0.90 landmarks), parallel to the
era-2 rule iteration 23 recommended. Either is defensible; the
non-negotiable part is that the sink exists on paper before the
village needs it, because every week of lag is a week the pile
sits idle. None of this is adopted by the prototype; era 3
defaults off everywhere.

**Caveats:** same assumption table as above; the 12-build era-3
catalogue and mirror prices are invented for this exercise (a
deeper or premium era 3 would postpone exhaustion further and
divert more top-up; premium era 3 and its pace-review interaction
are untested); gathering taste is the largest-affordable policy
throughout, so the breadth-for-landmarks trade is partly that
policy's; the 208-week horizon is measured only for steady/smart
(quiet/random/borderline exhaustion timing past 156 weeks is
unmeasured, though none is close at 156); residents stop joining
after week 40, so 156/208-week villages are 7-resident villages
earning at year-1 rates; smart is 250 seeds, so smart paired CIs
are wider; spend-RNG divergence after balances differ makes
pairing exact for earning, approximate thereafter; graphical toy
untouched and not a sizing instrument here. Untested: era 3 under
premium prices / credit-cap defence / discretionary band /
repeatable lines / same-gathering extras / reserve floor (code
composes, numbers don't exist), a repeatable next-landmark sink
instead of a finite era 3, delay lengths other than 26 weeks, and
any era-4 catalogue. Tests: 171 pass (68 engine + 5 simulation +
34 graphical + 64 balance), including 4 new ones (era-3
structure/slots/deterministic totals, default identity +
inertness without both companion catalogues, first-era2-landmark
unlock gating + fund continuation, unlock-timing bounds incl. the
delayed lag's targetless weeks).

## Iteration 28 — 24 Dec 2026: repeatable next-landmark sink vs finite era 3

**Implementation:** proposal only, defaults unchanged/off everywhere.
New opt-in variant in `balance-runs.js` (`repeatableLandmark`, inert
without `catalogueDepth`; excluded from the RNG seed hash, so on/off
replay identical village weeks until spend draws diverge). Declared
mechanism: one repeatable landmark-tier project at the mirror
landmark price (2,400) — the named "Next Hearth/Making/Memory
Landmark", branch rotating per cycle — becomes nameable by the fund
and buyable by the gathering once every *available* finite landmark
is built, the exact week earmarking would otherwise stop for want of
a target. Finite landmarks always keep naming priority, so
pre-chartering the sink cannot cannibalise finite saving; each
purchase pays from the fund first, renames the next cycle, and
restarts the pace-review guard clock (mirror price, so the
600/week-26 review arithmetic is unchanged). It is not a catalogue
build: finite `builtCount` / catalogue exhaustion keep measuring the
finite catalogue, repeatable cycles are logged (`repeatableLandmark`,
`cycle`) and counted separately. Sensitivity
(`repeatableLandmarkUnlock: 'catalogue-exhausted'`) waits until every
available finite build is built, leaving a targetless gap.
Enabled-but-locked era-3 landmarks do not block either gate; if era 3
unlocks later, finite landmarks resume naming priority at the next
renaming (the current repeatable name sticks until bought), so the
sink also covers a delayed-era-3 charter lag. It composes with
`era3Catalogue` (finite era 3 first, repeatable sink after its
landmarks). `graphical-simulation.html` and `xp-engine.js` untouched;
`balance-results.json` not regenerated (four repeatable-sink
ablations registered for future full runs). Default off is
seed-identical to the pre-iteration code (hash of outcomes,
catalogue logs, review logs and weekly fund state over 5 configs ×
50 seeds unchanged by the edit).

**Hypothesis:** iteration 27's finite era 3 is itself a postponement
(smart villages exhaust all 48 builds ~week 179 and go targetless
again). A repeatable landmark-tier sink should never go targetless
and should be landmark-maximal, but lumpy: one 2,400 option and the
seasonal line (≤600/year) are the only spends between cycles, so
free Timber should sit over 900 longer and breadth should stay at
the finite catalogue's edge, where era 3 buys breadth. The
catalogue-exhausted gate should cost exactly the targetless gap
between the last landmark and the last build.

**Method:** paired seeds, catalogue + fund every-4th + release valve
+ era 2 (first-landmark unlock, mirror prices) throughout, the
next sink the only variable: none / era 3 first-era2-landmark /
era 3 all-era2-landmarks / repeatable (all-landmarks gate) /
repeatable (catalogue-exhausted gate) / era 3 + repeatable (both
era-3 gates). 156 weeks: quiet / random / borderline (steady,
Civic −10 points) 500 seeds, steady 1,000, smart 250. 208 weeks:
borderline 500, steady 1,000, smart 250. Paired Δ CI is ±1.96·SE of
the per-seed difference. Steady/smart baselines reproduce iteration
27 exactly (steady 156 built 33.78 / landmarks 3.88 / end 1,024;
smart 35.96 / 6.00 / 6,895, 35.9 no-target weeks; steady 208
36.00 / 6.00 / 2,807, 21.7 no-target; smart 208 36.00 / 6.00 /
17,215, 87.9); quiet/random/borderline are 500-seed subsets of
iteration 27's 1,000 and land within subset noise. Earning paired
Δs are spend-RNG divergence noise only (largest ≈ ±62 Timber).

156 weeks (finite built / landmarks incl. repeatable cycles / end
balance mean / weeks with no fund target). Era 3 + repeatable is
outcome-identical to its era-3 arm in every village at 156 weeks
(the sink never unlocks while era-3 landmarks remain), so it has no
column:

| Village | None | Era 3 first | Era 3 all | Repeatable | Rep. exhausted-gate |
|---|---|---|---|---|---|
| Quiet (500) | 27.32 / 1.00 / 938 / 0 | identical | identical | identical (unlock 0%) | identical |
| Random (500) | 30.37 / 1.51 / 1,210 / 0 | identical* | identical | identical (unlock 0%) | identical |
| Borderline (500) | 32.68 / 2.79 / 999 / 0 | 32.84 / 2.79 / 976 / 0 | identical | identical (unlock 0%) | identical |
| Steady (1,000) | 33.78 / 3.88 / 1,024 / 0 | 35.66 / 3.73 / 794 / 0 | identical | identical (unlock 0%) | identical |
| Smart (250) | 35.96 / 6.00 / 6,895 / 35.9 | 44.58 / 6.97 / 899 / 0 | 44.29 / 6.97 / 906 / 0 | 35.92 / 8.27 / 1,450 / 0 (unlock wk 121.1, 2.27 cycles) | 35.96 / 8.20 / 1,622 / 6.9 (unlock wk 127.3) |

*Random era-3-first unlocks in 0.2% of runs at week 156; outcomes
identical in 499/500 seeds.

208-week horizon (same format; era 3 + repeatable shown for the
all-era2-landmarks gate — first-gate combined is identical to
era-3-first in borderline/steady and 47.98 / 11.07 / 1,274 / 0 in
smart):

| Village | None | Era 3 first | Era 3 all | Repeatable | Rep. exhausted-gate | Era 3 all + repeatable |
|---|---|---|---|---|---|---|
| Borderline (500) | 35.17 / 5.17 / 1,311 / 0.8 | 41.35 / 4.00 / 1,450 / 0 | 35.34 / 5.17 / 1,286 / 0 | 35.17 / 5.17 / 1,312 / 0 (unlock 17.8%, wk 204.8, 0 cycles) | same as repeatable | 35.34 / 5.17 / 1,286 / 0 |
| Steady (1,000) | 36.00 / 6.00 / 2,807 / 21.7 | 44.01 / 5.10 / 1,198 / 0 | 41.14 / 6.00 / 1,134 / 0 | 36.00 / 6.72 / 1,079 / 0 (unlock wk 187.3, 0.72 cycles) | same (Δ no-target +0.03) | 41.14 / 6.00 / 1,134 / 0 (sink not yet unlocked) |
| Smart (250) | 36.00 / 6.00 / 17,215 / 87.9 | 48.00 / 9.00 / 6,224 / 32.1 | 47.96 / 9.00 / 6,198 / 31.9 | 36.00 / 12.77 / 963 / 0 (unlock wk 121.1, 6.77 cycles) | 36.00 / 12.76 / 966 / 7.1 | 47.98 / 11.04 / 1,301 / 0 (sink unlock wk 177.1, 2.04 cycles) |

Reading:

- **The repeatable sink is inert until needed, then never
  targetless — by construction, and the numbers show the
  construction holds.** No honest village unlocks it by week 156
  (quiet/random/borderline/steady outcome-identical to no sink in
  every seed), borderline unlocks in only 17.8% of runs by week 208
  (mean week 204.8, zero cycles bought), and wherever it unlocks the
  fund's no-target weeks are exactly 0 — smart 35.9 → 0 at 156
  weeks and 87.9 → 0 at 208, steady 21.7 → 0 at 208. There is no
  cannibalisation to price: finite landmarks keep naming priority
  and the sink does not exist as an option before the last one, so
  unlike immediate/first-gate era 3 it cannot divert top-up from
  finite saving. Pre-chartering it is free in every village that
  never reaches it.
- **Against finite era 3 it trades all the breadth for more
  landmarks and a smaller long-run pile.** Smart at 156 weeks:
  repeatable landmarks 8.27 vs era-3-all 6.97 (+1.30 ± 0.06) but
  finite built 35.92 vs 44.29 (−8.37 ± 0.26), end pile *higher*
  (1,450 vs 906, +544 ± 136) and free Timber over 900 for 35.5 vs
  20.9 weeks — the lumpy 2,400-only sink drains slower than era 3's
  75/300/900 ladder while cycles are young. By 208 weeks the
  finiteness flips the pile: era 3 exhausts (~week 179) and smart
  villages end holding 6,198 with 31.9 targetless weeks, while the
  repeatable sink ends at 963 with 12.77 landmarks (+3.77 ± 0.05 vs
  era-3-all) and zero targetless weeks. Steady at 208 weeks is the
  same trade smaller: repeatable 36.00 built / 6.72 landmarks /
  end 1,079 (the lowest pile of any arm) vs era-3-all 41.14 / 6.00
  / 1,134 and era-3-first 44.01 / 5.10 / 1,198 — spent is the same
  (≈28,230–28,280 in all three), only the shape differs. A
  repeatable-only village is a village of landmarks and seasonal
  redress; whether that is a *place* anyone wants to walk in is a
  charter question the simulation cannot answer, and it is the real
  cost of the sink.
- **The catalogue-exhausted gate buys nothing and costs the gap.**
  Where the last landmark is typically the last build (steady,
  borderline), the two gates unlock the same week and outcomes are
  identical. Where they separate (smart: landmarks done week 121.1,
  catalogue exhausted 127.3), waiting costs 6.9 targetless weeks at
  156 (7.1 at 208), end pile +172 ± 127 at 156, landmarks −0.07 —
  iteration 27's charter-lag lesson in miniature. Gate on the last
  landmark, not the last build.
- **Era 3 + repeatable is the composition that ends the
  postponement chain, and the era-3 gate choice survives it.**
  Smart at 208 weeks: era-3-all + repeatable builds 47.98 finite,
  11.04 landmarks, end 1,301, zero targetless weeks (sink unlocks
  week 177.1, 2.04 cycles) vs era-3-all alone 47.96 / 9.00 / 6,198 /
  31.9 — the repeatable tail removes era 3's own dead-end for
  −0.02 built. Against repeatable alone it keeps +11.98 built at
  −1.73 landmarks and +338 end pile. The first-gate combined arm is
  near-identical in smart villages (47.98 / 11.07 / 1,274) but
  inherits first-gate cannibalisation where era 3 is young: steady
  208 landmarks 5.10 and borderline 208 landmarks 4.00 (vs 6.00 /
  5.17 all-gate, 6.72 / 5.17 repeatable alone), because the sink
  cannot unlock while era-3 landmarks remain to be diverted from.
  In steady/borderline at 208 weeks the combined sink has not
  unlocked yet (era-3 landmarks remain), so combined ≡ era-3-all
  there — the protection is entirely in the tail, which is where
  iteration 27 showed the dead-end lives.

**Verdict (proposal only, default off, the Mayor's call):** charter the
repeatable next-landmark sink in advance, gated on the last
available finite landmark — it is the only next-sink design measured
that cannot cannibalise (identical outcomes in every village that
never reaches it), never goes targetless, and has no exhaustion date
to re-charter against. But as the *only* next sink it makes a
landmark-and-seasonal village (smart built 36.00 vs era 3's 47.96 at
208 weeks, free pile over 900 longest of any arm at 156 weeks), so
the defensible charter is the composition: finite era 3 behind the
all-era2-landmarks gate for breadth with landmarks preserved
(iteration 27), repeatable sink behind the last finite landmark as
the permanent tail. Repeatable alone is the landmark-maximal
fallback if era 3's breadth is not wanted; the catalogue-exhausted
gate and any post-exhaustion charter lag remain rejected. None of
this is adopted by the prototype; the sink defaults off everywhere
and nothing is posted or merged to the Village.

**Caveats:** same assumption table as above; the sink's name/branch
rotation and mirror price are invented for this exercise (a premium
repeatable cycle, a per-year cycle cap, or a gathering vote to skip
a cycle are untested, as is any Renown/Monument meaning for repeat
landmarks — the model gives cycles no value beyond spending, so the
breadth-versus-landmarks trade is priced in Timber only); gathering
taste is the largest-affordable policy throughout, which favours the
2,400 sink whenever it is affordable; quiet/random/borderline are
500-seed subsets at 156 weeks and quiet/random have no 208-week
horizon (neither is close to unlocking at 156); residents stop
joining after week 40, so 156/208-week villages are 7-resident
villages earning at year-1 rates; smart is 250 seeds, so smart
paired CIs are wider; spend-RNG divergence after balances differ
makes pairing exact for earning, approximate thereafter; graphical
toy untouched and not a sizing instrument here. Untested:
repeatable sink under premium prices / credit-cap defence /
discretionary band / repeatable medium lines / same-gathering extras
/ reserve floor (code composes, numbers don't exist), a capped or
premium cycle, era 4, and any village-value function that prices
breadth against landmarks. Tests: 175 pass (68 engine + 5
simulation + 34 graphical + 68 balance), including 4 new ones
(sink structure/slot/deterministic totals, default identity +
inertness without the catalogue, last-landmark unlock + rotating
cycles + zero targetless weeks, exhausted gate + era-3 composition
+ delayed-era-3 cover).

## Iteration 29 — 24 Dec 2026: repeatable next-landmark sink price sensitivity

**Implementation:** proposal only, defaults unchanged/off everywhere.
Iteration 28 tested the sink only at the 2,400 mirror price; this
sweep parameterises it (`repeatableLandmarkCost`, default 2,400 =
iteration 28 exactly, excluded from the RNG seed hash so prices
replay paired village weeks; menu exported as
`REPEATABLE_LANDMARK_PRICES` = 900 / 1,500 / 2,400 / 3,600 / 4,800 —
major price, between major and landmark, mirror, era-2 premium,
double mirror). Only the repeatable item's cost changes: tier stays
`landmark` at every price (largest-affordable gathering policy and
buyP = 1 unchanged in kind), the gate stays the last available
finite landmark, and the pace review stays the declared fixed
600-at-week-26 trigger, so its share of the cycle price varies
(0.67 at 900, 0.25 at 2,400, 0.13 at 4,800 — deterministic table in
`deterministic().repeatableLandmark.priceSensitivity`, with
fully-earmarked bundles 48 / 80 / 128 / 192 / 256 at every-4th).
Summary/summarise now carry the cycle `cost`; spend is
cycles × price. `graphical-simulation.html`, `xp-engine.js` and
`balance-results.json` untouched. Default behaviour is
seed-identical to the pre-iteration code: SHA-256 over outcomes,
catalogue logs, review logs and weekly fund state for 6 configs
(steady / smart / era-3-all steady / quiet / plain steady /
sink-on-at-default-price smart) × 50 seeds is unchanged by the edit
(`9a252423…35724` before and after).

**Hypothesis:** cheaper cycles should drain the pile faster and
dearer cycles should idle between purchases, with no interior
optimum on drain alone (the model gives cycles no value beyond
spending) — the real questions are whether a cheap price degenerates
(landmark inflation, seasonal starvation, finite builds crowded
out) and whether a dear price makes the sink effectively absent in
an honest village. Price should not move the unlock week, built
count, or targetless weeks at all: the gate is upstream of price.

**Method:** paired seeds, iteration 28's base throughout (catalogue
+ fund every-4th + release valve + era 2 first-landmark unlock,
mirror prices, sink all-landmarks gate), cycle price the only
variable. Smart 250 seeds, steady 1,000, borderline (steady,
Civic −10 points) 500; 156 and 208 weeks; plus the composition
era-3-all + repeatable, smart 208 weeks. Paired Δ CI is ±1.96·SE of
the per-seed difference vs 2,400. The 2,400 column reproduces
iteration 28 exactly (smart 156 built 35.92 / landmarks 8.27 / end
1,450; smart 208 36.00 / 12.77 / 963; steady 208 36.00 / 6.72 /
1,079; borderline 208 unlock 17.8% at week 204.8, 0 cycles;
era-3-all + repeatable smart 208 47.98 / 11.04 / 1,301, unlock week
177.1, 2.04 cycles). Earning paired Δs are spend-RNG divergence
noise only (largest ≈ ±24 Timber).

156 weeks (finite built / landmarks incl. cycles (cycles) / end
balance mean / weeks free Timber > 900 / seasonal bought; unlock
week and no-target weeks in text — no-target is 0 at every price in
every village that unlocks, and steady/borderline never unlock by
156 at any price, so their rows are price-invariant):

| Village | 900 | 1,500 | 2,400 | 3,600 | 4,800 |
|---|---|---|---|---|---|
| Smart (250), unlock wk 121.1 | 35.86 / 13.26 (7.26) / 388 / 20.2 / 10.74 | 35.91 / 10.12 (4.12) / 735 / 24.3 / 10.74 | 35.92 / 8.27 (2.27) / 1,450 / 35.5 / 10.77 | 35.95 / 7.26 (1.26) / 2,378 / 42.0 / 10.76 | 35.95 / 7.00 (1.00) / 2,098 / 42.7 / 10.77 |
| Steady (1,000), unlock 0% | 33.78 / 3.88 (0) / 1,024 / 10.2 / 11.07 — identical at all five prices | | | | |
| Borderline (500), unlock 0% | 32.68 / 2.79 (0) / 999 / 4.1 / 10.97 — identical at all five prices | | | | |

208 weeks (same format):

| Village | 900 | 1,500 | 2,400 | 3,600 | 4,800 |
|---|---|---|---|---|---|
| Smart (250), unlock wk 121.1 | 35.98 / 24.69 (18.69) / 413 / 20.2 / 14.72 | 36.00 / 17.03 (11.03) / 684 / 31.6 / 14.70 | 36.00 / 12.77 (6.77) / 963 / 58.9 / 14.76 | 36.00 / 10.07 (4.07) / 2,546 / 74.8 / 14.75 | 36.00 / 9.00 (3.00) / 2,797 / 81.3 / 14.74 |
| Steady (1,000), unlock wk 187.3 | 36.00 / 8.65 (2.65) / 421 / 26.2 / 15.05 | 36.00 / 7.39 (1.39) / 713 / 28.2 / 15.04 | 36.00 / 6.72 (0.72) / 1,079 / 33.9 / 15.06 | 36.00 / 6.16 (0.16) / 2,216 / 37.4 / 15.06 | 36.00 / 6.01 (0.01) / 2,765 / 38.0 / 15.06 |
| Borderline (500), unlock 17.8%, wk 204.8 | 35.17 / 5.20 (0.03) / 1,289 / 26.7 / 14.96 | 35.17 / 5.18 (0.01) / 1,303 / 26.7 / 14.96 | 35.17 / 5.17 (0) / 1,312 / 26.7 / 14.96 | identical to 2,400 | identical to 2,400 |
| Smart era-3-all + rep. (250), unlock wk 177.1 | 47.95 / 15.44 (6.44) / 402 / 31.2 / 14.68 | 47.96 / 12.66 (3.66) / 679 / 34.9 / 14.69 | 47.98 / 11.04 (2.04) / 1,301 / 44.0 / 14.69 | 47.95 / 10.04 (1.04) / 2,433 / 49.5 / 14.70 | 47.96 / 10.00 (1.00) / 1,406 / 50.7 / 14.70 |

Reading:

- **Price is purely a tail-shape knob: it cannot cannibalise,
  starve, or strand anything.** Unlock week is identical at every
  price in every village (smart 121.1, steady 187.3, borderline
  204.8 in 17.8% of runs, era-3 composition 177.1), finite built
  moves by at most 0.06 (smart 156, 900 vs 2,400), seasonal redress
  by at most 0.06 (smart 208: 14.72 at 900 vs 14.76 at 2,400,
  Δ −0.04 ± 0.03 — no seasonal starvation even at major price),
  and no-target weeks are 0 at every price wherever the sink
  unlocks. Iteration 28's inertness result is price-invariant:
  villages that never reach the gate (steady/borderline at 156,
  borderline at 3,600/4,800 at 208) are outcome-identical across
  the whole menu.
- **Drain improves monotonically as price falls; there is no
  interior optimum to find.** Smart 208 end pile 413 / 684 / 963 /
  2,546 / 2,797 and weeks free > 900 20.2 / 31.6 / 58.9 / 74.8 /
  81.3 across the menu (900 vs 2,400: end Δ −550 ± 95, free-weeks
  Δ −38.7 ± 0.3; at 900 free Timber never exceeds 900 after unlock
  at all). Steady 208 is the same shape smaller (end 421 / 713 /
  1,079 / 2,216 / 2,765). Since cycles carry no value in the model
  beyond spending, cheaper always "wins" these metrics — the price
  decision is what a landmark *is*, not drain efficiency, and any
  verdict has to be argued on cadence and tier meaning.
- **The cheap degeneracy is semantic, not economic.** At 900 a
  smart village buys 18.69 cycles by week 208 (24.69 landmarks
  total, a canvas expansion roughly every 4.7 weeks after unlock,
  vs every 12.8 weeks at 2,400) — a major-priced project wearing
  landmark tier, indistinguishable in cost from the finite majors
  it follows. Nothing breaks (built, seasonal, targetless all
  intact), but "landmark" stops meaning the 2,400 tier every finite
  landmark was priced at. 1,500 is the mild version: smart 208
  cycles 11.03, end 684 (Δ −279 ± 109 vs 2,400), free-weeks 31.6
  (Δ −27.4 ± 0.3) — materially faster drain for a price still
  clearly above major, at the cost of landmark-tier parity.
- **Dear prices make the sink absent where it matters.** In steady
  villages at 208 weeks, 3,600 completes 0.16 cycles and 4,800
  completes 0.01, ending at 2,216 / 2,765 — the 4,800 end pile is
  within 42 of iteration 28's no-sink 2,807, i.e. the charter
  exists but the village never gets to use it, and free Timber
  idles over 900 for 37.4 / 38.0 weeks. Smart villages can afford
  dear cycles (4.07 / 3.00 by 208) but still end holding
  2,546 / 2,797 with free > 900 for 74.8 / 81.3 of 208 weeks. A
  premium repeatable cycle is a smart-village-only sink.
- **End pile at a fixed horizon is a sawtooth in price; free-weeks
  and cycles are the honest drain metrics.** Smart 156 ends lower
  at 4,800 (2,098) than at 3,600 (2,378), and the era-3 composition
  ends at 1,406 at 4,800 vs 2,433 at 3,600, because one large
  purchase lands just before the horizon — while weeks free > 900
  rise monotonically in both (42.0 → 42.7; 49.5 → 50.7). Any
  future price comparison should lead with free-weeks/cycles/spent,
  not the horizon pile.
- **Composition inherits the same shape.** Era-3-all + repeatable
  (smart 208): price moves only the tail — built 47.95–47.98 and
  unlock week 177.1 at every price, cycles 6.44 / 3.66 / 2.04 /
  1.04 / 1.00, free-weeks 31.2 / 34.9 / 44.0 / 49.5 / 50.7. The
  iteration-28 charter (era 3 for breadth, repeatable tail) does
  not need a different tail price than the sink alone.

**Verdict (proposal only, default off, the Mayor's call):** keep the
2,400 mirror price. It is the only menu price that preserves
landmark-tier parity with the finite catalogue, keeps smart-village
cadence at roughly one cycle per quarter after unlock (6.77 cycles
in the 87 weeks to week 208) rather than one per month, and still
lets an honest steady village complete cycles (0.72 in its first
~21 post-unlock weeks) instead of chartering a sink it never uses.
900 is rejected — economically harmless but a major in landmark
clothing (24.69 landmarks by year 4); 3,600/4,800 are rejected —
the pile idles and steady villages effectively have no sink. 1,500
is the one defensible alternative if faster drain is worth more
than tier parity (smart 208 end 684 vs 963, free-weeks 31.6 vs
58.9, steady cycles 1.39 vs 0.72); that is a charter-values call
the simulation cannot make, since it prices cycles in Timber only.
None of this is adopted by the prototype; the sink and its price
parameter default off/at-mirror everywhere and nothing is posted or
merged to the Village.

**Caveats:** same assumption table as above; tier is held at
`landmark` at every price, so a genuinely re-tiered cheap cycle
(major buyP 0.85, competing with finite majors) is a different,
untested mechanism — the 900 arm is a landmark that costs 900, not
a major; the fixed 600 pace-review threshold's shrinking share at
dear prices (0.13 at 4,800) showed no outcome signature here, but
release-event counts by price were not separately measured, and a
price-scaled threshold (iteration 24/25 machinery) composed with a
non-mirror cycle is untested; residents stop joining after week 40,
so cadences are 7-resident year-1 earning rates; smart is 250
seeds; spend-RNG divergence after balances differ makes pairing
exact for earning, approximate thereafter; end-pile comparisons at
one horizon are phase-sensitive (above). Untested: prices below
900 or between menu points, an escalating cycle price (each cycle
dearer than the last), a per-year cycle cap at cheap prices, and
any village-value function that prices landmark cadence against
drain. Tests: 177 pass (68 engine + 5 simulation + 34 graphical +
70 balance), including 2 new ones (price default identity + menu
arithmetic + validation, cheap/dear cadence and era-3 composition
at varied price).

## Iteration 30 — 24 Dec 2026: capped/premium repeatable cycle vs flat 2,400

**Implementation:** proposal only, defaults unchanged/off everywhere.
Two opt-in variants on iteration 28's sink, both excluded from the
RNG seed hash (paired village weeks), tier/gate/pace review
unchanged: (a) escalation — `repeatableLandmarkEscalation`, each
successive cycle (1 + rate)× the previous from the base price,
rounded to the nearest 75 (measured +25%: from 900 the sequence is
900 / 1,125 / 1,425 / 1,725 / 2,175 / 2,775 / 3,450 / 4,275…; from
2,400 it is 2,400 / 3,000 / 3,750 / 4,725…); (b) cheap cap —
`repeatableLandmarkCheapCapPerYear`, at most that many base-price
cycles per 52-week year, further cycles that year at the flat
`repeatableLandmarkOverflowCost` (measured arm: 2/year at 900, then
2,400 overflow), or unnameable/unbuyable for the rest of the year
when overflow is null (hard cap). A named cycle reprices at a year
boundary (overflow back to cheap) without restarting the guard
clock; a hard-capped fund goes targetless and renames when the year
turns. Pure pricing helper `repeatableLandmarkCycleCost` exported;
deterministic table in
`deterministic().repeatableLandmark.cycleVariants`; summary carries
escalation/cap/overflow/next-cycle cost and spend sums the logged
cycle costs. `graphical-simulation.html`, `xp-engine.js` and
`balance-results.json` untouched. Default behaviour is
seed-identical to the pre-iteration code: SHA-256 over outcomes,
catalogue logs, review logs and weekly fund state for 6 configs
(steady / smart / era-3-all steady / quiet / plain steady /
sink-on-at-default-price smart, 208 weeks) × 50 seeds is
`d18ce48f…cc8ff2` before and after the edit.

**Hypothesis:** iteration 29 rejected flat 900 on semantics (smart
cycle every ~4.7 weeks) and flat 3,600+ on idling, keeping 2,400.
Escalation from 900 should restore cadence as price rises but is
unbounded, so it should eventually strand the pile; escalation
from 2,400 should only worsen idling. A cheap cap with premium
overflow should bound cheap cadence by calendar while keeping the
sink always nameable and accessible to honest villages; a hard cap
should reintroduce targetless weeks and idle Timber. None should
move unlock week, finite built, or seasonal redress (price is
downstream of the gate).

**Method:** paired seeds (0-based), iteration 28/29 base throughout
(catalogue + fund every-4th + release valve + era 2 first-landmark
unlock, mirror prices, sink all-landmarks gate), 208 weeks, cycle
pricing the only variable: flat 2,400 / flat 900 / escalating 900
+25% / escalating 2,400 +25% / cap 2/year at 900 + 2,400 overflow /
hard cap 2/year at 900. Smart 250 seeds, steady 1,000. Paired Δ CI
is ±1.96·SE of the per-seed difference vs flat 2,400. Both flat
baselines reproduce iteration 29 exactly (smart 2,400: built 36.00
/ landmarks 12.77 / end 963 / free > 900 58.9; smart 900: 35.98 /
24.69 / 413 / 20.2; steady 2,400: 36.00 / 6.72 / 1,079 / 33.9;
steady 900: 36.00 / 8.65 / 421 / 26.2). Earning paired Δs are
spend-RNG divergence noise only (largest ≈ ±23 Timber).

208 weeks (finite built / landmarks incl. cycles (cycles, of which
at 900) / end balance mean / weeks free Timber > 900 / seasonal
bought / no-target weeks; unlock week smart 121.1, steady 187.3 in
every arm):

| Arm | Smart (250) | Steady (1,000) |
|---|---|---|
| Flat 2,400 | 36.00 / 12.77 (6.77, 0) / 963 / 58.9 / 14.76 / 0 | 36.00 / 6.72 (0.72, 0) / 1,079 / 33.9 / 15.06 / 0 |
| Flat 900 | 35.98 / 24.69 (18.69, 18.69) / 413 / 20.2 / 14.72 / 0 | 36.00 / 8.65 (2.65, 2.65) / 421 / 26.2 / 15.05 / 0 |
| Escalating 900 +25% | 36.00 / 13.14 (7.14, 1.00) / 3,046 / 57.9 / 14.75 / 0 | 36.00 / 8.07 (2.07, 0.99) / 636 / 26.4 / 15.05 / 0 |
| Escalating 2,400 +25% | 36.00 / 10.00 (4.00, 0) / 3,351 / 74.8 / 14.73 / 0 | 36.00 / 6.71 (0.71, 0) / 1,095 / 33.9 / 15.06 / 0 |
| Cap 2/yr @900 + 2,400 overflow | 36.00 / 15.10 (9.10, 4.00) / 1,364 / 52.4 / 14.75 / 0 | 36.00 / 7.95 (1.95, 1.91) / 980 / 27.7 / 15.05 / 0 |
| Hard cap 2/yr @900 | 36.00 / 10.00 (4.00, 4.00) / 13,596 / 93.7 / 14.76 / 77.7 | 36.00 / 7.91 (1.91, 1.91) / 1,091 / 28.9 / 15.05 / 8.3 |

Reading:

- **Nothing breaks except the hard cap — and it breaks exactly
  where iteration 28 said it would.** Built is 36.00 and seasonal
  14.72–14.76 (smart) / 15.05–15.06 (steady) in every arm; unlock
  week is price-invariant; no-target weeks are 0 in every arm with
  an overflow price. The hard cap reintroduces the dead-end the
  sink exists to remove: smart 77.7 targetless weeks, end pile
  13,596 (Δ +12,633 ± 119 vs flat 2,400), free > 900 for 93.7
  weeks; even steady villages sit targetless 8.3 weeks. A cap
  without an overflow price is rejected outright — the overflow
  is load-bearing, not a refinement.
- **Escalation fixes the count and breaks the drain; it is a
  horizon-dependent price.** From 900, smart cycles fall to 7.14
  (vs flat 900's 18.69, near flat 2,400's 6.77 — cadence restored
  to ~12 weeks/cycle after unlock) but the price passes the
  mirror at cycle 6 (2,775) and never stops: cycle spend 14,156
  is *below* flat 2,400's 16,243, the end pile is 3,046
  (Δ +2,083 ± 183), and free > 900 barely improves (57.9 vs
  58.9). In steady villages, which buy only ~2 cycles, the same
  schedule looks like flat 900's drain without its cadence (2.07
  cycles, end 636, free 26.4) — escalation helps villages that
  barely use the sink and punishes exactly the villages it exists
  for, and any longer horizon makes it worse, since the price is
  unbounded (cycle 10 from 900 is 6,675). Escalating from 2,400
  is pure loss in smart villages (4.00 cycles, end 3,351, free
  74.8) and inert in steady ones (0.71 cycles — the second,
  dearer cycle is rarely reached). Both escalations rejected.
- **Cap + overflow is the only variant that bounds the cheap
  degeneracy without stranding anyone — but it does not beat flat
  2,400 on drain.** Cheap cycles are calendar-rationed exactly as
  designed (smart 4.00 cheap of 9.10 cycles over the two
  post-unlock years; max cheap cadence 2/year by construction,
  vs flat 900's ~11/year), total smart landmarks 15.10 sit
  between flat 2,400 (12.77) and flat 900 (24.69), cadence ~9.6
  weeks/cycle, free > 900 improves on flat 2,400 (52.4 vs 58.9,
  Δ −6.5 ± 0.4) and no-target stays 0. But smart cycle spend
  (15,840) is below flat 2,400's and the horizon pile is higher
  (1,364 vs 963, Δ +401 ± 126 — part sawtooth phase, part the
  cheap subsidy simply being spent on more, cheaper cycles).
  Where it genuinely wins is honest-village access, iteration
  29's dear-price failure in miniature: steady cycles 1.95 vs
  0.72 at flat 2,400, villages completing zero cycles fall from
  29.1% to 0.5%, end 980 vs 1,079, free 27.7 vs 33.9 — most of
  flat 900's steady benefit (2.65 cycles, end 421) at a bounded
  cheap cadence. Cap sensitivity is monotone and mild: cap 1/year
  gives smart 7.98 cycles / end 1,055 / free 56.0 and steady 1.27
  / 1,238 / 30.7; cap 3/year smart 10.40 / 1,261 / 50.2, steady
  2.48 / 572 / 26.4 (same seeds) — the cap is a cadence dial, not
  a cliff, as long as overflow exists.

**Verdict (proposal only, default off, the Mayor's call):** iteration
29's flat 2,400 mirror price stands. Neither capped nor premium
variant dominates it: escalation trades the semantic degeneracy
for a worse long-run pile, and cap + overflow trades a higher
smart pile and still-inflated landmark count (15.10 vs 12.77) for
bounded cheap cadence and much better honest-village completion.
If the Mayor values that access — a sink steady villages actually
complete, cheap cycles rationed to a seasonal rhythm rather than
a monthly one — cap 2/year at 900 with 2,400 overflow is the
defensible form of a cheap entry price, and the only variant
measured that fixes the cheap degeneracy's cadence without
breaking built/seasonal/no-target. Escalation (either base) and
the hard cap are rejected. None of this is adopted by the
prototype; the variants default off everywhere and nothing is
posted or merged to the Village.

**Caveats:** same assumption table as above; only +25% escalation
and caps of 1/2/3 per year at a 900 base with 2,400 overflow were
measured (a gentler escalation, e.g. +10%, or overflow at 1,500,
would soften but not remove the unbounded-price / subsidy
shapes); the cap calendar is the simulation's 52-week year, so a
village unlocking late in a year gets its cheap allowance almost
immediately (steady villages' 1.91 cheap cycles are mostly one
year's allowance); tier stays `landmark` at every price, so cheap
cycles are still major-priced landmarks, merely rationed; the
fixed 600 pace-review threshold is unchanged and release counts
by variant were not separately measured; end pile at one horizon
is phase-sensitive (iteration 29) — free-weeks/cycles/spend lead;
residents stop joining after week 40; smart is 250 seeds;
spend-RNG divergence makes pairing exact for earning, approximate
thereafter; era-3 composition under the variants is untested
(code composes). Tests: 180 pass (68 engine + 5 simulation + 34
graphical + 73 balance), including 3 new ones (variant pricing
arithmetic + validation + default identity, escalation overshoot
+ cap/overflow rationing, hard-cap stranding + mirror-escalation
idling).

## Iteration 32 — 24 Dec 2026: cap+overflow composed with era 3

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 30's
cap+overflow arm (at most 2 cycles/year at 900, further cycles that
year at 2,400 overflow) composed with iteration 28's recommended
charter: finite era 3 behind the all-era2-landmarks gate, repeatable
sink behind the last finite (era-3) landmark as the permanent tail.
Iteration 30 left this composition untested ("code composes, numbers
don't exist"). `graphical-simulation.html`, `xp-engine.js`,
`balance-runs.js` and `balance-results.json` untouched; two balance
tests added pinning the composed behaviour.

**Hypothesis:** cap+overflow should compose without breaking the
built/seasonal/no-target invariants, because cycle pricing is
downstream of both gates (era-3 unlock, then last-finite-landmark).
The open questions are quantitative: in composition the sink unlocks
much later (smart week ~177 vs ~121 without era 3), so (a) the cheap
allowance has less horizon to act in, and (b) iteration 30's main
selling point — honest-village access (steady cycles 1.95 vs 0.72) —
may not materialise at all by week 208 if era-3 landmarks still gate
the sink in steady/borderline villages. A delayed era 3 is the one
arm where the sink (and its cheap allowance) is active *before* era 3
arrives, so that is where built could actually move.

**Method:** paired seeds (0-based), catalogue + fund every-4th +
release valve + era 2 (first-landmark unlock, mirror prices) + era 3
+ repeatable sink throughout, cycle pricing the only variable: flat
2,400 mirror vs cap 2/year at 900 + 2,400 overflow (flat 900 shown as
the unbounded-cheap reference where it differs). Main arm era-3
all-era2-landmarks gate, 208 weeks: smart 250, steady 1,000,
borderline (steady, Civic −10 points) 500. Sensitivities: era-3
first-era2-landmark gate (smart/steady, 208), era2-exhausted-delayed-26
(smart, 208), and longer horizons 260 weeks (all three villages) and
312 weeks (smart) to watch the cheap ration renew across year
boundaries. Paired Δ CI is ±1.96·SE of the per-seed difference vs flat
2,400 in the same gate. Flat-2,400 baselines reproduce iterations
28/29 exactly (smart composition 47.98 built / 11.04 landmarks / end
1,301, sink unlock week 177.1; steady 41.14 / 6.00 / 1,134, sink
locked; borderline 35.34 / 5.17 / 1,286, sink locked). Earning paired
Δs are spend-RNG divergence noise only (largest ≈ ±30 Timber).

208 weeks, era-3 all-era2-landmarks composition (finite built /
landmarks incl. cycles (cycles, of which cheap@900) / end balance
mean / weeks free Timber > 900 / seasonal bought / no-target weeks):

| Village | Flat 2,400 | Cap 2/yr @900 + 2,400 overflow | Flat 900 (ref) |
|---|---|---|---|
| Smart (250), sink wk 177.1 | 47.98 / 11.04 (2.04, 0) / 1,301 / 44.0 / 14.69 / 0 | 47.94 / 12.26 (3.26, 2.00) / 1,377 / 40.4 / 14.68 / 0 | 47.95 / 15.44 (6.44, 6.44) / 402 / 31.2 / 14.68 / 0 |
| Steady (1,000), sink locked | 41.14 / 6.00 (0, 0) / 1,134 / 26.3 / 14.85 / 0 | identical 1,000/1,000 seeds | identical |
| Borderline (500), sink locked | 35.34 / 5.17 (0, 0) / 1,286 / 26.7 / 14.96 / 0 | identical 500/500 seeds | identical |

Longer horizons and gate sensitivities (same format):

| Arm | Flat 2,400 | Cap+overflow |
|---|---|---|
| Smart 260 wk, all-gate | 48.00 / 15.31 (6.31, 0) / 1,359 / 68.7 / 18.68 / 0 | 48.00 / 17.94 (8.94, 4.00) / 1,082 / 62.4 / 18.66 / 0 |
| Smart 312 wk, all-gate | 48.00 / 19.77 (10.77, 0) / 982 / 91.9 / 22.67 / 0 | 48.00 / 23.45 (14.45, 6.00) / 1,180 / 83.7 / 22.66 / 0 |
| Steady 260 wk, all-gate (sink unlocks 7.5%, wk 258.0) | 46.98 / 7.98 (0.00, 0) / 1,129 / 35.0 / 18.83 / 0 | 46.98 / 7.99 (0.01, 0.01) / 1,122 / 35.0 / 18.83 / 0 (identical 992/1,000) |
| Borderline 260 wk, all-gate (sink locked) | 44.47 / 6.36 (0, 0) / 1,346 / 31.8 / 18.90 / 0 | identical 500/500 seeds |
| Smart 208 wk, era-3 first-gate (sink wk 176.9) | 47.98 / 11.07 (2.07, 0) / 1,274 / 43.6 / 14.52 / 0 | 48.00 / 12.24 (3.24, 2.00) / 1,443 / 39.9 / 14.52 / 0 |
| Steady 208 wk, era-3 first-gate (sink locked) | 44.01 / 5.10 (0, 0) / 1,198 / 12.0 / 14.94 / 0 | identical 1,000/1,000 seeds |
| Smart 208 wk, era 3 delayed-26 (sink wk 121.1, era 3 wk ~151) | 46.87 / 11.06 (3.06, 0) / 1,316 / 44.7 / 14.60 / 0 | 47.24 / 13.66 (5.26, 4.00) / 1,050 / 41.6 / 14.60 / 0 |

Reading:

- **It composes: no invariant breaks anywhere.** No-target weeks are
  exactly 0 in every village, gate and horizon (the overflow price
  keeps the tail nameable, as in iteration 30; the hard cap remains
  rejected and was not re-measured in composition). Seasonal redress
  moves by at most 0.02 in any arm (smart 208: 14.68 vs 14.69,
  Δ −0.01 ± 0.03; 260: Δ −0.02 ± 0.03; 312: Δ −0.02 ± 0.04 — no
  seasonal starvation). Finite built moves by at most 0.03 where era
  3 is pre-chartered (smart 208 Δ −0.03 ± 0.06; first-gate
  +0.02 ± 0.02; 260/312 exactly 48.00 in both arms), sink unlock week
  is pricing-invariant (177.1 all-gate, 176.9 first-gate, 121.1
  delayed, in both arms), and cheap cycles never exceed 2 in any
  52-week year in any seed (flat 900 reaches 8 cheap in one year by
  week 208 and 12 by week 260 in smart villages).
- **In composition, cap+overflow's honest-village access benefit is
  deferred past the horizon — era 3 gates it away.** Iteration 30's
  case for the cap was steady access (cycles 1.95 vs 0.72, zero-cycle
  villages 0.5% vs 29.1%). With era 3 in front, steady and borderline
  villages never unlock the sink by week 208 (era-3 landmarks
  remain), so cap+overflow is outcome-identical to flat 2,400 in
  1,000/1,000 steady and 500/500 borderline seeds — pre-chartering it
  is exactly free, but it also buys an honest village nothing within
  four years. The benefit only starts to appear at week 260, when
  7.5% of steady villages have finished the era-3 landmarks (mean
  unlock week 258.0): 8 of 1,000 buy a cheap cycle immediately on the
  carried fund balance (zero-cycle villages 99.2% vs 100%, cycles
  0.01, end Δ −7 ± 5), and borderline is still locked and identical
  at 260. Anyone adopting the cap *for access* in the composed
  charter is buying insurance for year 5+, not a year-4 effect.
- **What remains at 208–312 weeks is smart-village landmark
  inflation, rationed but cumulative.** Smart villages use the full
  cheap allowance every year it is available (2.00 cheap by 208, 4.00
  by 260, 6.00 by 312 — the allowance is never the binding constraint
  on *whether* cheap cycles happen, only on how many). Cycles run
  +1.23 ± 0.05 (208), +2.62 ± 0.06 (260), +3.68 ± 0.06 (312) vs flat
  2,400 — roughly +1.2–1.4 landmarks/year, every year, in exchange
  for free Timber > 900 improving by −3.60 ± 0.23 / −6.30 ± 0.41 /
  −8.19 ± 0.54 weeks and cycle spend roughly unchanged (4,834 vs
  4,886 at 208; 15,446 vs 15,149 at 260; 25,675 vs 25,843 at 312).
  The end pile does not reliably improve (Δ +76 ± 120 at 208,
  −278 ± 135 at 260, +198 ± 133 at 312 — iteration 29's sawtooth;
  free-weeks is the honest drain metric and it improves modestly and
  monotonically). Against flat 900 the ration clearly binds (smart
  260 cycles 8.94 vs 17.85, landmarks 17.94 vs 26.85, end 1,082 vs
  442): cap+overflow sits much closer to the mirror than to the cheap
  degeneracy, but it is still a permanent ~2-cheap-landmarks-a-year
  subsidy to the villages that need it least.
- **The gate choice does not interact with the cap; a charter lag
  does, in cap+overflow's favour on breadth.** First-gate era 3 is
  the same picture as all-gate (smart cycles 3.24 vs 2.07, end
  Δ +169 ± 110, free-weeks Δ −3.73 ± 0.23, seasonal identical; steady
  identical 1,000/1,000). Delayed era 3 is the only arm where built
  moves materially, and it moves *up*: cap+overflow built 47.24 vs
  46.87 flat (Δ +0.38 ± 0.15; era-3 built 11.25 vs 10.88), because
  cheap cycles during the lag (4.00 cheap across two year allowances)
  leave more Timber for era-3 breadth when it arrives, partially
  repairing the delayed charter's breadth loss (all-gate flat built
  is 47.98) — at the largest landmark inflation of any arm (13.66 vs
  11.06, Δ +2.60 ± 0.06) and end Δ −267 ± 134. Cap+overflow is mild
  insurance against a late era-3 charter, priced in landmarks.

**Verdict (proposal only, default off, the Mayor's call):** cap+overflow
composes cleanly with era 3 — built, seasonal and no-target
invariants all hold, in every gate and horizon measured — but
composition removes its best argument. Iteration 29/30's flat 2,400
mirror price stands for the composed charter: within any horizon
measured, the cap buys smart villages +1.2–1.4 extra landmarks a year
and a few fewer idle-pile weeks, buys honest villages nothing until
year 5 (era 3 stands in front of the sink), and does not reliably
lower the end pile. Cap 2/year at 900 with 2,400 overflow remains the
defensible form *if* the Mayor wants the delayed-charter insurance
(built +0.38 under a 26-week lag) or the year-5+ steady access, and
it remains the only cheap-entry form that bounds cadence without
stranding anyone; if era 3 is not adopted, iteration 30's verdict is
unchanged. None of this is adopted by the prototype; the variants
default off everywhere and nothing is posted or merged to the
Village.

**Caveats:** same assumption table as above; only cap 2/year at 900
with 2,400 overflow was composed (other caps/overflow prices from
iteration 30's sensitivity are unmeasured in composition, as is
escalation composed with era 3); the cap calendar is the simulation's
52-week year and the smart sink unlock (week ~177, year 4) gets a
full 2-cheap allowance immediately, front-loading the subsidy;
260/312-week horizons extrapolate 7-resident year-1 earning rates
(residents stop joining after week 40), so year-5/6 numbers are
shape, not forecast; smart built is at the 48-build ceiling, so the
cannibalisation test there is weak — the steady/borderline arms test
inertness and the delayed arm is where built could move (it moved
up); tier stays `landmark` at every price, so cheap cycles are still
major-priced landmarks, merely rationed; the fixed 600 pace-review
threshold is unchanged and release counts by arm were not separately
measured; end pile at one horizon is phase-sensitive — free-weeks/
cycles/spend lead; smart is 250 seeds; spend-RNG divergence makes
pairing exact for earning, approximate thereafter. Untested:
cap+overflow under premium era 3 / credit-cap defence / discretionary
band / repeatable medium lines, a hard cap in composition (rejected
in iteration 30, not re-measured), and any village-value function
that prices landmark cadence against drain. Tests: 182 pass (68
engine + 5 simulation + 34 graphical + 75 balance), including 2 new
ones (cap+overflow composed with era-3 all-gate: tail priced,
built/seasonal/no-target intact, steady inertness; cheap ration
renews across the year boundary at 260 weeks and never strands).

## Iteration 34 — 24 Dec 2026: escalation composed with era 3

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 30's
escalation (each successive cycle +25%, rounded to the nearest 75)
composed with iteration 28's recommended charter: finite era 3 behind
the all-era2-landmarks gate, repeatable sink behind the last finite
(era-3) landmark as the permanent tail. Iteration 30 measured two
escalation bases and rejected both without era 3 (from 900: cadence
restored, drain broken; from 2,400: pure loss), so neither is a
carried-forward recommendation — both are composed here, mirroring
iteration 32's cap+overflow composition, which left this arm untested.
`graphical-simulation.html`, `xp-engine.js`, `balance-runs.js` and
`balance-results.json` untouched; two balance tests added pinning the
composed behaviour.

**Hypothesis:** escalation should compose without breaking the
built/seasonal/no-target invariants, because cycle pricing is
downstream of both gates. The quantitative question is whether era 3
changes iteration 30's verdict: in composition the sink unlocks much
later (smart week ~177 vs ~121), so by week 208 the +25% schedule
from 900 has only reached ~1,725 — still below the mirror — and
escalation's overshoot may be deferred past the horizon rather than
removed. Escalation from 2,400 should idle from the first cycle.
Honest villages should again see nothing by week 208 (era 3 gates
the sink). A delayed era 3 is where built could move.

**Method:** paired seeds (0-based), catalogue + fund every-4th +
release valve + era 2 (first-landmark unlock, mirror prices) + era 3
+ repeatable sink throughout, cycle pricing the only variable: flat
2,400 mirror vs escalating 900 +25% vs escalating 2,400 +25%. Main
arm era-3 all-era2-landmarks gate, 208 weeks: smart 250, steady
1,000, borderline (steady, Civic −10 points) 500. Sensitivities:
260 weeks (all three villages), 312 weeks (smart), era-3
first-era2-landmark gate (smart/steady, 208), era2-exhausted-
delayed-26 (smart, 208), and escalation without era 3 at 260/312
weeks (smart; steady 260) — the 208-week no-era-3 arms are iteration
30's. Paired Δ CI is ±1.96·SE of the per-seed difference vs flat
2,400 in the same gate. Flat-2,400 baselines reproduce iterations
28/29/32 exactly (smart composition 47.98 built / 11.04 landmarks /
end 1,301, sink unlock week 177.1; steady 41.14 / 6.00 / 1,134, sink
locked; borderline 35.34 / 5.17 / 1,286, sink locked; smart 260
48.00 / 15.31 / 1,359; smart 312 48.00 / 19.77 / 982). Earning paired
Δs are spend-RNG divergence noise only (largest ≈ ±52 Timber).

208 weeks, era-3 all-era2-landmarks composition (finite built /
landmarks incl. cycles (cycles, of which at 900) / end balance mean
/ weeks free Timber > 900 / seasonal bought / no-target weeks):

| Village | Flat 2,400 | Escalating 900 +25% | Escalating 2,400 +25% |
|---|---|---|---|
| Smart (250), sink wk 177.1 | 47.98 / 11.04 (2.04, 0) / 1,301 / 44.0 / 14.69 / 0 | 47.97 / 13.01 (4.01, 1.00) / 991 / 34.5 / 14.68 / 0 | 47.97 / 10.94 (1.94, 0) / 954 / 45.7 / 14.70 / 0 |
| Steady (1,000), sink locked | 41.14 / 6.00 (0, 0) / 1,134 / 26.3 / 14.85 / 0 | identical 1,000/1,000 seeds | identical 1,000/1,000 seeds |
| Borderline (500), sink locked | 35.34 / 5.17 (0, 0) / 1,286 / 26.7 / 14.96 / 0 | identical 500/500 seeds | identical 500/500 seeds |

Longer horizons and gate sensitivities (same format):

| Arm | Flat 2,400 | Escalating 900 +25% | Escalating 2,400 +25% |
|---|---|---|---|
| Smart 260 wk, all-gate | 48.00 / 15.31 (6.31, 0) / 1,359 / 68.7 / 18.68 / 0 | 48.00 / 16.02 (7.02, 1.00) / 2,827 / 65.4 / 18.66 / 0 | 48.00 / 13.00 (4.00, 0) / 2,626 / 81.9 / 18.70 / 0 |
| Smart 312 wk, all-gate | 48.00 / 19.77 (10.77, 0) / 982 / 91.9 / 22.67 / 0 | 48.00 / 18.00 (9.00, 1.00) / 3,526 / 104.5 / 22.66 / 0 | 48.00 / 14.37 (5.37, 0) / 4,385 / 126.4 / 22.68 / 0 |
| Steady 260 wk, all-gate (sink unlocks 7.5%, wk 258.0) | 46.98 / 7.98 (0, 0) / 1,129 / 35.0 / 18.83 / 0 | 46.98 / 7.99 (0.01, 0.01) / 1,122 / 35.0 / 18.83 / 0 (identical 992/1,000) | identical 1,000/1,000 seeds |
| Borderline 260 wk, all-gate (sink locked) | 44.47 / 6.36 (0, 0) / 1,346 / 31.8 / 18.90 / 0 | identical 500/500 seeds | identical 500/500 seeds |
| Smart 208 wk, era-3 first-gate (sink wk 176.9) | 47.98 / 11.07 (2.07, 0) / 1,274 / 43.6 / 14.52 / 0 | 47.99 / 13.00 (4.00, 1.00) / 1,029 / 34.0 / 14.52 / 0 | 47.98 / 10.94 (1.94, 0) / 996 / 45.4 / 14.54 / 0 |
| Steady 208 wk, era-3 first-gate (sink locked) | 44.01 / 5.10 (0, 0) / 1,198 / 12.0 / 14.94 / 0 | identical 1,000/1,000 seeds | not run (sink locked) |
| Smart 208 wk, era 3 delayed-26 (sink wk 121.1, era 3 wk ~151) | 46.87 / 11.06 (3.06, 0) / 1,316 / 44.7 / 14.60 / 0 | 47.28 / 12.98 (4.58, 1.00) / 1,124 / 35.2 / 14.58 / 0 | 47.39 / 10.73 (2.25, 0) / 1,129 / 51.8 / 14.56 / 0 |
| Smart 260 wk, no era 3 (sink wk 121.1) | 36.00 / 17.00 (11.00, 0) / 1,115 / 82.4 / 18.76 / 0 | 36.00 / 15.00 (9.00, 1.00) / 4,243 / 97.2 / 18.74 / 0 | 36.00 / 11.82 (5.82, 0) / 1,802 / 117.1 / 18.72 / 0 |
| Smart 312 wk, no era 3 (sink wk 121.1) | 36.00 / 21.22 (15.22, 0) / 1,321 / 107.1 / 22.74 / 0 | 36.00 / 16.26 (10.26, 1.00) / 5,668 / 141.9 / 22.71 / 0 | 36.00 / 12.98 (6.98, 0) / 1,777 / 159.2 / 22.70 / 0 |
| Steady 260 wk, no era 3 (sink wk 187.3) | 36.00 / 9.55 (3.55, 0) / 1,151 / 57.2 / 19.05 / 0 | 36.00 / 11.31 (5.31, 1.00) / 1,479 / 43.5 / 19.03 / 0 | 36.00 / 8.74 (2.74, 0) / 1,502 / 65.4 / 19.05 / 0 |

Reading:

- **It composes: no invariant breaks anywhere.** No-target weeks are
  exactly 0 in every village, gate and horizon (the next cycle is
  always nameable, however dear — escalation strands the pile, never
  the fund). Seasonal redress moves by at most 0.04 in any arm
  (smart 208 Δ −0.01 ± 0.03 from 900, +0.01 ± 0.02 from 2,400; 312
  Δ −0.02 ± 0.04 / +0.01 ± 0.03 — no seasonal starvation). Finite
  built moves by at most 0.01 where era 3 is pre-chartered, sink
  unlock week is pricing-invariant (177.1 all-gate, 176.9 first-gate,
  121.1 delayed/no-era-3, in every arm), and exactly one cycle is
  ever bought at 900 (the first), so cheap cycles never exceed
  1/year in any seed — though early cycles bunch: up to 5 cycles in
  one 52-week year in smart villages under escalation from 900,
  vs 3 under flat 2,400.
- **At 208 weeks escalation from 900 looks like the best tail yet
  measured — because era 3 hides its overshoot past the horizon.**
  Smart cycles 4.01 vs flat 2.04 (Δ +1.97 ± 0.02, landmarks 13.01 vs
  11.04, cadence ~7.7 weeks/cycle after unlock vs flat's ~15), end
  pile 991 (Δ −311 ± 45), free > 900 34.5 weeks (Δ −9.52 ± 0.22) —
  a larger drain improvement than iteration 32's cap+overflow
  (cycles 3.26, end 1,377, free 40.4) and short of flat 900's
  degeneracy (cycles 6.44, end 402, free 31.2). But the schedule has
  not crossed the mirror yet: mean dearest cycle bought is 1,732
  and mean next-cycle cost 2,183, still below 2,400. The village is
  simply still in the cheap half of an unbounded schedule; without
  era 3 the same arm had already overshot by week 208 (iteration
  30: end 3,046, free 57.9).
- **Era 3 postpones the overshoot by about a year; it does not
  remove it.** By 260 weeks escalation from 900 ends at 2,827
  (Δ +1,468 ± 142 vs flat; cycle spend 13,643 is already below
  flat's 15,149, mean next cycle 4,293), keeping only a shrinking
  free-weeks edge (65.4 vs 68.7, Δ −3.30 ± 0.43). By 312 weeks it
  has fallen behind on every metric: cycles 9.00 vs flat 10.77
  (Δ −1.77 ± 0.05), end 3,526 (Δ +2,543 ± 129), free 104.5
  (Δ +12.56 ± 0.57), mean next cycle 6,675. The no-era-3 arms show
  the same endpoint reached earlier (312 weeks: end Δ +4,347 ± 397,
  free Δ +34.80 ± 0.48, mean next cycle 8,954) — composition shifts
  the schedule roughly two cycles later, nothing more. A permanent
  tail priced on an unbounded schedule eventually strands exactly
  the villages it exists for, era 3 or not.
- **Escalation from 2,400 is pure loss in composition too, at every
  horizon.** Smart 208: cycles 1.94 vs 2.04, free 45.7
  (Δ +1.63 ± 0.16; the lower end pile, 954, is sawtooth phase — a
  3,000 second cycle lands before the horizon). 260: cycles 4.00 vs
  6.31, end 2,626 (Δ +1,267 ± 132), free 81.9 (Δ +13.23 ± 0.38).
  312: cycles 5.37 vs 10.77 (Δ −5.40 ± 0.06), end 4,385
  (Δ +3,403 ± 389), free 126.4 (Δ +34.55 ± 0.41), mean next cycle
  8,012. It is worse than escalation from 900 on cycles and
  free-weeks everywhere and buys no honest-village access (below).
- **Honest villages get nothing within four years, same as
  cap+overflow.** Steady and borderline villages never unlock the
  sink by week 208, so both escalations are outcome-identical to
  flat 2,400 in 1,000/1,000 steady and 500/500 borderline seeds.
  At 260 weeks the 7.5% of steady villages that unlock (mean week
  258.0) behave exactly as under cap+overflow from 900 — 8 of 1,000
  buy the first 900 cycle immediately on the carried fund balance
  (cycles 0.01, end Δ −7 ± 5, identical 992/1,000) — while
  escalation from 2,400 is still identical in 1,000/1,000 (no
  unlocked village can yet afford a first 2,400 cycle). Borderline
  is locked and identical at 260 in both arms. Without era 3,
  steady villages at 260 do use the sink, and escalation from 900
  there is iteration 30's mixed picture (cycles 5.31 vs 3.55, free
  Δ −13.70 ± 0.23, but end 1,479 vs 1,151) — era 3 gates that
  access away until year 5+.
- **The gate choice does not interact; a charter lag does, in
  escalation's favour on breadth.** First-gate era 3 is the all-gate
  picture (smart cycles 4.00/1.94, end Δ −245 ± 65 / −278 ± 109,
  free Δ −9.60 ± 0.23 / +1.75 ± 0.17, seasonal identical; steady
  identical 1,000/1,000). Delayed era 3 is the only arm where built
  moves materially, and it moves up under both bases: from 900 built
  47.28 vs 46.87 flat (Δ +0.41 ± 0.13; era-3 built 11.29 vs 10.88)
  with the best drain of any delayed arm (cycles 4.58, end 1,124,
  free 35.2, Δ −9.58 ± 0.44); from 2,400 built 47.39
  (Δ +0.52 ± 0.12) but free 51.8 (Δ +7.08 ± 0.60) and cycles 2.25 —
  dearer lag cycles leave more Timber for era-3 breadth while
  idling it longer. Like cap+overflow (built Δ +0.38), escalation
  from 900 is mild insurance against a late era-3 charter, priced
  in landmarks (12.98 vs 11.06) and in the overshoot above.

**Verdict (proposal only, default off, the Mayor's call):** iteration
29/30/32's flat 2,400 mirror price stands for the composed charter,
and both escalations remain rejected in composition. Era 3 does not
rehabilitate escalation; it defers its failure past a 208-week
horizon, where escalation from 900 flatters to deceive (cycles 4.01,
free 34.5, end 991) before crossing over by 260 weeks and falling
behind flat on cycles, pile and free-weeks by 312 (9.00 / 3,526 /
104.5, next cycle 6,675). A permanent tail cannot carry an unbounded
price schedule; cap 2/year at 900 with 2,400 overflow (iteration 32)
remains the defensible cheap-entry form precisely because its cheap
subsidy is bounded and its overflow price never rises. Escalation
from 2,400 is rejected outright in every gate and horizon. None of
this is adopted by the prototype; the variants default off
everywhere and nothing is posted or merged to the Village.

**Caveats:** same assumption table as above; only +25% escalation
from 900 and 2,400 was composed (a gentler rate, e.g. +10%, would
defer the crossover further but keep the unbounded endpoint; a
capped escalation — +25% to a 2,400 ceiling — is a different,
untested mechanism and would need its own iteration); 260/312-week
horizons extrapolate 7-resident year-1 earning rates (residents stop
joining after week 40), so year-5/6 numbers are shape, not forecast;
smart built is at the 48-build ceiling, so the cannibalisation test
there is weak — the steady/borderline arms test inertness and the
delayed arm is where built could move (it moved up); tier stays
`landmark` at every price, so early escalating cycles are
major-priced landmarks; the fixed 600 pace-review threshold is
unchanged and release counts by arm were not separately measured;
end pile at one horizon is phase-sensitive — free-weeks/cycles/spend
lead (escalation from 2,400 at 208 is the cautionary case); smart is
250 seeds; spend-RNG divergence makes pairing exact for earning,
approximate thereafter. Untested: escalation under premium era 3 /
credit-cap defence / discretionary band / repeatable medium lines,
escalation combined with the cheap cap, a ceilinged escalation, and
any village-value function that prices landmark cadence against
drain. Tests: 184 pass (68 engine + 5 simulation + 34 graphical +
77 balance), including 2 new ones (escalation composed with era-3
all-gate: tail priced from both bases, built/seasonal/no-target
intact, steady inertness; unbounded price overshoots flat by 312
weeks).

## Iteration 35 — 24 Dec 2026: ceilinged escalation composed with era 3

**Implementation:** proposal only, defaults unchanged/off everywhere.
Iteration 34's one untested form: escalation with a ceiling. New
opt-in variant in `balance-runs.js`
(`repeatableLandmarkEscalationCeiling`, default null = iteration
30's unbounded escalation exactly, excluded from the RNG seed hash,
so arms replay paired village weeks). Declared mechanism: cycle
price escalates +25% per cycle from 900 (rounded to the nearest
75, as iteration 30) but is capped at the 2,400 mirror ceiling —
900 / 1,125 / 1,425 / 1,725 / 2,175 / 2,400 / 2,400 … — flat at
mirror parity from the sixth cycle on, never dearer than a finite
landmark. The ceiling caps the base/escalated price only; a
cheap-cap overflow price is flat and unaffected (combination
unmeasured). It requires a positive escalation (a ceiling alone is
rejected). Tier, gate and the fixed 600 pace-review threshold are
unchanged; summary/summarise carry `escalationCeiling`;
deterministic sequence in
`deterministic().repeatableLandmark.cycleVariants.ceilingedEscalatingFrom900`.
`graphical-simulation.html`, `xp-engine.js` and
`balance-results.json` untouched. Default behaviour is
seed-identical to the pre-iteration code: SHA-256 over outcomes,
catalogue logs, review logs and weekly fund state for 6 configs
(steady / smart / era-3-all steady / quiet / plain steady /
sink-on-at-default-price smart, 208 weeks) × 50 seeds is
`94d4dbfe…ee523` before and after the edit.

**Hypothesis:** iteration 34 rejected escalation because the
unbounded schedule overshoots (ahead of flat at 208 weeks in
composition, behind on cycles/pile/free-weeks by 312). A 2,400
ceiling should remove the overshoot by construction while keeping
the cheap ramp's drain: the subsidy against flat is then finite
and one-time (the first five cycles cost 7,350 vs 12,000 at flat,
a 4,650 discount, ≈1.9 flat cycles), so the cycle-count offset
should stabilise rather than grow (unlike cap+overflow's renewing
2-cheap-a-year subsidy) and long-run spend should reconverge to
flat's. Honest villages should again see nothing by week 208
(era 3 gates the sink).

**Method:** paired seeds (0-based), catalogue + fund every-4th +
release valve + era 2 (first-landmark unlock, mirror prices) +
era 3 all-era2-landmarks gate + repeatable sink throughout, cycle
pricing the only variable: flat 2,400 mirror vs ceilinged
escalation (900 +25%, ceiling 2,400) vs cap 2/year at 900 + 2,400
overflow (iteration 32) vs unbounded escalation from 900
(iteration 34, reference). Smart 250 seeds to 312 weeks, steady
1,000 and borderline (steady, Civic −10 points) 500 to 260 weeks;
208/260/312-week figures are exact prefixes of the max-horizon
run (weeks are excluded from the seed hash; prefix identity
verified). Paired Δ CI is ±1.96·SE of the per-seed difference vs
flat 2,400. Baselines reproduce iterations 32/34 exactly (flat
smart 208 built 47.98 / landmarks 11.04 / end 1,301, sink unlock
week 177.1; steady 41.14 / 6.00 / 1,134, sink locked; borderline
35.34 / 5.17 / 1,286, sink locked; cap+overflow smart 208 47.94 /
12.26 / 1,377, 260 48.00 / 17.94 / 1,082, 312 48.00 / 23.45 /
1,180; unbounded smart 208 47.97 / 13.01 / 991, 312 48.00 / 18.00 /
3,526). Earning paired Δs are spend-RNG divergence noise only
(largest ≈ ±52 Timber).

208 weeks, era-3 all-era2-landmarks composition (finite built /
landmarks incl. cycles (cycles, of which below mirror) / end
balance mean / weeks free Timber > 900 / seasonal bought /
no-target weeks; unbounded escalation is outcome-identical to
ceilinged at 208 weeks in every village — no village has bought a
sixth cycle yet, mean next cycle 2,171 ceilinged vs 2,183
unbounded):

| Village | Flat 2,400 | Ceilinged esc. 900 +25% → 2,400 | Cap 2/yr @900 + 2,400 overflow |
|---|---|---|---|
| Smart (250), sink wk 177.1 | 47.98 / 11.04 (2.04, 0) / 1,301 / 44.0 / 14.69 / 0 | 47.97 / 13.01 (4.01, 4.01) / 991 / 34.5 / 14.68 / 0 | 47.94 / 12.26 (3.26, 2.00) / 1,377 / 40.4 / 14.68 / 0 |
| Steady (1,000), sink locked | 41.14 / 6.00 (0, 0) / 1,134 / 26.3 / 14.85 / 0 | identical 1,000/1,000 seeds | identical 1,000/1,000 seeds |
| Borderline (500), sink locked | 35.34 / 5.17 (0, 0) / 1,286 / 26.7 / 14.96 / 0 | identical 500/500 seeds | identical 500/500 seeds |

Longer horizons (same format; unbounded shown for the overshoot
contrast):

| Arm | Flat 2,400 | Ceilinged escalation | Cap+overflow | Unbounded esc. |
|---|---|---|---|---|
| Smart 260 wk, all-gate | 48.00 / 15.31 (6.31, 0) / 1,359 / 68.7 / 18.68 / 0 | 48.00 / 17.23 (8.23, 5.00) / 1,377 / 58.7 / 18.67 / 0 | 48.00 / 17.94 (8.94, 4.00) / 1,082 / 62.4 / 18.66 / 0 | 48.00 / 16.02 (7.02, 5.00) / 2,827 / 65.4 / 18.66 / 0 |
| Smart 312 wk, all-gate | 48.00 / 19.77 (10.77, 0) / 982 / 91.9 / 22.67 / 0 | 48.00 / 21.68 (12.68, 5.00) / 1,022 / 82.2 / 22.66 / 0 | 48.00 / 23.45 (14.45, 6.00) / 1,180 / 83.7 / 22.66 / 0 | 48.00 / 18.00 (9.00, 5.00) / 3,526 / 104.5 / 22.66 / 0 |
| Steady 260 wk, all-gate (sink unlocks 7.5%, wk 258.0) | 46.98 / 7.98 (0, 0) / 1,129 / 35.0 / 18.83 / 0 | 46.98 / 7.99 (0.01, 0.01) / 1,122 / 35.0 / 18.83 / 0 (identical 992/1,000) | same as ceilinged | same as ceilinged |
| Borderline 260 wk, all-gate (sink locked) | 44.47 / 6.36 (0, 0) / 1,346 / 31.8 / 18.90 / 0 | identical 500/500 seeds | identical 500/500 seeds | identical 500/500 seeds |

Reading:

- **It composes: no invariant breaks anywhere.** No-target weeks
  are exactly 0 in every village and horizon (the next cycle is
  always nameable, and now never dearer than the mirror). Seasonal
  redress moves by at most 0.02 (smart Δ −0.01 ± 0.03 at 208,
  −0.02 ± 0.03 at 260, −0.02 ± 0.04 at 312 — no seasonal
  starvation). Finite built moves by −0.01 ± 0.03 at 208 and is
  exactly 48.00 in both arms at 260/312; sink unlock week is
  pricing-invariant (177.1 smart, 258.0 in the 7.5% of steady
  villages unlocked by 260, locked in borderline). No cycle in
  any seed costs more than 2,400 (mean dearest cycle 1,732 at
  208, 2,400 by 260, vs unbounded's 3,463 / 5,400), and exactly
  one cycle is ever bought at 900.
- **The ceiling removes the overshoot completely — escalation's
  failure was the unbounded tail, not the ramp.** Ceilinged and
  unbounded are identical at 208 weeks (both still on the ramp:
  cycles 4.01, end 991, free 34.5), then diverge exactly where
  iteration 34 said unbounded breaks: by 260 weeks ceilinged
  cycles 8.23 vs unbounded 7.02 (Δ +1.22 ± 0.05), end 1,377 vs
  2,827 (Δ −1,450 ± 124), free 58.7 vs 65.4 (Δ −6.70 ± 0.31); by
  312 cycles 12.68 vs 9.00 (Δ +3.68 ± 0.06), end 1,022 vs 3,526
  (Δ −2,504 ± 137), free 82.2 vs 104.5 (Δ −22.3 ± 0.5), next
  cycle 2,400 vs 6,675. Against flat, ceilinged never crosses
  over: cycles stay ahead (+1.97 ± 0.02 / +1.92 ± 0.05 /
  +1.91 ± 0.05 at 208/260/312) and free > 900 stays ~10 weeks
  lower (−9.52 ± 0.22 / −9.99 ± 0.34 / −9.71 ± 0.40), where
  unbounded fell behind flat on every metric by 312.
- **The subsidy is finite and one-time, so the offset stabilises
  instead of compounding.** Exactly 5.00 below-mirror cycles are
  ever bought (by week 260 in every smart village; the ramp is
  spent), totalling the fixed 4,650 discount, and the cycle
  offset is +1.97 → +1.92 → +1.91 across horizons while cycle
  spend reconverges to flat's (+317 ± 43 at 208, −42 ± 110 at
  260, −61 ± 125 at 312) and the end pile is sawtooth-neutral
  after 208 (Δ −311 ± 44 / +18 ± 104 / +40 ± 109). Long-run
  cadence returns to the mirror's (12.68 cycles in the 135
  post-unlock weeks to week 312, ~10.6 weeks/cycle vs flat's
  ~12.5 — the whole difference is the one-time ramp). Early
  cycles still bunch (up to 5 in one 52-week year on the ramp,
  as unbounded; flat reaches 3 by 208 and 5 by 260), so the
  cadence cost is front-loaded, not permanent.
- **Against cap+overflow it is the bounded form of the same cheap
  entry, and it drains at least as well.** Cap+overflow's subsidy
  renews (cheap cycles 2.00 / 4.00 / 6.00 at 208/260/312), so its
  cycle offset keeps growing (+1.23 / +2.62 / +3.68 vs flat)
  where ceilinged's is fixed at ~+1.9: ceilinged buys more cycles
  than cap at 208 (Δ +0.74 ± 0.05, end Δ −387 ± 124) and fewer
  thereafter (260 Δ −0.70 ± 0.06; 312 Δ −1.77 ± 0.06), yet idles
  free Timber less at every horizon (free Δ vs cap −5.91 ± 0.24 /
  −3.69 ± 0.42 / −1.52 ± 0.54) with end pile lower at 208 and
  312 and higher at 260 (sawtooth phase; cycle spend within
  ±370 of cap's throughout). If a cheap entry price is wanted,
  the ceiling buys cap+overflow's drain for a one-time
  five-cycle ramp instead of a permanent two-cheap-landmarks-a-
  year ration — at the cost of five below-mirror landmarks
  arriving early and bunched, rather than two a year.
- **Honest villages get nothing within four years, same as every
  cheap-entry form in composition.** Steady and borderline
  villages never unlock the sink by week 208, so ceilinged
  escalation is outcome-identical to flat 2,400 in 1,000/1,000
  steady and 500/500 borderline seeds. At 260 weeks the 7.5% of
  steady villages that unlock (mean week 258.0) behave exactly
  as under cap+overflow and unbounded escalation — 8 of 1,000 buy
  the first 900 cycle immediately on the carried fund balance
  (cycles 0.01, end Δ −7 ± 5, identical 992/1,000); borderline
  is locked and identical at 260. Era 3 gates the access argument
  away until year 5+, whichever cheap form is chosen; what the
  ceiling changes is only what smart villages' tail costs.

**Verdict (proposal only, default off, the Mayor's call):** the
ceiling rehabilitates escalation. Iteration 34's rejection was of
the unbounded schedule, and capping it at the mirror removes the
overshoot entirely: ceilinged escalation is ahead of flat 2,400 on
cycles and free-weeks at every horizon measured, never strands
the pile, and its entire cost is a finite, one-time ramp — five
below-mirror landmarks (900 → 2,175), a fixed 4,650 subsidy, and
a permanent ~+1.9 landmark offset, after which the tail is the
mirror price exactly. It is the best cheap-entry form measured,
preferred over cap 2/year + overflow (iteration 32), whose
subsidy and landmark inflation renew every year for no better
drain. Flat 2,400 nevertheless stands as the default
recommendation if landmark-tier parity from the first cycle is
the value: the ceiling still gives honest villages nothing within
four years in composition, still opens with a major-priced
landmark, and still bunches early cycles (~7.7 weeks/cycle to
week 208). If the Mayor wants the cheap entry and the faster drain,
ceilinged escalation — not the cap, not unbounded escalation —
is the defensible form. None of this is adopted by the prototype;
the variant defaults off everywhere and nothing is posted or
merged to the Village.

**Caveats:** same assumption table as above; only +25% from 900
to a 2,400 ceiling was measured (other rates, bases or ceilings —
e.g. +10%, or a 1,500 ceiling that never reaches parity — are
untested, as is ceilinged escalation combined with the cheap cap,
whose flat overflow price the ceiling does not cap); era-3
first-gate and delayed-era-3 compositions were not re-measured
(all-gate only — the ramp is identical to unbounded until the
sixth cycle, but iteration 34's delayed arm buys 4.58 cycles by
208, so some villages would reach the ceiling there); 260/312-week
horizons extrapolate 7-resident year-1 earning rates (residents
stop joining after week 40), so year-5/6 numbers are shape, not
forecast; smart built is at the 48-build ceiling, so the
cannibalisation test there is weak — the steady/borderline arms
test inertness; tier stays `landmark` at every price, so ramp
cycles are below-mirror landmarks; the fixed 600 pace-review
threshold is unchanged and release counts by arm were not
separately measured; end pile at one horizon is phase-sensitive —
free-weeks/cycles/spend lead; smart is 250 seeds; spend-RNG
divergence makes pairing exact for earning, approximate
thereafter. Untested: ceilinged escalation under premium era 3 /
credit-cap defence / discretionary band / repeatable medium
lines, and any village-value function that prices landmark
cadence against drain. Tests: 186 pass (68 engine + 5 simulation
+ 34 graphical + 79 balance), including 2 new ones (ceiling
pricing arithmetic + validation + default identity;
ceilinged escalation composed with era-3 all-gate: ramp capped at
2,400, built/seasonal/no-target intact, steady/borderline
inertness).

## Iteration 36 — 24 Dec 2026: ceilinged escalation + cheap cap composed with era 3

**Implementation:** proposal only, defaults unchanged/off everywhere.
Iteration 35's named untested combination: ceilinged escalation
(+25%/cycle from 900, capped at the 2,400 mirror) plus the cheap
cap (at most 2 ramp-priced cycles per 52-week year, further cycles
that year at the flat 2,400 overflow). No new option was needed —
the existing four (`repeatableLandmarkCost` /
`repeatableLandmarkEscalation` /
`repeatableLandmarkEscalationCeiling` /
`repeatableLandmarkCheapCapPerYear` +
`repeatableLandmarkOverflowCost`, all default off/null and excluded
from the RNG seed hash) already compose in
`repeatableLandmarkCycleCost`: the cap is checked first (overflow
price, flat, never ceiling-capped), otherwise the ceilinged ramp
price for the global cycle count. Declared semantics, inherited
from iterations 30/35 rather than newly chosen: the cheap slot
renews each year, but the ramp index counts *every* cycle bought,
so an overflow purchase burns a ramp step (first year: 900 /
1,125 / 2,400 overflow … — the 1,425 step is skipped, and the next
year's ramp resumes at 1,725). Added: an explanatory comment and
the deterministic first-year price table
(`deterministic().repeatableLandmark.cycleVariants.ceilingedCheapCapFirstYearPrices`
= [900, 1125, 2400, 2400, 2400, 2400]); no engine logic changed.
`graphical-simulation.html`, `xp-engine.js`, `balance-results.json`
and `README.md` untouched (iterations 32/34/35 likewise left the
README variant summary at iteration 30). Default behaviour is
seed-identical before and after the edit: SHA-256 over outcomes,
catalogue logs and weekly fund state for 6 configs (steady /
smart / era-3-all steady / quiet / plain steady /
sink-on-at-default-price smart, 208 weeks) × 50 seeds is
`fed0d54f…df2` both ways.

**Hypothesis:** iteration 35 preferred ceilinged escalation over
cap+overflow because its subsidy is finite and one-time (five
below-mirror cycles, 4,650) while the cap's renews (2 cheap a
year, forever). The open question was whether composing them
reintroduces a renewing subsidy through the cap's flat overflow
price, which the ceiling does not cap — or whether the cap
instead improves the ceilinged form by bounding its one blemish,
the bunched ramp (up to 5 below-mirror cycles in a single year,
~7.7 weeks/cycle to week 208). Honest villages should again see
nothing by week 208 (era 3 gates the sink).

**Method:** paired seeds (0-based), catalogue + fund every-4th +
release valve + era 2 (first-landmark unlock, mirror prices) +
era 3 all-era2-landmarks gate + repeatable sink throughout, cycle
pricing the only variable: flat 2,400 mirror vs ceilinged
escalation (iteration 35) vs cap 2/year at 900 + 2,400 overflow
(iteration 32) vs the combination. Smart 250 seeds to 312 weeks,
steady 1,000 and borderline (steady, Civic −10 points) 500 to 260
weeks; 208/260/312-week figures are exact prefixes of the
max-horizon run. Paired Δ CI is ±1.96·SE of the per-seed
difference. Baselines reproduce iteration 35 exactly before the
combination is read (flat smart 208 built 47.98 / landmarks 11.04
/ end 1,301, sink unlock week 177.1; ceilinged 47.97 / 13.01 /
991; cap+overflow 47.94 / 12.26 / 1,377; smart 260 and 312 and
steady/borderline likewise, incl. ceilinged 312 cycles 12.68 /
end 1,022 / free 82.2 vs flat 10.77 / 982 / 91.9). Combo-vs-flat
earning Δ is spend-RNG divergence noise only (−3.9 Timber mean,
smart 312).

208 weeks, era-3 all-era2-landmarks composition (finite built /
landmarks incl. cycles (cycles, of which below mirror) / end
balance mean / weeks free Timber > 900 / seasonal bought /
no-target weeks):

| Village | Flat 2,400 | Ceilinged esc. | Cap+overflow | Combo |
|---|---|---|---|---|
| Smart (250), sink wk 177.1 | 47.98 / 11.04 (2.04, 0) / 1,301 / 44.0 / 14.69 / 0 | 47.97 / 13.01 (4.01, 4.01) / 991 / 34.5 / 14.68 / 0 | 47.94 / 12.26 (3.26, 2.00) / 1,377 / 40.4 / 14.68 / 0 | 47.98 / 12.13 (3.13, 2.00) / 1,445 / 39.7 / 14.69 / 0 |
| Steady (1,000), sink locked | 41.14 / 6.00 (0, 0) / 1,134 / 26.3 / 14.85 / 0 | identical 1,000/1,000 seeds | identical | identical |
| Borderline (500), sink locked | 35.34 / 5.17 (0, 0) / 1,286 / 26.7 / 14.96 / 0 | identical 500/500 seeds | identical | identical |

Longer horizons (same format):

| Arm | Flat 2,400 | Ceilinged esc. | Cap+overflow | Combo |
|---|---|---|---|---|
| Smart 260 wk, all-gate | 48.00 / 15.31 (6.31, 0) / 1,359 / 68.7 / 18.68 / 0 | 48.00 / 17.23 (8.23, 5.00) / 1,377 / 58.7 / 18.67 / 0 | 48.00 / 17.94 (8.94, 4.00) / 1,082 / 62.4 / 18.66 / 0 | 48.00 / 16.95 (7.95, 3.87) / 998 / 61.8 / 18.67 / 0 |
| Smart 312 wk, all-gate | 48.00 / 19.77 (10.77, 0) / 982 / 91.9 / 22.67 / 0 | 48.00 / 21.68 (12.68, 5.00) / 1,022 / 82.2 / 22.66 / 0 | 48.00 / 23.45 (14.45, 6.00) / 1,180 / 83.7 / 22.66 / 0 | 48.00 / 21.08 (12.08, 3.87) / 1,409 / 86.5 / 22.65 / 0 |
| Steady 260 wk, all-gate (sink unlocks 7.5%, wk 258.0) | 46.98 / 7.98 (0, 0) / 1,129 / 35.0 / 18.83 / 0 | 46.98 / 7.99 (0.01, 0.01) / 1,122 / 35.0 / 18.83 / 0 (identical 992/1,000) | same as ceilinged | same as ceilinged |
| Borderline 260 wk, all-gate (sink locked) | 44.47 / 6.36 (0, 0) / 1,346 / 31.8 / 18.90 / 0 | identical 500/500 seeds | identical 500/500 seeds | identical 500/500 seeds |

Reading:

- **It composes: no invariant breaks anywhere.** No-target weeks
  are exactly 0 in every village and horizon (the overflow price
  keeps the tail nameable, and no combo cycle in any seed costs
  more than 2,400 — overflow and ceiling coincide at the mirror).
  Seasonal redress moves by at most 0.02 vs flat (combo Δ −0.00 ±
  0.02 / −0.02 ± 0.03 / −0.02 ± 0.04 at 208/260/312 — no seasonal
  starvation). Finite built is 47.98 at 208 (Δ +0.00 ± 0.04 vs
  flat) and exactly 48.00 in every arm at 260/312; sink unlock
  week is pricing-invariant (177.1 smart, 258.0 in the 7.5% of
  steady villages unlocked by 260, locked in borderline). Below-
  mirror cycles never exceed 2 in any 52-week year in any seed
  (ceilinged-only reaches 5), though total cycles still bunch via
  overflow (max 4/year at 208, 5/year by 260, as flat).
- **The flat overflow does not reintroduce a renewing subsidy —
  it shrinks the one-time subsidy.** The slot renews yearly, but
  the price inside it is the global ramp, which rises regardless
  of slot and reaches the ceiling at the sixth cycle; overflow
  cycles (combo mean 1.13 / 3.95 / 6.08 at 208/260/312) all pay
  the full 2,400 mirror, a discount of exactly 0. Worse for the
  subsidy, each overflow purchase burns a ramp step, so combo
  villages never collect the full ramp: below-mirror cycles are
  2.00 / 3.87 / 3.87 (3 in 33/250 smart villages, 4 in 217/250,
  never 5) and the total discount vs flat is 2,775 / 3,586 /
  3,586 (range 3,000–3,675 at 312) — finite, spent by week 260,
  and 1,064 ± 28 *less* than ceilinged-only's fixed 4,650, where
  cap+overflow's renewing subsidy reaches 3,000 / 6,000 / 9,000
  over the same horizons. The renewing-subsidy failure needs an
  overflow price *below* the mirror (then every post-cap cycle is
  discounted forever); at overflow = ceiling = 2,400 there is
  nothing left to renew.
- **What the cap buys is cadence smoothing, paid for in drain.**
  Against ceilinged-only the combo spreads its below-mirror
  cycles over at least two years (≤2/year vs 5 in one year) and
  cuts the subsidy by ~23%, but it is behind on every drain
  metric at every horizon: cycles Δ −0.88 ± 0.04 / −0.28 ± 0.06 /
  −0.60 ± 0.06, free > 900 Δ +5.21 ± 0.21 / +3.14 ± 0.37 /
  +4.33 ± 0.59 weeks, cycle spend 4,742 / 15,499 / 25,416 vs
  ceilinged's 5,203 / 15,107 / 25,782, end pile higher at 208
  (Δ +455 ± 94) and 312 (Δ +387 ± 129) and lower at 260
  (Δ −378 ± 118, sawtooth phase). Against flat it keeps about
  two-thirds of ceilinged's edge (cycles +1.10 / +1.64 / +1.32
  vs ceilinged's +1.97 / +1.92 / +1.91; free −4.30 / −6.86 /
  −5.38 weeks vs −9.52 / −9.99 / −9.71). Against cap+overflow it
  is the bounded form of that too — cycles Δ −0.13 / −0.98 /
  −2.36 and subsidy 5,414 less by 312 — but by 312 it idles more
  than the cap as well (free Δ +2.81 ± 0.58), having given up the
  renewing cheap cycles that kept the cap draining.
- **Honest villages get nothing within four years, same as every
  cheap-entry form in composition.** Steady and borderline
  villages never unlock the sink by week 208, so the combo is
  outcome-identical to flat 2,400 in 1,000/1,000 steady and
  500/500 borderline seeds. At 260 weeks the 7.5% of steady
  villages that unlock behave exactly as under ceilinged-only and
  cap+overflow — 8 of 1,000 buy the first 900 cycle immediately
  on the carried fund balance (cycles 0.01, end Δ −7 ± 5,
  identical 992/1,000, combo-vs-ceilinged Δ exactly 0);
  borderline is locked and identical at 260. The cap never binds
  for an honest village in any horizon measured, so the
  combination changes only what smart villages' tail costs.

**Verdict (proposal only, default off, the Mayor's call):** the
combination is safe but not an improvement — reject it in favour
of ceilinged escalation alone. Iteration 35's caveat is resolved
in the reassuring direction: with overflow at the mirror, the
cheap cap cannot renew the subsidy, because the ramp index is
global and overflow purchases burn ramp steps; the combo's
discount is finite (3,586 mean), smaller than ceilinged-only's
(4,650), and spent by week 260. But that is precisely why it
drains worse: the cap's only effect is to ration and partially
cancel the ramp, trading ~4.3 free-weeks and 0.6 cycles at 312
weeks for below-mirror cadence bounded at 2/year instead of 5
bunched. If the bunching is the binding objection to ceilinged
escalation, the combo is the defensible smoothing — bounded
subsidy, bounded cheap cadence, no invariant broken — but on
iteration 35's values (drain per unit of landmark inflation)
ceilinged escalation alone remains the preferred cheap-entry
form, cap+overflow remains the renewing-subsidy form, and flat
2,400 stands as the default if mirror parity from the first cycle
is the value. None of this is adopted by the prototype; the
variants default off everywhere and nothing is posted or merged
to the Village.

**Caveats:** same assumption table as above; only cap 2/year with
2,400 overflow on the +25%-from-900-to-2,400 ramp was measured.
Untested neighbours: overflow below the mirror (e.g. 1,500 — by
construction a renewing discount on every post-cap cycle, the
failure this iteration ruled out only at overflow = 2,400); caps
of 1 or 3/year in combination; the alternative ramp semantics
where escalation counts only ramp-priced cycles (all five
below-mirror cycles preserved and spread over ≥3 years — a
different mechanism from the inherited global count, likely
between combo and ceilinged-only on drain); a hard cap on the
ceilinged ramp (overflow null — iteration 30's stranding,
not re-measured); other escalation rates/bases/ceilings; era-3
first-gate and delayed-era-3 compositions (all-gate only).
260/312-week horizons extrapolate 7-resident year-1 earning rates
(residents stop joining after week 40), so year-5/6 numbers are
shape, not forecast; smart built is at the 48-build ceiling, so
the cannibalisation test there is weak — the steady/borderline
arms test inertness; tier stays `landmark` at every price, so
ramp cycles are below-mirror landmarks; the fixed 600
pace-review threshold is unchanged and release counts by arm were
not separately measured; end pile at one horizon is
phase-sensitive — free-weeks/cycles/spend lead; smart is 250
seeds; spend-RNG divergence makes pairing exact for earning,
approximate thereafter. Untested: the combination under premium
era 3 / credit-cap defence / discretionary band / repeatable
medium lines, and any village-value function that prices
landmark cadence against drain. Tests: 188 pass (68 engine + 5
simulation + 34 graphical + 81 balance), including 2 new ones
(combination pricing arithmetic + validation + default identity;
combination composed with era-3 all-gate: subsidy bounded and
shrunk, below-mirror cadence ≤2/year, built/seasonal/no-target
intact, steady/borderline inertness).

## Iteration 37 — 24 Dec 2026: first-gate / delayed era-3 composition

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iterations
35/36 measured ceilinged escalation (900 +25%/cycle, capped at the
2,400 mirror) and flat 2,400 only behind era 3's all-era2-landmarks
gate, leaving first-gate and delayed-era-3 compositions unmeasured
for the preferred forms (iterations 32/34 covered those gates at
208 weeks for cap+overflow and unbounded escalation only). The
existing `era3Unlock` options already express every gate, so this
iteration crosses gate × pricing: era 3 behind (a) all era-2
landmarks (the iteration 35/36 baseline), (b) the first era-2
landmark, (c) era-2 exhaustion, (d) era-2 exhaustion + 26 weeks
(the charter lag), each with the repeatable sink behind the last
available finite landmark, priced flat 2,400 or ceilinged
escalation. `graphical-simulation.html`, `xp-engine.js`,
`balance-runs.js`, `balance-results.json` and `README.md` untouched;
two balance tests added pinning the first-gate and delayed arms.

**Hypothesis:** first-gate should not interact with pricing (the
sink still unlocks after the last finite landmark, just with era-3
breadth competing earlier — iteration 27's breadth-for-landmarks
trade), while delayed era 3 is the one gate where the sink is
active *before* era 3 arrives, so cheap cycles could finally reach
honest villages inside four years — at the price of the breadth
the delay withholds. The question is whether either gate improves
drain/cadence/free outcomes over the all-gate baselines, or merely
defers/flatters them.

**Method:** paired seeds (0-based), catalogue + fund every-4th +
release valve + era 2 (first-landmark unlock, mirror prices) +
era 3 + repeatable sink throughout, gate and cycle pricing the
only variables. Smart 250 seeds to 312 weeks, steady 1,000 and
borderline (steady, Civic −10 points) 500 to 260 weeks; 208/260/312
figures are exact prefixes of the max-horizon run. Paired Δ CI is
±1.96·SE of the per-seed difference; the interaction term is
(ceilinged−flat at a gate) − (ceilinged−flat at all-gate), per seed.
Baselines reproduce prior iterations exactly before any new arm is
read: all-gate flat smart 208 built 47.98 / landmarks 11.04 / end
1,301 / free 44.0, sink week 177.1; all-gate ceilinged 47.97 /
13.01 / 991 / 34.5, 260 cycles 8.23 / end 1,377 / free 58.7, 312
cycles 12.68 / end 1,022 / free 82.2 (iteration 35); steady all-gate
208 41.14 / 6.00 / 1,134, sink locked, 260 46.98 / 7.98 / 1,129
(sink unlocks 7.5%, week 258.0); borderline 208 35.34 / 5.17 /
1,286 and 260 44.47 / 6.36 / 1,346, sink locked; first-gate flat
smart 208 47.98 / 11.07 / 1,274 / free 43.6 / seasonal 14.52 and
steady 44.01 / 5.10 / 1,198 / free 12.0 (iteration 32), borderline
41.35 / 4.00 / 1,450 (iteration 28); delayed flat smart 208 46.87 /
11.06 / 1,316 / free 44.7 / seasonal 14.60 (iterations 32/34), and
first-gate ceilinged smart 208 (47.99 / 13.00 / 1,029 / free 34.0)
replays iteration 34's unbounded arm exactly, as it must while
still on the ramp. Earning paired Δs are spend-RNG divergence
noise only (largest ≈ ±52 Timber).

208 weeks (finite built / landmarks incl. cycles (cycles, of which
below mirror) / end balance mean / weeks free Timber > 900 /
seasonal bought / no-target weeks; era-3 and sink unlock weeks in
the reading):

| Village / gate | Flat 2,400 | Ceilinged esc. 900 +25% → 2,400 |
|---|---|---|
| Smart all-gate, sink wk 177.1 | 47.98 / 11.04 (2.04, 0) / 1,301 / 44.0 / 14.69 / 0 | 47.97 / 13.01 (4.01, 4.01) / 991 / 34.5 / 14.68 / 0 |
| Smart first-gate, sink wk 176.9 | 47.98 / 11.07 (2.07, 0) / 1,274 / 43.6 / 14.52 / 0 | 47.99 / 13.00 (4.00, 4.00) / 1,029 / 34.0 / 14.52 / 0 |
| Smart exhausted-gate, sink wk 162.6 | 47.90 / 11.05 (2.12, 0) / 1,280 / 44.2 / 14.69 / 0 | 47.93 / 13.00 (4.05, 4.05) / 1,007 / 35.5 / 14.69 / 0 |
| Smart delayed-26, sink wk 121.1 | 46.87 / 11.06 (3.06, 0) / 1,316 / 44.7 / 14.60 / 0 | 47.30 / 13.01 (4.60, 4.42) / 1,133 / 35.0 / 14.58 / 0 |
| Steady all-gate, sink locked | 41.14 / 6.00 (0, 0) / 1,134 / 26.3 / 14.85 / 0 | identical 1,000/1,000 seeds |
| Steady first-gate, sink locked | 44.01 / 5.10 (0, 0) / 1,198 / 12.0 / 14.94 / 0 | identical 1,000/1,000 seeds |
| Steady exhausted-gate | 41.14 / 6.00 (0, 0) / 1,133 / 26.3 / 14.85 / 0 | 41.14 / 6.00 (0.00, 0.00) / 1,132 / 26.3 / 14.85 / 0 (identical 998/1,000) |
| Steady delayed-26, sink wk 187.3 | 36.29 / 6.71 (0.71, 0) / 959 / 33.5 / 15.05 / 0 | 36.22 / 8.03 (2.03, 2.03) / 611 / 26.4 / 15.04 / 0 |
| Borderline all-gate, sink locked | 35.34 / 5.17 (0, 0) / 1,286 / 26.7 / 14.96 / 0 | identical 500/500 seeds |
| Borderline first-gate, sink locked | 41.35 / 4.00 (0, 0) / 1,450 / 12.4 / 14.83 / 0 | identical 500/500 seeds |
| Borderline exhausted-gate, sink locked | 35.34 / 5.17 (0, 0) / 1,286 / 26.7 / 14.96 / 0 | identical 500/500 seeds |
| Borderline delayed-26, sink wk 204.8 (17.8%) | 35.17 / 5.17 (0, 0) / 1,312 / 26.7 / 14.96 / 0 | 35.17 / 5.19 (0.02, 0.02) / 1,293 / 26.7 / 14.96 / 0 (identical 489/500) |

Longer horizons (same format):

| Arm | Flat 2,400 | Ceilinged escalation |
|---|---|---|
| Smart 260 wk, all-gate | 48.00 / 15.31 (6.31, 0) / 1,359 / 68.7 / 18.68 / 0 | 48.00 / 17.23 (8.23, 5.00) / 1,377 / 58.7 / 18.67 / 0 |
| Smart 260 wk, first-gate | 48.00 / 15.39 (6.39, 0) / 1,231 / 68.3 / 18.49 / 0 | 48.00 / 17.25 (8.25, 5.00) / 1,377 / 57.9 / 18.50 / 0 |
| Smart 260 wk, exhausted-gate | 48.00 / 15.31 (6.31, 0) / 1,373 / 68.8 / 18.68 / 0 | 48.00 / 17.24 (8.24, 5.00) / 1,354 / 59.6 / 18.68 / 0 |
| Smart 260 wk, delayed-26 | 47.99 / 15.39 (6.40, 0) / 1,239 / 69.2 / 18.58 / 0 | 48.00 / 17.28 (8.28, 5.00) / 1,320 / 59.0 / 18.58 / 0 |
| Smart 312 wk, all-gate | 48.00 / 19.77 (10.77, 0) / 982 / 91.9 / 22.67 / 0 | 48.00 / 21.68 (12.68, 5.00) / 1,022 / 82.2 / 22.66 / 0 |
| Smart 312 wk, first-gate | 48.00 / 19.76 (10.76, 0) / 1,065 / 91.8 / 22.48 / 0 | 48.00 / 21.70 (12.70, 5.00) / 1,021 / 81.5 / 22.48 / 0 |
| Smart 312 wk, exhausted-gate | 48.00 / 19.78 (10.78, 0) / 950 / 92.0 / 22.68 / 0 | 48.00 / 21.66 (12.66, 5.00) / 1,058 / 83.2 / 22.66 / 0 |
| Smart 312 wk, delayed-26 | 48.00 / 19.78 (10.78, 0) / 994 / 92.2 / 22.56 / 0 | 48.00 / 21.70 (12.70, 5.00) / 1,019 / 82.6 / 22.56 / 0 |
| Steady 260 wk, all-gate | 46.98 / 7.98 (0, 0) / 1,129 / 35.0 / 18.83 / 0 | 46.98 / 7.99 (0.01, 0.01) / 1,122 / 35.0 / 18.83 / 0 (identical 992/1,000) |
| Steady 260 wk, first-gate | 46.97 / 7.97 (0, 0) / 1,151 / 34.7 / 18.92 / 0 | 46.97 / 7.98 (0.01, 0.01) / 1,142 / 34.7 / 18.92 / 0 (identical 990/1,000) |
| Steady 260 wk, exhausted-gate | 46.98 / 7.98 (0.00, 0) / 1,130 / 35.0 / 18.82 / 0 | 46.97 / 8.00 (0.01, 0.01) / 1,122 / 35.0 / 18.83 / 0 (identical 990/1,000) |
| Steady 260 wk, delayed-26 | 44.87 / 8.01 (1.93, 0) / 1,101 / 36.2 / 19.00 / 0 | 44.92 / 9.71 (3.40, 3.40) / 1,211 / 27.2 / 18.99 / 0 |
| Borderline 260 wk, all-gate, sink locked | 44.47 / 6.36 (0, 0) / 1,346 / 31.8 / 18.90 / 0 | identical 500/500 seeds |
| Borderline 260 wk, first-gate, sink locked | 45.15 / 6.15 (0, 0) / 1,229 / 24.9 / 18.82 / 0 | identical 500/500 seeds |
| Borderline 260 wk, exhausted-gate, sink locked | 44.47 / 6.36 (0, 0) / 1,346 / 31.8 / 18.90 / 0 | identical 500/500 seeds |
| Borderline 260 wk, delayed-26 | 41.17 / 7.00 (1.00, 0) / 1,181 / 40.9 / 18.77 / 0 | 40.78 / 8.78 (2.78, 2.78) / 751 / 31.8 / 18.76 / 0 |

Reading:

- **No invariant breaks at any gate.** No-target weeks are exactly
  0 in every seed, gate, pricing and horizon (max over all arms
  0 — the sink covers the delayed charter lag, as iteration 28
  constructed it to), no cycle ever costs more than 2,400, and
  ceilinged-vs-flat seasonal redress moves by at most 0.02 in any
  arm. Sink unlock week is pricing-invariant within each gate
  (smart 177.1 all / 176.9 first / 162.6 exhausted / 121.1 delayed;
  steady delayed 187.3, otherwise locked or ~258 at 260 weeks;
  borderline delayed 204.8 in 17.8% at 208, 214.4 at 260). The
  gate's own seasonal effect is separate and persistent: first-gate
  smart seasonal is −0.17 ± 0.08 / −0.19 ± 0.08 / −0.20 ± 0.09 vs
  all-gate at 208/260/312 in both pricings, delayed −0.10 / −0.11 /
  −0.11 — early/late era-3 breadth competes with redress in a way
  pricing never does.
- **First-gate does not interact with pricing; it replays iteration
  27's breadth-for-landmarks trade and flatters drain.** The
  interaction terms are noise (smart cycles −0.04 ± 0.04 /
  −0.06 ± 0.07 / +0.04 ± 0.07 and free −0.09 ± 0.30 / −0.32 ± 0.47 /
  −0.58 ± 0.59 at 208/260/312; exactly 0 in steady/borderline at
  208, where the sink is locked under both gates and ceilinged is
  outcome-identical to flat in 1,000/1,000 steady and 500/500
  borderline seeds). Ceilinged's edge over flat under first-gate
  is iteration 35's edge (smart cycles +1.93 / +1.86 / +1.95, free
  −9.60 / −10.31 / −10.29, subsidy the full 4,650 by 260, ramp
  bunching unchanged at max 5 cycles/year). What first-gate itself
  buys honest villages at 208 weeks is breadth and a prettier free
  number at landmark cost — steady built +2.87 ± 0.09, landmarks
  −0.90 ± 0.02, free 12.0 vs 26.3; borderline built +6.02 ± 0.11,
  landmarks −1.17 ± 0.04, free 12.4 vs 26.7 — because era-3
  mediums/majors spend the free Timber the all-gate village idles.
  By 260 weeks steady has converged (built −0.01 ± 0.03, landmarks
  −0.01 ± 0.03, free −0.33 ± 0.27 vs all-gate) and borderline is
  converging (built +0.68 ± 0.07, landmarks −0.21 ± 0.05, free
  −6.87 ± 0.42); smart is gate-indifferent throughout (built 48.00,
  landmarks within ±0.08). First-gate is a breadth choice, not a
  drain improvement, and it does not unlock cheap-entry access for
  anyone: honest villages still see nothing of ceilinged escalation
  within four years.
- **Exhausted-gate is all-gate with extra steps.** Smart outcomes
  are identical to all-gate in 186/250 seeds at every horizon and
  pricing; the rest differ trivially (built −0.08 ± 0.09 flat /
  −0.04 ± 0.05 ceilinged at 208, exactly 48.00 by 260; cycles
  within ±0.08; free +0.14 flat but +0.98 ± 0.36 / +0.91 ± 0.35 /
  +1.06 ± 0.42 ceilinged — the one real interaction, ~1 extra idle
  week, interaction +0.84 ± 0.41 / +0.76 ± 0.42 / +0.97 ± 0.51,
  despite the sink unlocking earlier, week 162.6 vs 177.1, once
  era 3 arrives to an already-exhausted catalogue). Steady
  exhausted-gate is identical to all-gate in 999/1,000 flat and
  998/1,000 ceilinged seeds at 208 (2 villages unlock the sink at
  week ~183.5 before era 3, buying ramp cycles), borderline
  identical 500/500 at both horizons. Nothing here argues for
  waiting for full exhaustion over the all-landmarks gate.
- **Delayed era 3 is the only real interaction — cheap-entry access
  brought forward, paid for in withheld breadth.** Because the sink
  unlocks at the last *available* landmark, the lag village cycles
  while era 3 is still chartering, and ceilinged escalation finally
  reaches honest villages inside four years: steady delayed
  ceilinged buys 2.03 below-mirror cycles by 208 (subsidy 2,760;
  flat delayed 0.71 mirror cycles, all-gate 0), free 26.4 vs flat
  delayed 33.5 and all-gate 26.3, end 611 vs 959 / 1,134; by 260
  cycles 3.40 (subsidy 4,019), free 27.2 vs 36.2 / 35.0. Borderline
  delayed reaches the same place a year later (208: sink in 17.8%
  of villages, ceilinged cycles 0.02, identical 489/500; 260:
  cycles 2.78, subsidy 3,531, free 31.8 — exactly all-gate's 31.8,
  vs flat delayed 40.9 — end 751 vs 1,181 / 1,346). But the access
  is not an improvement over all-gate; it is the delay's own trade
  with the sign flipped by pricing: steady delayed ceilinged built
  is 36.22 vs all-gate 41.14 at 208 (−4.92 ± 0.10) and 44.92 vs
  46.98 at 260 (−2.06 ± 0.05), landmarks 8.03 vs 6.00 and 9.71 vs
  7.99; borderline delayed ceilinged built 40.78 vs 44.47 at 260
  (−3.69 ± 0.13), landmarks 8.78 vs 6.36. The village gets
  landmark-tier cycles instead of era-3 breadth, earlier — drain
  metrics flatter precisely because the breadth sink was withheld.
  Cadence also bunches in honest villages under delay (max 3
  cycles/year steady at 208, 4 by 260; borderline max 4 by 260,
  vs flat delayed max 1–2).
- **Within the delayed gate, ceilinged repairs smart breadth but
  can cannibalise poor villages'.** Smart delayed ceilinged built
  47.30 vs flat delayed 46.87 at 208 (Δ +0.44 ± 0.13, interaction
  +0.44 ± 0.14; era-3 built 11.32 vs 10.88) with cycles +1.55 ±
  0.08 and free −9.75 ± 0.40 — cheap lag cycles leave Timber for
  era-3 breadth, as cap+overflow (+0.38, iteration 32) and
  unbounded escalation (+0.41, iteration 34) did, and by 260/312
  smart delayed has converged to all-gate (built 48.00, cycles
  8.28 / 12.70 vs 8.23 / 12.68, free 59.0 / 82.6 vs 58.7 / 82.2).
  Steady delayed ceilinged-vs-flat built is −0.07 ± 0.03 at 208 and
  +0.04 ± 0.06 at 260, but borderline delayed at 260 is
  −0.39 ± 0.12 (era-3 built 4.78 vs 5.17): in the poorest village
  the ramp cycles bought during the lag compete with the era-3
  breadth that arrives after it. The repair is a rich-village
  effect; the access is real but the breadth bill lands on whoever
  can least afford it.

**Verdict (proposal only, default off, the Mayor's call):** no gate
change improves on the all-era2-landmarks composition, and neither
preferred pricing form needs a different gate. First-gate composed
with flat 2,400 or ceilinged escalation is exactly iteration 27's
breadth-for-landmarks choice with iteration 35's pricing edge
unchanged (interaction ≈ 0); its prettier free-Timber numbers in
honest villages are breadth spending, not drain, and it still
gives honest villages no cheap-entry access within four years.
Exhausted-gate is all-gate in 186/250 smart, 998–999/1,000 steady
and 500/500 borderline seeds, with ~1 extra idle free week under
ceilinged escalation. Delayed era 3 remains rejected as a charter
choice (iteration 27), and this iteration prices its one apparent
virtue: with the sink covering the lag, ceilinged escalation does
reach steady villages by 208 weeks (2.03 cycles, free 26.4) and
borderline by 260 (2.78 cycles, free 31.8) — but only because era-3
breadth was withheld to pay for it (built −4.92 / −3.69 vs
all-gate, landmarks +2.03 / +2.42), and in borderline villages the
ramp then cannibalises the late breadth itself (built −0.39 vs
flat delayed). If a charter lag ever happens anyway, ceilinged
escalation is good insurance under it (smart built +0.44 vs flat
delayed, no targetless weeks, subsidy still finite); as a reason
to delay, or to move the gate earlier, it is deferral and
flattery, not improvement. Flat 2,400 behind the all-gate stands
as the default; ceilinged escalation behind the same gate remains
the preferred cheap-entry form (iteration 35). None of this is
adopted by the prototype; the variants default off everywhere and
nothing is posted or merged to the Village.

**Caveats:** same assumption table as above; only the four existing
gates × {flat 2,400, ceilinged 900 +25% → 2,400} were crossed
(immediate era 3, rejected in iteration 27, was not composed;
delay lengths other than 26 weeks, first-gate/delayed under
cap+overflow at 260/312 or under the iteration-36 combo, and
premium era 3 at any gate are unmeasured). 260/312-week horizons
extrapolate 7-resident year-1 earning rates (residents stop
joining after week 40), so year-5/6 numbers are shape, not
forecast; steady/borderline stop at 260 weeks as in iterations
32–36, so their delayed-arm convergence past year 5 is unmeasured;
smart built is at the 48-build ceiling, so the cannibalisation
test there is weak — the borderline delayed arm is where it binds;
tier stays `landmark` at every price, so ramp cycles are
below-mirror landmarks; the fixed 600 pace-review threshold is
unchanged and release counts by gate were not separately measured;
end pile at one horizon is phase-sensitive — free-weeks/cycles/
spend lead; smart is 250 seeds; spend-RNG divergence makes pairing
exact for earning, approximate thereafter. Untested: any
village-value function that prices breadth against landmarks (the
first-gate and delayed trades both need one), and gate × pricing
under credit-cap defence / discretionary band / repeatable medium
lines. Tests: 190 pass (68 engine + 5 simulation + 34 graphical +
83 balance), including 2 new ones (ceilinged escalation under
era-3 first-gate: same ramp, honest inertness; ceilinged
escalation under delayed era 3: sink covers the lag, breadth
lags).

## Iteration 38 — 24 Dec 2026: a village-value function prices breadth vs landmarks

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 37's
caveat named the missing piece: the first-gate and delayed-gate
trades both need a value function that prices breadth against
landmarks. This iteration supplies the simplest explicit one and
sweeps its one parameter. **V = built + w·landmarks**, where built
is finite catalogue builds at the horizon (seasonal redress and
repeatable cycles excluded), landmarks is finite landmarks plus
repeatable cycles, and w ≥ 0 is the *extra* premium per landmark
beyond the 1 already counted in built (so a landmark is worth
1 + w ordinary builds in total). w is swept over [0, 3] — a
landmark worth between one and four ordinary builds. A secondary
form weights era-3 builds at u instead of 1
(V = built + (u−1)·era3built + w·landmarks), u ∈ {0.5, 2}, to test
whether the breadth being traded is specifically era-3 breadth.
`graphical-simulation.html`, `xp-engine.js`, `balance-runs.js`,
`balance-results.json` and `README.md` untouched; two balance tests
added pinning the value arithmetic and seed-7 break-evens.

**Hypothesis:** iteration 37 rejected first-gate (breadth bought
with landmarks, drain flattered) and delayed era 3 (landmarks
bought with withheld breadth) on mechanism, not on value. If the
rejections are value-robust, no w in [0, 3] should flip them; if
they flip inside the range, the gate choice is exactly a judgement
about w, and the break-even w* prices that judgement.

**Method:** paired seeds (0-based), catalogue + fund every-4th +
release valve + era 2 (first-landmark unlock, mirror prices) +
era 3 + repeatable sink throughout, gate (all-era2-landmarks /
first-era2-landmark / era2-exhausted-delayed-26) and cycle pricing
(flat 2,400 / ceilinged escalation 900 +25% → 2,400) the only
variables — iteration 37's arms, re-read through V. Smart 250 seeds,
steady 1,000, borderline (steady, Civic −10 points) 500, all to 260
weeks with 208/260 read as exact prefixes. ΔV(w) = Δbuilt +
w·Δlandmarks per seed against all-gate within the same pricing;
break-even w* = −mean Δbuilt / mean Δlandmarks, with a paired
bootstrap 95% interval (4,000 resamples, fixed RNG seed). Baseline
reproduces iteration 37 exactly before any V is read: steady
all-gate flat 208 built 41.141 / landmarks 6.001 / end 1,134, first
44.011 / 5.098 / 1,198; borderline first 41.352 / 4.000 / 1,450;
smart all flat 47.976 / 11.036 / 1,301, ceilinged 47.968 / 13.008 /
991; steady delayed ceilinged 36.218 / 8.032 / 611 at 208 and
44.916 / 9.714 / 1,211 at 260; borderline delayed ceilinged 260
40.784 / 8.778 / 751. No-target weeks 0 in every arm.

First-gate vs all-gate (Δbuilt / Δera3built / Δlandmarks, paired
mean ± 1.96·SE; w* with bootstrap interval; ΔV at w = 1 and w = 3;
identical in both pricings wherever the sink is locked, which is
every honest arm here):

| Village / horizon | Δbuilt | Δera3 | Δlandmarks | w* | ΔV(1) | ΔV(3) |
|---|---|---|---|---|---|---|
| Smart 208 flat | 0.000 ± 0.043 | 0.000 | +0.032 ± 0.035 | ≈0 (noise) | +0.032 | +0.096 |
| Smart 208 ceil | +0.020 ± 0.036 | 0.000 | −0.008 ± 0.037 | 2.5 (noise) | +0.012 | −0.004 |
| Smart 260 flat / ceil | 0.000 / 0.000 | 0.000 | +0.076 / +0.016 | 0 | +0.076 / +0.016 | +0.228 / +0.048 |
| Steady 208 | +2.870 ± 0.094 | +3.786 ± 0.101 | −0.903 ± 0.023 | **3.18 [3.07, 3.29]** | +1.967 ± 0.092 | +0.161 ± 0.103 |
| Steady 260 | −0.008 ± 0.029 | −0.008 | −0.015 ± 0.028 | none (Δ<0 ∀w≥0) | −0.023 | −0.053 |
| Borderline 208 | +6.016 ± 0.106 | +7.192 ± 0.105 | −1.170 ± 0.036 | **5.14 [4.95, 5.34]** | +4.846 ± 0.119 | +2.506 ± 0.166 |
| Borderline 260 | +0.680 ± 0.075 | +0.704 ± 0.075 | −0.208 ± 0.045 | **3.27 [2.51, 4.42]** | +0.472 ± 0.105 | +0.056 ± 0.185 |

Delayed-26 vs all-gate (same format):

| Village / horizon | Δbuilt | Δera3 | Δlandmarks | w* | ΔV(1) | ΔV(3) |
|---|---|---|---|---|---|---|
| Smart 208 flat | −1.108 ± 0.139 | −1.116 | +0.020 ± 0.032 | 55.4 | −1.088 | −1.048 |
| Smart 208 ceil | −0.664 ± 0.132 | −0.680 | 0.000 ± 0.031 | none | −0.664 | −0.664 |
| Smart 260 flat / ceil | −0.012 / 0.000 | −0.012 / 0.000 | +0.080 / +0.052 | 0.15 / 0 | +0.068 / +0.052 | +0.228 / +0.156 |
| Steady 208 flat | −4.850 ± 0.094 | −4.853 | +0.708 ± 0.028 | 6.85 [6.62, 7.10] | −4.142 | −2.726 |
| Steady 208 ceil | −4.923 ± 0.096 | −4.926 | +2.031 ± 0.036 | **2.42 [2.38, 2.47]** | −2.892 ± 0.084 | +1.170 ± 0.103 |
| Steady 260 flat | −2.104 ± 0.038 | −2.104 | +0.025 ± 0.024 | ≈84 | −2.079 | −2.029 |
| Steady 260 ceil | −2.061 ± 0.052 | −2.061 | +1.722 ± 0.034 | **1.20 [1.16, 1.24]** | −0.339 ± 0.065 | +3.105 ± 0.119 |
| Borderline 208 flat / ceil | −0.166 ± 0.050 | −0.166 | 0.000 / +0.022 | none / 7.55 | −0.166 / −0.144 | −0.166 / −0.100 |
| Borderline 260 flat | −3.300 ± 0.124 | −3.300 | +0.638 ± 0.043 | 5.17 [4.84, 5.56] | −2.662 | −1.386 |
| Borderline 260 ceil | −3.688 ± 0.127 | −3.688 | +2.418 ± 0.047 | **1.53 [1.47, 1.58]** | −1.270 ± 0.129 | +3.566 ± 0.176 |

Reading:

- **First-gate wins V across the whole swept range in honest
  villages at 208 weeks — iteration 37's rejection was a mechanism
  verdict, not a value verdict.** Steady villages trade 0.903
  landmarks for 2.870 builds (w* = 3.18, just past the sweep's
  edge; ΔV(3) = +0.161 ± 0.103, first-gate ahead in 43.3% of seeds
  at w = 3, 82.1% at w = 1, 98.1% at w = 0) and borderline
  villages trade 1.170 for 6.016 (w* = 5.14; ΔV(3) = +2.506,
  ahead in 82.8% of seeds even at w = 3). Unless a landmark is
  worth more than ~4.2 (steady) or ~6.1 (borderline) ordinary
  builds in total, the first-gate village at year 4 is the more
  valuable village by this measure, in both pricings (the sink is
  locked, so pricing cannot move the comparison — ceilinged
  replays flat seed-for-seed in steady/borderline first/all arms).
  What V does not see is everything iteration 37 actually objected
  to: the prettier free-Timber number is breadth spending, cheap
  entry still never reaches honest villages, and the landmark
  deficit is real if landmarks are the point of the exercise.
  V prices the trade; it does not dissolve it.
- **But the first-gate edge is timing, and V at 260 weeks says
  so.** Steady villages converge completely (Δbuilt −0.008,
  Δlandmarks −0.015, 79.0% of seeds identical; all-gate weakly
  ahead at every w ≥ 0) — first-gate bought breadth *sooner*, not
  breadth *more*, and a stock-at-horizon V gives that no credit
  once the all-gate village catches up. Borderline villages are
  still converging at 260 (Δbuilt +0.680, Δlandmarks −0.208,
  w* = 3.27 but with a wide interval [2.51, 4.42]; ΔV(3) =
  +0.056 ± 0.185 crosses zero). A path-integral V (value enjoyed
  per week, not stock at horizon) would favour first-gate more
  than these numbers do; how much is unmeasured.
- **Delayed era 3 only wins V under ceilinged escalation *and* a
  high landmark premium — the flattery iteration 37 named, now
  priced.** Under flat 2,400 the delayed village never wins inside
  the sweep in any honest arm (w* = 6.85 steady 208, ≈84 steady
  260 where all-gate's era-3 finite landmarks erase the cycle
  lead, 5.17 borderline 260, none at borderline 208). Under
  ceilinged escalation the ramp cycles finally outnumber the
  withheld breadth at w* = 2.42 (steady 208), 1.20 (steady 260)
  and 1.53 (borderline 260) — i.e. delayed wins only if a landmark
  is worth ≳2.2–3.4 ordinary builds in total, and the landmarks
  doing the winning are below-mirror ramp cycles (900–2,175
  Timber) counted at the full landmark premium. Discount cycles
  to half a landmark and the break-evens at least double — steady
  208 w* 2.42 → 4.85, borderline 260 1.53 → 3.58 — and at steady
  260 the delayed lead is +3.390 cycles over −1.668 finite
  landmarks, so half-premium cycles leave Δlandmarks ≈ +0.03 and
  no premium in range wins at all. Smart villages are V-indifferent
  to gate at 260 (ΔV ≤ +0.23 at w = 3, mostly ties) and delayed
  loses at 208 under both pricings (Δbuilt −1.108 flat / −0.664
  ceilinged against Δlandmarks +0.020 / 0.000 — no premium in
  range rescues breadth that simply hasn't been built yet).
- **The breadth being traded is era-3 breadth specifically, and
  that is where V is most sensitive.** In every honest arm
  |Δera3| ≥ |Δbuilt|: first-gate steady Δera3 +3.786 against
  Δbuilt +2.870 (era-1/2 completion actually falls 0.916), delayed
  Δera3 within 0.003 of Δbuilt in every honest arm. Weighting era-3 builds at
  u = 0.5 (new-era breadth worth half an established build) drops
  first-gate w* to 1.08 (steady 208) / 2.07 (borderline 208) /
  1.58 (borderline 260) and delayed-ceilinged w* to 1.21 / 0.60 /
  0.76; u = 2 raises them to 7.37 / 11.29 / 6.65 and 4.85 / 2.39 /
  3.05. So the gate question is really two judgements — how much
  extra a landmark is worth (w), and whether era-3 builds count
  full (u) — and u moves the answer as much as w does.
- **Pricing, unlike gate, is w-insensitive.** Ceilinged vs flat
  within all-gate: smart Δbuilt −0.008 / 0.000 and Δlandmarks
  +1.972 / +1.920 at 208/260, so ceilinged wins V for any
  w > 0.004; steady/borderline are identical at 208 (1,000/1,000
  and 500/500 seeds) and within ΔV(3) = +0.024 at 260. Iteration
  35's preference for ceilinged escalation as the cheap-entry form
  survives every w; flat 2,400's case remains landmark parity from
  the first cycle, which V cannot express.

**Verdict (proposal only, default off, the Mayor's call):** V does
not overturn iteration 37, but it converts both gate rejections
from mechanism claims into priced judgements. First-gate is the
higher-value village at 208 weeks for any landmark premium below
w* ≈ 3.2 (steady) / 5.1 (borderline) extra builds — the whole
swept range — so keeping the all-era2-landmarks gate is a decision
that a landmark is worth more than ~4–6 ordinary builds, or that
landmark pace/parity matters beyond stock value; by 260 weeks the
steady-village choice is value-neutral either way and only
borderline villages still price the gate. Delayed era 3 remains
rejected: it wins V only under ceilinged escalation with
w ≳ 1.2–2.4, counting below-mirror ramp cycles as full landmarks,
which is precisely the withheld-breadth flattery with a price tag
attached — as insurance under an accidental lag it is still good
(iteration 37), as a value proposition it needs a landmark premium
the first-gate numbers suggest nobody has yet argued for. If
the Mayor's w is around 1 (a landmark worth two builds), first-gate
is the value-maximising gate at year 4 and delayed is not close;
if his w is 3+, all-gate stands on value as well as mechanism.
None of this is adopted by the prototype; the variants default off
everywhere and nothing is posted or merged to the Village.

**Caveats:** same assumption table as above; V is an invented
stock-at-horizon measure — it ignores timing/path (breadth enjoyed
earlier), end pile, free-Timber weeks, seasonal redress, Renown and
Monument, and counts finite landmarks and repeatable cycles (incl.
below-mirror ramp cycles) at one premium; w ∈ [0, 3] and
u ∈ {0.5, 2} are judgement ranges, not measurements; break-evens
are ratios of paired means (bootstrap intervals given; smart-arm
w* values are noise around Δ ≈ 0 and should not be quoted);
260-week horizons extrapolate 7-resident year-1 earning rates;
smart built is at the 48-build ceiling, so smart gate comparisons
test landmark timing only; spend-RNG divergence makes pairing exact
for earning, approximate thereafter. Untested: path-integral /
discounted V, separate premiums for finite vs cycle landmarks,
V under credit-cap defence / discretionary band / repeatable
medium lines, and any w elicited from actual gathering behaviour.
Tests: 192 pass (68 engine + 5 simulation + 34 graphical + 85
balance), including 2 new ones (first-gate break-even arithmetic
on seed 7: steady dV = 2 − w at 208, converged by 260, borderline
dV = 8 − w; delayed ceilinged seed 7: dV = −6 + 2w at 208,
−1 + 2w at 260).

## Iteration 39 — 24 Dec 2026: path-integral (stock-vs-flow) value

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 38's
V was a stock at horizon; its caveat named the missing path-integral
form (breadth enjoyed earlier gets no credit once the all-gate
village catches up). This iteration supplies it. **P = avgBuilt +
w·avgLandmarks**, where avgBuilt / avgLandmarks are the areas under
the built / landmark stock curves over weeks 1..H (end-of-week
stock; a build completed in week t contributes H − t + 1
build-weeks), divided by H — the average village lived in, in the
same units as V, with w the same extra premium per landmark, now
per landmark-week. Built / landmarks are iteration 38's counts
(finite builds; finite landmarks + repeatable cycles; seasonal
redress excluded). Discounted variants weight week t by
(1 + r)^(−(t−1)/52), r ∈ {10%, 30%}/year, normalised by the sum of
weights so units stay average-stock. Two secondary forms bound the
stock-vs-flow judgement: a half-and-half blend of endpoint V and P,
and a pure flow/event form (each completion worth 1 + w·[landmark]
once, discounted at completion week). `graphical-simulation.html`,
`xp-engine.js`, `balance-runs.js`, `balance-results.json` and
`README.md` untouched; two balance tests added pinning seed-7 areas
and break-evens.

**Hypothesis:** if the first-gate edge is timing (iteration 38:
steady villages converge by 260 weeks and endpoint V goes neutral),
P should favour first-gate more than V did, and keep favouring it
at 260. If the delayed village's cycle landmarks are late-arriving
flattery, P should favour delayed *less* than V did — its
break-evens should rise.

**Method:** iteration 37/38's arms re-read through P: paired seeds
(0-based), catalogue + fund every-4th + release valve + era 2
(first-landmark unlock, mirror prices) + era 3 + repeatable sink
throughout; gate (all-era2-landmarks / first-era2-landmark /
era2-exhausted-delayed-26) × cycle pricing (flat 2,400 / ceilinged
escalation 900 +25% → 2,400) the only variables. Smart 250 seeds,
steady 1,000, borderline (steady, Civic −10 points) 500, all to 260
weeks with 208/260 read as exact prefixes. ΔP(w) = ΔavgBuilt +
w·ΔavgLandmarks per seed against all-gate within the same pricing;
break-even w* = −mean ΔavgBuilt / mean ΔavgLandmarks, paired
bootstrap 95% interval (4,000 resamples, fixed RNG seed). Baselines
reproduce iterations 37/38 exactly before any P is read: smart
all-gate flat 208 built 47.976 / landmarks 11.036 / end 1,301 /
free 44.0, ceilinged 47.968 / 13.008 / 991 / 34.5; steady all-gate
flat 208 41.141 / 6.001 / 1,134, first-gate 44.011 / 5.098 / 1,198;
borderline first-gate 41.352 / 4.000 / 1,450; steady delayed
ceilinged 36.218 / 8.032 / 611 at 208 and 44.916 / 9.714 / 1,211 at
260; borderline delayed ceilinged 260 40.784 / 8.778 / 751;
endpoint Δs and w* match iteration 38's tables (steady first-gate
w* 3.18, borderline 5.14, delayed ceilinged 2.42 / 1.20 / 1.53).
No-target weeks 0 in every arm; ceilinged replays flat seed-for-seed
in steady/borderline all/first arms at 208 (1,000/1,000, 500/500).

First-gate vs all-gate (ΔavgBuilt / ΔavgLandmarks, paired mean ±
1.96·SE; path w* with bootstrap interval, endpoint w* from
iteration 38; ΔP at w = 1 and w = 3; identical in both pricings
wherever the sink is locked, which is every honest arm here):

| Village / horizon | ΔavgBuilt | ΔavgLandmarks | path w* | endpoint w* | ΔP(1) | ΔP(3) |
|---|---|---|---|---|---|---|
| Smart 208 flat | +0.451 ± 0.079 | −0.180 ± 0.009 | **2.50 [2.08, 2.92]** | ≈0 (noise) | +0.270 | −0.090 |
| Smart 260 flat | +0.360 ± 0.063 | −0.140 ± 0.011 | **2.57 [2.11, 3.07]** | 0 | +0.220 | −0.060 |
| Steady 208 | +1.188 ± 0.021 | −0.251 ± 0.004 | **4.74 [4.67, 4.81]** | 3.18 | +0.937 ± 0.019 | +0.436 ± 0.017 |
| Steady 260 | +1.093 ± 0.019 | −0.240 ± 0.004 | **4.55 [4.45, 4.65]** | none (Δ<0 ∀w≥0) | +0.853 ± 0.019 | +0.372 ± 0.021 |
| Borderline 208 | +0.701 ± 0.028 | −0.093 ± 0.005 | **7.53 [7.27, 7.79]** | 5.14 | +0.608 ± 0.024 | +0.422 ± 0.018 |
| Borderline 260 | +1.241 ± 0.025 | −0.256 ± 0.005 | **4.84 [4.73, 4.95]** | 3.27 | +0.984 ± 0.024 | +0.472 ± 0.025 |

Delayed-26 vs all-gate (same format):

| Village / horizon | ΔavgBuilt | ΔavgLandmarks | path w* | endpoint w* | ΔP(1) | ΔP(3) |
|---|---|---|---|---|---|---|
| Smart 208 flat | −1.481 ± 0.051 | +0.202 ± 0.009 | 7.33 [7.03, 7.62] | 55.4 | −1.279 | −0.875 |
| Smart 208 ceil | −1.468 ± 0.054 | +0.710 ± 0.010 | **2.07 [2.00, 2.14]** | none | −0.758 | +0.662 |
| Smart 260 flat | −1.222 ± 0.048 | +0.167 ± 0.010 | 7.32 [6.91, 7.75] | 0.15 | −1.055 | −0.721 |
| Smart 260 ceil | −1.200 ± 0.047 | +0.572 ± 0.011 | **2.10 [2.02, 2.17]** | 0 | −0.627 | +0.517 |
| Steady 208 flat | −0.286 ± 0.010 | +0.022 ± 0.001 | 13.21 [12.71, 13.77] | 6.85 | −0.264 | −0.221 |
| Steady 208 ceil | −0.287 ± 0.010 | +0.108 ± 0.004 | **2.66 [2.61, 2.72]** | 2.42 | −0.179 ± 0.007 | +0.036 ± 0.006 |
| Steady 260 flat | −0.917 ± 0.012 | +0.107 ± 0.002 | 8.56 [8.37, 8.75] | ≈84 | −0.810 | −0.596 |
| Steady 260 ceil | −1.016 ± 0.013 | +0.545 ± 0.005 | **1.87 [1.84, 1.89]** | 1.20 | −0.472 ± 0.012 | +0.618 ± 0.016 |
| Borderline 208 flat / ceil | −0.003 / −0.003 | +0.000 / +0.000 | none / 8.06 | none / 7.55 | −0.003 / −0.002 | −0.003 / −0.002 |
| Borderline 260 flat | −0.634 ± 0.014 | +0.092 ± 0.002 | 6.90 [6.74, 7.06] | 5.17 | −0.542 | −0.358 |
| Borderline 260 ceil | −0.643 ± 0.015 | +0.288 ± 0.006 | **2.23 [2.19, 2.28]** | 1.53 | −0.355 ± 0.013 | +0.221 ± 0.017 |

Reading:

- **First-gate's edge is timing, and P prices it at roughly 1.5×
  the endpoint break-even — including after stock convergence.**
  Steady w* rises 3.18 → 4.74 at 208 and, where endpoint V at 260
  was neutral-to-negative (Δbuilt −0.008, Δlandmarks −0.015), P
  still finds ΔavgBuilt +1.093 against ΔavgLandmarks −0.240
  (w* = 4.55; first-gate ahead on P in 99.9% of seeds at w = 1,
  86.3% at w = 3). Borderline w* rises 5.14 → 7.53 at 208 and
  3.27 → 4.84 at 260 (ahead in 99.0% / 95.4% of seeds at w = 3).
  The average village lived in under first-gate has ~1 more build
  standing in it, every week, for five years, at a cost of ~0.25
  landmarks standing — era-3 area Δ +1.469 (steady 208) / +1.348
  (260), partly offset by slower era-1/2 completion. Iteration
  38's "value-neutral by 260" was an artefact of reading only the
  final stock; on any flow reading the steady-village gate choice
  is still priced at year 5, and first-gate wins it for any
  landmark-week premium below ~4.6 extra build-weeks.
- **Smart villages are not gate-indifferent on the path — endpoint
  V hid a real timing trade.** Smart first-gate vs all-gate:
  ΔavgBuilt +0.451 / +0.360 and ΔavgLandmarks −0.180 / −0.140 at
  208/260 (era-3 area +1.044 / +0.835, finite-landmark area
  −0.182 / −0.146), w* ≈ 2.5 in both pricings and horizons —
  inside the swept range, where endpoint Δs were noise around
  identical 48-build stocks. Early era 3 is bought with later
  landmarks even when every finite build eventually stands. At
  w = 1 first-gate is the better-lived smart village (ΔP +0.27 /
  +0.22, ahead in ~70% of seeds); at w = 3 it is not (ΔP −0.09 /
  −0.06). Pricing does not move this (ceilinged w* 2.53 / 2.57).
- **Delayed era 3 looks worse on the path than at the endpoint —
  the cycle landmarks arrive too late to accumulate area.**
  Under ceilinged escalation every honest break-even rises:
  steady 2.42 → 2.66 at 208 and 1.20 → 1.87 at 260, borderline
  260 1.53 → 2.23; ΔP(1) is negative everywhere (−0.179 / −0.472 /
  −0.355) and ΔP(3) only just positive at steady 208 (+0.036,
  ahead in 60.7% of seeds). The decomposition shows why: at steady
  260 the delayed village's landmark-area lead is +0.545
  (cycle area +0.687, finite-landmark area −0.142) against an
  endpoint lead of +1.722 landmarks, while its built-area deficit
  is −1.016 (era-3 area −1.017) — the withheld breadth was
  missing for the whole path, the compensating cycles only for
  its tail. Under flat 2,400 path w* leaves the range entirely
  (13.21 / 8.56 steady, 6.90 borderline 260, none at 208), and
  smart delayed flat sits at w* ≈ 7.3 at both horizons where
  endpoint V at 260 called it indifferent. Smart delayed
  ceilinged is the one arm P flatters relative to V (w* 2.07 /
  2.10, ΔP(3) +0.662 / +0.517, ahead in 97.6% / 92.0% of seeds at
  w = 3): its lag cycles start early enough to accumulate area
  (cycle area Δ +1.164 at 208). Counting cycles at half a
  landmark's premium pushes every delayed-ceilinged path w* out
  of range again (steady 5.33 / 5.05, borderline 4.59, smart
  11.49 / 12.86) — the full-premium-per-week assumption is doing
  all the work, exactly as at the endpoint.
- **Discounting barely moves any break-even; the stock-vs-flow
  form moves them more.** At 10%/year and 30%/year, honest
  first-gate w* drifts up slightly (steady 208 4.74 → 4.79 →
  4.87; borderline 260 4.84 → 4.91 → 5.03), delayed-ceilinged w*
  is near-flat (steady 260 1.87 → 1.88 → 1.91; borderline 260
  2.23 → 2.27), smart first-gate drifts down (2.50 → 2.44) —
  no w* moves by more than 0.2, and no verdict at w ∈ [0, 3]
  flips, because discounting reweights both stock curves
  together. The pure flow/event form (value once, at completion)
  sits between endpoint and path, as it should: steady first-gate
  w* 3.34–3.60 at 208 (vs 3.18 endpoint, 4.74 path), delayed
  ceilinged steady 260 w* 1.29–1.43 (vs 1.20 / 1.87); the
  half-and-half blend likewise (3.52 and 1.36). So the judgement
  is not the discount rate — it is whether a standing build pays
  rent every week (path), once (event), or only in the final
  photograph (endpoint), and that choice moves w* by ~±1.5.
- **Pricing stays w-insensitive on the path.** Ceilinged vs flat
  within all-gate, smart: ΔavgLandmarks +0.202 / +0.549 at
  208/260, ΔP(1) +0.199 / +0.546, ahead for any w > 0.02;
  honest all/first arms are identical at 208 and within ΔP(3) ≈
  0.000 at 260 (0.8–1.0% of seeds buy one late cycle). Within
  delayed, ceilinged repairs path value too (steady ΔP(1)
  +0.085 / +0.338, w* 0.01 / 0.23; borderline 260 ΔP(1) +0.187,
  w* 0.04), and iteration 37's cannibalisation shows in area as
  well (steady delayed ceilinged-vs-flat ΔavgBuilt −0.099 at 260,
  all of it era-3 area; borderline −0.009). Magnitudes are
  smaller than endpoint ΔV because the extra cycles are late;
  signs and ordering are unchanged.

**Verdict (proposal only, default off, the Mayor's call):** the
path-integral reading strengthens iteration 38's first-gate result
and weakens its delayed result, and removes the one neutrality
claim. First-gate is the better-lived village for any
landmark-week premium below w* ≈ 4.6–4.7 (steady, both horizons),
4.8–7.5 (borderline) and ~2.5 (smart) — so keeping the
all-era2-landmarks gate now needs a landmark worth more than ~5.6
ordinary builds *every week it stands*, or a value form that is
not a flow at all (endpoint/event readings price it at w* ≈
3.2–3.6 steady). Delayed era 3 remains rejected, more firmly: on
the path it needs w ≳ 1.9–2.7 under ceilinged escalation in honest
villages (and w ≈ 7+ under flat), still counting below-mirror ramp
cycles at full premium every week; at half-premium cycles no
delayed arm wins inside the sweep. If the Mayor's w is around 1,
first-gate is the value-maximising gate on every reading and
delayed is not close; if his w is 3, first-gate still wins the
honest path comparison while delayed-ceilinged also clears
all-gate — the two judgements (w, and stock-vs-flow form) are now
separately priced, and discount rate is not a third one. None of
this is adopted by the prototype; the variants default off
everywhere and nothing is posted or merged to the Village.

**Caveats:** same assumption table as above; P is an invented
flow measure — it credits a build every week from completion to
horizon (truncation at H under-credits late builds that persist
past it, the mirror image of endpoint V's bias; the blend bounds
this), counts finite landmarks and repeatable cycles (incl.
below-mirror ramp cycles) at one premium per week, and still
ignores end pile, free-Timber weeks, Renown and Monument. Seasonal
redress is excluded as in iteration 38, though as a flow it
arguably belongs in P; seasonal counts differ by ≤0.2 between
gates (smart first-gate −0.17), so including it at build weight
would move ΔP by ≲0.05 — unmeasured. w ∈ [0, 3] and discount
rates {0, 10%, 30%}/year are judgement ranges, not measurements;
the end-of-week stock convention vs next-week shifts in-range w*
by ≤0.03 (checked); break-evens are ratios of paired means
(bootstrap intervals given). 260-week horizons extrapolate
7-resident year-1 earning rates; smart built is at the 48-build
ceiling, so smart comparisons test timing only; spend-RNG
divergence makes pairing exact for earning, approximate
thereafter. Untested: separate premiums for finite vs cycle
landmarks in the event form, era-3-weighted path value (iteration
38's u), P under credit-cap defence / discretionary band /
repeatable medium lines, horizons past 260 for honest villages
(where first-gate's area lead must eventually stop growing), and
any w elicited from actual gathering behaviour. Tests: 194 pass
(68 engine + 5 simulation + 34 graphical + 87 balance), including
2 new ones (first-gate path areas on seed 7: steady H·ΔP =
273 − 52w at 208 and 323 − 47w at 260 after endpoint convergence,
borderline 204 − 47w, 10%/year discounting moves the seed
break-even 5.25 → ~5.30; delayed ceilinged seed 7: H·ΔP =
−61 + 28w at 208, −239 + 148w at 260, flat landmark-area lead
only 7 landmark-weeks).

## Iteration 40 — 24 Dec 2026: path value at longer horizons (312/416 weeks)

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 39
priced path-integral value P = avgBuilt + w·avgLandmarks to 260
weeks and left two things untested: horizons past 260 for honest
villages (where first-gate's area lead must eventually stop
growing), and seasonal redress excluded from P (estimated ≲0.05
effect, unmeasured). This iteration extends the same arms to 312
and 416 weeks (6 and 8 years) and measures the seasonal term two
ways: at build weight for its 13-week season (the redress is an
annual toggle in one ambience slot — it swaps, never layers), and
as a stock-area upper bound (each redress credited from purchase
to horizon, like a permanent build). `graphical-simulation.html`,
`xp-engine.js`, `balance-runs.js`, `balance-results.json` and
`README.md` untouched; two balance tests added pinning seed-7
long-horizon areas.

**Hypothesis:** if first-gate's path edge is timing, its area lead
should stop growing once endpoint stocks converge, Δavg should
shrink ~1/H, and path w* might decay toward the endpoint reading.
Symmetrically, delayed-ceilinged's late-arriving cycle area might
keep accumulating until it wins P at w ≤ 3 at long horizons — or
dilute the same way.

**Method:** iteration 37/38/39's arms re-read at longer horizons:
paired seeds (0-based), catalogue + fund every-4th + release valve
+ era 2 (first-landmark unlock, mirror prices) + era 3 +
repeatable sink throughout; gate (all-era2-landmarks /
first-era2-landmark / era2-exhausted-delayed-26) × cycle pricing
(flat 2,400 / ceilinged escalation 900 +25% → 2,400) the only
variables. Smart 250 seeds, steady 1,000, borderline (steady,
Civic −10 points) 500 — iteration 39's seed counts, unchanged —
all run to 416 weeks with 208/260/312 read as exact prefixes.
ΔP(w) = ΔavgBuilt + w·ΔavgLandmarks per seed against all-gate
within the same pricing; break-even w* = −mean ΔavgBuilt /
mean ΔavgLandmarks, paired bootstrap 95% interval (4,000
resamples, fixed RNG seed). Baselines reproduce iteration 39
exactly before any longer horizon is read: smart all-gate flat
208 built 47.976 / landmarks 11.036 / end 1,301 / free 44.0,
ceilinged 47.968 / 13.008 / 991 / 34.5; steady all-gate flat 208
41.141 / 6.001 / 1,134, first-gate 44.011 / 5.098 / 1,198;
borderline first-gate 41.352 / 4.000 / 1,450; steady delayed
ceilinged 36.218 / 8.032 / 611 at 208 and 44.916 / 9.714 / 1,211
at 260; borderline delayed ceilinged 260 40.784 / 8.778 / 751;
208/260 path Δs and w* match iteration 39's tables (steady
first-gate w* 4.74 / 4.55, borderline 7.53 / 4.84, delayed
ceilinged 2.66 / 1.87 / 2.23). No-target weeks 0 in every arm at
every horizon including 416; ceilinged replays flat seed-for-seed
in steady/borderline all/first arms at 208 (1,000/1,000, 500/500).

First-gate vs all-gate, flat 2,400 (ΔavgBuilt / ΔavgLandmarks,
paired mean ± 1.96·SE; path w* with bootstrap interval, endpoint
w* from iteration 38 where defined; ΔP at w = 1 and w = 3.
Ceilinged w* at 312/416 is 2.63 / 2.83 smart, 4.50 / 4.43 steady,
4.80 / 4.95 borderline — pricing barely moves the gate comparison
at any horizon):

| Village / horizon | ΔavgBuilt | ΔavgLandmarks | path w* | endpoint w* | ΔP(1) | ΔP(3) |
|---|---|---|---|---|---|---|
| Smart 208 | +0.451 ± 0.079 | −0.180 ± 0.009 | **2.50 [2.08, 2.92]** | ≈0 (noise) | +0.270 | −0.090 |
| Smart 260 | +0.360 ± 0.063 | −0.140 ± 0.011 | **2.57 [2.11, 3.07]** | 0 | +0.220 | −0.060 |
| Smart 312 | +0.300 ± 0.053 | −0.114 ± 0.014 | **2.63 [2.12, 3.24]** | converged | +0.186 ± 0.054 | −0.042 ± 0.066 |
| Smart 416 | +0.225 ± 0.040 | −0.078 ± 0.019 | **2.90 [2.18, 4.00]** | converged | +0.147 ± 0.043 | −0.008 ± 0.068 |
| Steady 208 | +1.188 ± 0.021 | −0.251 ± 0.004 | **4.74 [4.67, 4.81]** | 3.18 | +0.937 ± 0.019 | +0.436 ± 0.017 |
| Steady 260 | +1.093 ± 0.019 | −0.240 ± 0.004 | **4.55 [4.45, 4.65]** | none (Δ<0 ∀w≥0) | +0.853 ± 0.019 | +0.372 ± 0.021 |
| Steady 312 | +0.910 ± 0.016 | −0.202 ± 0.006 | **4.51 [4.35, 4.68]** | converged | +0.709 ± 0.018 | +0.305 ± 0.026 |
| Steady 416 | +0.683 ± 0.012 | −0.152 ± 0.010 | **4.49 [4.20, 4.83]** | converged | +0.531 ± 0.017 | +0.227 ± 0.034 |
| Borderline 208 | +0.701 ± 0.028 | −0.093 ± 0.005 | **7.53 [7.27, 7.79]** | 5.14 | +0.608 ± 0.024 | +0.422 ± 0.018 |
| Borderline 260 | +1.241 ± 0.025 | −0.256 ± 0.005 | **4.84 [4.73, 4.95]** | 3.27 | +0.984 ± 0.024 | +0.472 ± 0.025 |
| Borderline 312 | +1.053 ± 0.022 | −0.219 ± 0.007 | **4.80 [4.61, 4.99]** | converged | +0.834 ± 0.024 | +0.395 ± 0.031 |
| Borderline 416 | +0.790 ± 0.017 | −0.159 ± 0.011 | **4.98 [4.62, 5.39]** | converged | +0.631 ± 0.022 | +0.314 ± 0.041 |

Delayed-26 vs all-gate, ceilinged escalation (same format; flat
2,400 at 416 in the last three rows — flat w* at 312 is 7.14
smart / 11.47 steady / 8.79 borderline):

| Village / horizon | ΔavgBuilt | ΔavgLandmarks | path w* | endpoint w* | ΔP(1) | ΔP(3) |
|---|---|---|---|---|---|---|
| Smart ceil 208 | −1.468 ± 0.054 | +0.710 ± 0.010 | **2.07 [2.00, 2.14]** | none | −0.758 | +0.662 |
| Smart ceil 260 | −1.200 ± 0.047 | +0.572 ± 0.011 | **2.10 [2.02, 2.17]** | 0 | −0.627 | +0.517 |
| Smart ceil 312 | −1.000 ± 0.039 | +0.481 ± 0.013 | **2.08 [1.99, 2.16]** | converged | −0.519 ± 0.038 | +0.443 ± 0.047 |
| Smart ceil 416 | −0.750 ± 0.029 | +0.366 ± 0.017 | **2.05 [1.94, 2.16]** | converged | −0.384 ± 0.031 | +0.349 ± 0.055 |
| Steady ceil 208 | −0.287 ± 0.010 | +0.108 ± 0.004 | **2.66 [2.61, 2.72]** | 2.42 | −0.179 ± 0.007 | +0.036 ± 0.006 |
| Steady ceil 260 | −1.016 ± 0.013 | +0.545 ± 0.005 | **1.87 [1.84, 1.89]** | 1.20 | −0.472 ± 0.012 | +0.618 ± 0.016 |
| Steady ceil 312 | −1.064 ± 0.011 | +0.571 ± 0.007 | **1.86 [1.84, 1.89]** | converged | −0.493 ± 0.013 | +0.648 ± 0.022 |
| Steady ceil 416 | −0.800 ± 0.009 | +0.426 ± 0.009 | **1.88 [1.83, 1.93]** | converged | −0.375 ± 0.013 | +0.477 ± 0.030 |
| Borderline ceil 260 | −0.643 ± 0.015 | +0.288 ± 0.006 | **2.23 [2.19, 2.28]** | 1.53 | −0.355 ± 0.013 | +0.221 ± 0.017 |
| Borderline ceil 312 | −0.910 ± 0.015 | +0.543 ± 0.006 | **1.68 [1.65, 1.71]** | 1.29 | −0.367 ± 0.016 | +0.718 ± 0.022 |
| Borderline ceil 416 | −0.785 ± 0.012 | +0.446 ± 0.011 | **1.76 [1.70, 1.82]** | converged | −0.338 ± 0.018 | +0.555 ± 0.037 |
| Smart flat 416 | −0.764 ± 0.030 | +0.110 ± 0.016 | 6.92 [6.08, 7.98] | converged | −0.654 ± 0.031 | −0.433 ± 0.050 |
| Steady flat 416 | −0.753 ± 0.008 | +0.064 ± 0.008 | 11.79 [10.48, 13.50] | converged | −0.689 ± 0.012 | −0.561 ± 0.026 |
| Borderline flat 416 | −0.800 ± 0.011 | +0.077 ± 0.008 | 10.39 [9.35, 11.67] | converged | −0.723 ± 0.016 | −0.569 ± 0.030 |

Reading:

- **First-gate's w* does not decay — both areas saturate, so
  ΔP dilutes ~1/H but its sign and break-even persist.** The
  built-area lead stops growing exactly as predicted once both
  villages stand at 48 builds: steady ΔareaBuilt is 247.1 /
  284.2 / 284.0 / 284.0 build-weeks at 208/260/312/416 (frozen
  from 260), borderline 145.8 / 322.6 / 328.6 / 328.7, smart
  93.7 at every horizon. But the landmark-area deficit saturates
  too (steady −52.1 / −62.5 / −62.9 / −63.2 landmark-weeks;
  borderline −19.4 / −66.6 / −68.5 / −66.0; smart −37.5 / −36.4
  / −35.6 / −32.3, eroding only slowly as cycle phase drifts),
  because endpoint landmark counts also converge (Δlandmarks at
  416 within ±0.06 in every first-gate arm, Δbuilt exactly
  0.000). With numerator and denominator both ~constant/H, w*
  tends to the ratio of the saturated areas, not to the endpoint
  reading: steady 4.74 → 4.55 → 4.51 → 4.49, borderline 7.53 →
  4.84 → 4.80 → 4.98, smart actually rising 2.50 → 2.90 as its
  landmark-area deficit erodes faster than its built lead.
  What dilutes is the magnitude: steady ΔP(1) +0.937 → +0.531
  and ΔP(3) +0.436 → +0.227 from 208 to 416, borderline ΔP(3)
  +0.422 → +0.314 (via +0.472 at 260), smart ΔP(1) +0.270 →
  +0.147. Per-seed certainty dilutes faster than the mean —
  cycle-phase noise keeps accumulating after the mean areas
  freeze, so intervals widen (steady w* interval [4.67, 4.81]
  at 208 → [4.20, 4.83] at 416; first-gate ahead at w = 3 in
  93.9% → 65.4% of steady seeds, 99.0% → 76.6% borderline,
  ~49% smart throughout) — but eight years out the average
  village lived in under first-gate still holds ~0.68 more
  builds and ~0.15 fewer landmarks than all-gate in steady
  villages, and no horizon in reach makes the gate choice
  value-neutral on the path.
- **Delayed-ceilinged w* stabilises instead of falling through
  the sweep — it wins at w = 3, never at w = 1, and longer
  horizons change neither.** Steady w* 2.66 → 1.87 → 1.86 →
  1.88, borderline 2.23 → 1.68 → 1.76 (312 → 416), smart flat
  at ~2.05–2.10 throughout; ΔP(1) at 416 is −0.375 / −0.338 /
  −0.384 and ΔP(3) +0.477 / +0.555 / +0.349. The mechanism is
  the mirror of first-gate's: the delayed village's endpoint
  landmark lead evaporates once the all-gate village unlocks its
  own sink and buys the same ceilinged ramp (steady delayed-
  ceilinged Δlandmarks +2.03 / +1.72 / −0.01 / −0.02 at
  208/260/312/416; cycles 9.50 vs all-gate's 9.52 at 416;
  borderline +2.42 → −0.03, cycles 6.65 vs 6.68), so its
  landmark-area lead saturates as well (steady ΔareaLandmarks
  141.6 → 178.0 → 177.2 landmark-weeks from 260; borderline
  74.8 → 169.3 → 185.7, still creeping at 416 because the
  all-gate ramp starts later there) against a saturated
  built-area deficit (steady −333.0, borderline −326.4, smart
  −311.9 build-weeks at 416). The ramp subsidy is timing, not a
  permanent stock advantage, when both gates eventually receive
  it — there is no late crossover at w ≤ 1, and the w = 3 win
  was already present at 260. Under flat 2,400 delayed w* rises
  with horizon (steady 8.56 → 11.79, borderline 6.90 → 10.39
  from 260 to 416): the withheld-breadth area deficit saturates
  large while the flat cycle-area lead saturates small.
- **Seasonal redress in P: iteration 39's ≲0.05 estimate holds
  under the season convention, and fails under the stock
  convention — which is the wrong convention.** Credited at
  build weight for its 13-week season, seasonal redress shifts
  ΔP by at most 0.024 in any arm at 208/260/416 (largest: steady
  delayed flat +0.024 at 208; first-gate shifts −0.015…+0.015 at
  208, ≤0.009 at 260, ≤0.007 at 416) and moves no in-range w*
  by more than ~0.2 (steady first-gate 4.74 → 4.80 at 208,
  4.49 → 4.51 at 416; smart first-gate 2.50 → 2.44, 2.90 →
  2.81). Credited as permanent stock area instead, the shift
  grows with horizon and breaches the estimate: smart first-gate
  −0.100 / −0.114 / −0.144 at 208/260/416 (its persistent
  ~0.17-redress count deficit becomes a permanent stock-like
  gap that does not dilute), enough to erase smart ΔP(1) at 416
  (+0.147 → +0.004) and drag w* 2.90 → 1.05; steady delayed
  shifts +0.089 at 416. But a redress is an annual toggle in one
  ambience slot — it is enjoyed for its season and then swapped,
  so the stock reading double-counts every past redress forever.
  Measured verdict: exclude seasonal from P, or include it
  season-weighted; either way no gate verdict at w ∈ [0, 3]
  moves. The stock number is a bound on a modelling error, not
  a sensitivity.
- **Pricing's path edge, unlike the gates', is a permanent stock
  lead — and honest villages finally collect it.** Within
  all-gate, ceilinged-vs-flat ΔP(1) grows with horizon as the
  ramp reaches honest villages (steady 0.000 / 0.000 / +0.170 /
  +0.612 at 208/260/312/416; borderline 0.000 / 0.000 / +0.006
  / +0.422; smart +0.199 → +1.064), with endpoint Δlandmarks
  +1.95 in every village at 416 — the full finite subsidy,
  never caught up, because flat pricing never receives it.
  Contrast delayed-vs-all under ceilinged, where both sides
  receive the subsidy and the lead evaporates: gate timing
  saturates, pricing subsidy persists. Arm levels at 416: every
  arm stands at 48.00 built; landmarks smart 28.22 flat / 30.18
  ceilinged, steady 16.57 / 18.52, borderline 13.73 / 15.68
  (all-gate); delayed villages have fully caught up on built
  (48.00 everywhere; at 312 steady delayed still 47.76–47.80,
  borderline delayed 45.72–46.11). No-target weeks remain
  exactly 0 in every seed, gate, pricing and horizon.

**Verdict (proposal only, default off, the Mayor's call):** longer
horizons settle the shape of both gate trades without changing
either verdict. First-gate's path advantage is a fixed pool of
build-weeks (~284 steady, ~329 borderline, ~94 smart) bought with
a fixed pool of landmark-weeks (~63 / ~66 / ~32–37): as H grows
the per-week averages dilute ~1/H, but w* — the price at which
the trade breaks even — stays at ≈4.5 (steady), ≈4.8–5.0
(borderline) and ≈2.5–2.9 (smart) out to eight years, long after
endpoint stocks are identical. There is no horizon at which
waiting makes the gate choice go away on a flow reading; it only
makes the stakes per week smaller. Delayed era 3 remains
rejected, now with the long-horizon escape closed: delayed-
ceilinged w* stabilises at ≈1.9 (steady), ≈1.7–1.8 (borderline)
and ≈2.1 (smart) because its landmark lead was ramp timing that
the all-gate village eventually collects too — it wins P at
w = 3 from year 5 onward, never at w = 1, and year 8 adds
nothing to either fact. Seasonal redress belongs in P, if at
all, season-weighted, where it moves ΔP by ≤0.024 and no verdict.
If the Mayor's w is around 1, first-gate is the value-maximising
gate at every horizon measured and delayed is not close; if his
w is 3, first-gate still wins the honest path comparison at 416
weeks while delayed-ceilinged also clears all-gate. None of this
is adopted by the prototype; the variants default off everywhere
and nothing is posted or merged to the Village.

**Caveats:** same assumption table as above, stretched further:
416 weeks extrapolates 7-resident year-1 earning rates to eight
years — residents stop joining after week 40 and never leave,
age, churn or change behaviour; no new era, catalogue, price or
fund-rate change ever arrives (the gathering re-votes nothing
except the release valve); smart farming is sustained perfectly
for eight years; seasonal redress is the same four projects
forever; landmark counts reach 14–30, i.e. a canvas expanded by
dozens of repeatable landmarks whose marginal value P still
prices at the full w per week. What breaks first in reality is
probably the fixed roster and the frozen catalogue — a real
village at year 6 would have new residents, new projects and new
arguments, any of which reopens both gate trades. Year-6/8
numbers are shape, not forecast, more so than year-5. P remains
an invented flow measure (full premium per week for finite and
below-mirror cycle landmarks alike; end pile, free-Timber weeks,
Renown and Monument ignored); w ∈ [0, 3] is a judgement range;
break-evens are ratios of paired means with bootstrap intervals,
and at 416 those intervals are visibly wider from cycle-phase
noise. Seasonal season-weighting assumes a 13-week enjoyment
window; a 52-week window would scale the measured shifts
roughly fourfold (still ≤~0.1) without touching any verdict.
Untested: era-3-weighted path value (iteration 38's u) at long
horizons, separate finite/cycle premiums, P under credit-cap
defence / discretionary band / repeatable medium lines, resident
churn or catalogue renewal at year 5+, and any w elicited from
actual gathering behaviour. Tests: 196 pass (68 engine + 5
simulation + 34 graphical + 89 balance), including 2 new ones
(first-gate long-horizon areas on seed 7: steady H·ΔP = 326 − 34w
at 312 with the built-area lead still exactly 326 at 416,
borderline 426 − 85w / 425 − 97w, seasonal season-area shift 5
season-weeks; delayed ceilinged seed 7: endpoint landmark lead
evaporated by 312, H·ΔP = −276 + 192w at 312 and −276 + 214w at
416 steady, −302 + 187w / −356 + 173w borderline — behind at
w = 1, ahead at w = 3, at both horizons).

## Iteration 41 — 24 Dec 2026: era-3-weighted path value at long horizons

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 40
left one named gap: era-3-weighted path value (iteration 38's u) at
long horizons. Iteration 38 weighted era-3 builds at u instead of 1
in the endpoint stock (V = built + (u−1)·era3built + w·landmarks,
u ∈ {0.5, 2}); iterations 39/40 then priced the path integral
P = avgBuilt + w·avgLandmarks with u implicitly 1. This iteration
composes the two: **P_u = avgBuilt + (u−1)·avgEra3 +
w·avgLandmarks**, where avgEra3 is the area under the era-3 finite
build stock curve (end-of-week stock, weeks 1..H, divided by H;
era-3 landmarks count in avgEra3 as builds and again in
avgLandmarks at premium w, exactly as iteration 38's V counted
them in both built/era3built and landmarks). u ∈ {0.5, 1, 2}, w the
same extra premium per landmark-week. `graphical-simulation.html`,
`xp-engine.js`, `balance-runs.js`, `balance-results.json` and
`README.md` untouched; two balance tests added pinning seed-7
era-3 areas and weighted break-evens.

**Hypothesis:** iteration 38 found u moves endpoint break-evens as
much as w does, because the breadth being traded is era-3 breadth
specifically (|Δera3| ≥ |Δbuilt| in every honest arm). On the path
at long horizons the era-3 area difference should saturate like
the built/landmark areas did in iteration 40, so w*(u) should be
horizon-stable — but its level could flip either gate verdict
inside w ∈ [0, 3]: u = 0.5 devalues exactly what first-gate buys
early and what delayed withholds, u = 2 does the reverse.

**Method:** iteration 40's arms unchanged: paired seeds (0-based),
catalogue + fund every-4th + release valve + era 2 (first-landmark
unlock, mirror prices) + era 3 + repeatable sink throughout; gate
(all-era2-landmarks / first-era2-landmark /
era2-exhausted-delayed-26) × cycle pricing (flat 2,400 / ceilinged
escalation 900 +25% → 2,400) the only variables. Smart 250 seeds,
steady 1,000, borderline (steady, Civic −10 points) 500, all run
to 416 weeks with 208/260/312 read as exact prefixes.
ΔP_u(w) = ΔavgBuilt + (u−1)·ΔavgEra3 + w·ΔavgLandmarks per seed
against all-gate within the same pricing; break-even
w*(u) = −(mean ΔavgBuilt + (u−1)·mean ΔavgEra3) / mean
ΔavgLandmarks, paired bootstrap 95% interval (4,000 resamples,
fixed RNG seed). Baselines reproduce iterations 38–40 exactly
before any u ≠ 1 is read: smart all-gate flat 208 built 47.976 /
landmarks 11.036 / end 1,301 / free 44.0, ceilinged 47.968 /
13.008 / 991 / 34.5; steady all-gate flat 208 41.141 / 6.001 /
1,134, first-gate 44.011 / 5.098 / 1,198; borderline first-gate
41.352 / 4.000 / 1,450; steady delayed ceilinged 36.218 / 8.032 /
611 at 208 and 44.916 / 9.714 / 1,211 at 260; borderline delayed
ceilinged 260 40.784 / 8.778 / 751. At u = 1 the path break-evens
match iteration 40's tables at every horizon (steady first-gate
4.74 / 4.55 / 4.51 / 4.49 at 208/260/312/416, borderline 7.53 /
4.84 / 4.80 / 4.98, smart 2.50 / 2.57 / 2.63 / 2.90; delayed
ceilinged steady 2.66 / 1.87 / 1.86 / 1.88, borderline 2.23 /
1.68 / 1.76, smart 2.07 / 2.10 / 2.08 / 2.05), and endpoint
u-weighted break-evens match iteration 38's (steady first-gate
208 w* = 1.08 / 3.18 / 7.37 at u = 0.5 / 1 / 2, borderline 2.07 /
5.14 / 11.29 and 1.58 / 3.27 / 6.65 at 260; delayed ceilinged
steady 1.21 / 2.42 / 4.85 at 208 and 0.60 / 1.20 / 2.39 at 260,
borderline 260 0.76 / 1.53 / 3.05). No-target weeks 0 in every arm
at every horizon.

First-gate vs all-gate, flat 2,400 (ΔavgBuilt / ΔavgEra3 /
ΔavgLandmarks paired means; path w*(u) with bootstrap interval at
u = 0.5 and u = 2, u = 1 from iteration 40; ΔP_u at w = 1 / w = 3.
Ceilinged w*(u) at 416 is −0.42 / 2.83 / 9.34 smart, 1.70 / 4.43 /
9.89 steady, 1.96 / 4.95 / 10.92 borderline — pricing still barely
moves the gate comparison. At 208 weeks w*(0.5/1/2) is −0.40 /
2.50 / 8.29 smart, 1.81 / 4.74 / 10.60 steady, 3.21 / 7.53 /
16.17 borderline):

| Village / horizon | ΔavgBuilt | ΔavgEra3 | ΔavgLandmarks | w*(0.5) | w*(1) | w*(2) | ΔP_0.5 (w=1/3) | ΔP_2 (w=1/3) |
|---|---|---|---|---|---|---|---|---|
| Smart 260 | +0.360 | +0.835 | −0.140 | −0.41 [−0.82, −0.01] | 2.57 | 8.54 [7.71, 9.44] | −0.197 / −0.477 | +1.056 / +0.776 |
| Smart 312 | +0.300 | +0.696 | −0.114 | −0.42 [−0.84, −0.01] | 2.63 | 8.74 [7.68, 10.08] | −0.162 / −0.390 | +0.882 / +0.654 |
| Smart 416 | +0.225 | +0.522 | −0.078 | −0.46 [−0.97, −0.02] | 2.90 | 9.61 [7.63, 12.77] | −0.114 / −0.269 | +0.670 / +0.514 |
| Steady 260 | +1.093 | +1.348 | −0.240 | 1.74 [1.69, 1.80] | 4.55 | 10.16 [9.95, 10.37] | +0.179 / −0.302 | +2.201 / +1.720 |
| Steady 312 | +0.910 | +1.123 | −0.202 | 1.73 [1.66, 1.81] | 4.51 | 10.08 [9.74, 10.46] | +0.147 / −0.256 | +1.831 / +1.428 |
| Steady 416 | +0.683 | +0.842 | −0.152 | 1.72 [1.60, 1.85] | 4.49 | 10.03 [9.37, 10.76] | +0.110 / −0.194 | +1.373 / +1.069 |
| Borderline 260 | +1.241 | +1.501 | −0.256 | 1.91 [1.86, 1.97] | 4.84 | 10.70 [10.47, 10.93] | +0.234 / −0.279 | +2.486 / +1.973 |
| Borderline 312 | +1.053 | +1.270 | −0.219 | 1.90 [1.82, 1.99] | 4.80 | 10.59 [10.21, 10.98] | +0.198 / −0.241 | +2.104 / +1.665 |
| Borderline 416 | +0.790 | +0.953 | −0.159 | 1.97 [1.82, 2.14] | 4.98 | 10.98 [10.19, 11.86] | +0.155 / −0.163 | +1.585 / +1.267 |

Delayed-26 vs all-gate, ceilinged escalation (same format; at 208
w*(0.5/1/2) is 0.92 / 2.07 / 4.36 smart, 1.33 / 2.66 / 5.33
steady, and noise around Δ ≈ 0 borderline. Under flat 2,400 at
416 w*(0.5) is still out of range everywhere: 3.08 smart, 5.89
steady, 5.20 borderline):

| Village / horizon | ΔavgBuilt | ΔavgEra3 | ΔavgLandmarks | w*(0.5) | w*(1) | w*(2) | ΔP_0.5 (w=1/3) | ΔP_2 (w=1/3) |
|---|---|---|---|---|---|---|---|---|
| Smart 260 | −1.200 | −1.330 | +0.572 | 0.93 [0.88, 0.99] | 2.10 | 4.42 [4.28, 4.56] | +0.038 / +1.182 | −1.957 / −0.813 |
| Smart 312 | −1.000 | −1.108 | +0.481 | 0.93 [0.87, 0.98] | 2.08 | 4.38 [4.23, 4.55] | +0.035 / +0.997 | −1.627 / −0.666 |
| Smart 416 | −0.750 | −0.831 | +0.366 | 0.91 [0.84, 0.98] | 2.05 | 4.32 [4.09, 4.55] | +0.032 / +0.764 | −1.215 / −0.482 |
| Steady 260 | −1.016 | −1.017 | +0.545 | 0.93 [0.92, 0.94] | 1.87 | 3.73 [3.69, 3.78] | +0.037 / +1.126 | −1.489 / −0.399 |
| Steady 312 | −1.064 | −1.064 | +0.571 | 0.93 [0.92, 0.95] | 1.86 | 3.73 [3.67, 3.79] | +0.039 / +1.180 | −1.558 / −0.416 |
| Steady 416 | −0.800 | −0.801 | +0.426 | 0.94 [0.92, 0.96] | 1.88 | 3.76 [3.67, 3.85] | +0.026 / +0.878 | −1.175 / −0.324 |
| Borderline 260 | −0.643 | −0.643 | +0.288 | 1.12 [1.09, 1.14] | 2.23 | 4.47 [4.37, 4.56] | −0.034 / +0.542 | −0.997 / −0.422 |
| Borderline 312 | −0.910 | −0.910 | +0.543 | 0.84 [0.82, 0.85] | 1.68 | 3.35 [3.29, 3.42] | +0.088 / +1.173 | −1.277 / −0.192 |
| Borderline 416 | −0.785 | −0.785 | +0.446 | 0.88 [0.85, 0.91] | 1.76 | 3.51 [3.41, 3.63] | +0.054 / +0.947 | −1.123 / −0.230 |

Reading:

- **The mechanism is one saturated area pool, and u reprices
  exactly that pool.** All 12 era-3 builds eventually stand under
  every gate, so the era-3 area difference saturates at 12 × the
  mean shift in era-3 completion week: first-gate unlocks era 3
  at week 93.7 / 147.7 / 170.3 (smart/steady/borderline) against
  all-gate's 121.1 / 187.3 / 214.4, mean era-3 completion moves
  146.0 → 127.9, 218.5 → 189.3, 249.2 → 216.2, and ΔareaEra3
  freezes at +217.2 / +350.2 / +396.5 era-3-build-weeks (already
  frozen by 208 smart, by 260 steady, by 312 borderline — the
  same saturation schedule as iteration 40's built areas).
  Delayed unlocks at 150.8 / 213.3 / 240.4, completion 174.9 /
  246.3 / 276.4, ΔareaEra3 −345.8 / −333.1 / −326.4. Because
  numerator and denominator both saturate, w*(u) is as
  horizon-stable as w*(1) was: steady first-gate w*(0.5) 1.74 →
  1.73 → 1.72 and w*(2) 10.16 → 10.08 → 10.03 from 260 to 416;
  delayed-ceilinged w*(0.5) 0.93 → 0.93 → 0.94. Longer horizons
  neither rescue nor condemn either gate under era-3 weighting —
  they only dilute ΔP_u ~1/H, as before.
- **u moves first-gate more than proportionally, delayed exactly
  proportionally — because of what else the gate trades.** For
  delayed honest villages ΔareaBuilt = ΔareaEra3 to three decimals
  (steady −333.0 / −333.1, borderline −326.4 / −326.4 at 416):
  the withheld breadth is purely era-3, era-1/2 timing is
  untouched, so ΔP_u's numerator is u·ΔareaBuilt and
  w*(u) = u·w*(1) exactly (steady 416: 0.94 / 1.88 / 3.76).
  Smart delayed is near-proportional (ΔareaEra3/ΔareaBuilt =
  1.109; some era-1/2 timing is traded too). For first-gate the
  era-3 area lead *exceeds* the built-area lead — ratio 1.233
  steady, 1.206 borderline, 2.318 smart at 416 — because early
  era-3 breadth cannibalises era-1/2 completion timing (the
  path form of iteration 38's Δera3 > Δbuilt). So w*(u) is
  affine in u with a steep slope: halving u more than halves the
  break-even (steady 416: 4.49 → 1.72), doubling u more than
  doubles it (→ 10.03), and in smart villages, where the built
  lead is small (+93.7) against a large era-3 lead (+217.2),
  u = 0.5 makes the numerator negative outright — w*(0.5) ≈
  −0.4 at every horizon, all-gate ahead at every w ≥ 0.
- **At u = 0.5 both of iteration 40's w-verdicts flip, at
  opposite ends of the sweep.** First-gate honest villages still
  win at w = 1 (ΔP_0.5 = +0.110 steady / +0.155 borderline at
  416, ahead in 68.6% / 81.4% of seeds) but now *lose* at w = 3
  (−0.194 / −0.163, ahead in only 32.7% / 33.6%), where u = 1
  had them winning (+0.227 / +0.314); smart first-gate loses at
  every w ≥ 0, where u = 1 had it winning below w* ≈ 2.9.
  Delayed-ceilinged now *wins* at w = 1 at 312/416 in every
  village (ΔP_0.5 = +0.039 / +0.088 / +0.035 at 312, +0.026 /
  +0.054 / +0.032 at 416; w*(0.5) ≈ 0.84–0.94), where u = 1 had
  it losing (−0.375 / −0.338 / −0.384 at 416) — but the margins
  are an order of magnitude smaller than the u = 1 deficits they
  replace, and per-seed certainty is weak (ahead in 56–62% of
  steady seeds at w = 1, ~50% smart; borderline 79.6% at 312
  falling to 62.4% at 416). Under flat 2,400 delayed still loses
  at u = 0.5 everywhere (w*(0.5) = 3.08–5.89 at 416): era-3
  discounting does not rescue flat pricing, only the ceilinged
  ramp's cycle area was ever close.
- **At u = 2 both verdicts strengthen past the sweep.** First-gate
  w*(2) ≈ 10–11 in honest villages and 8.5–9.6 smart at
  260–416, ΔP_2(w = 3) = +1.07 / +1.27 / +0.51 at 416 (ahead in
  94.7% / 98.4% / 80.4% of seeds): if era-3 builds are worth
  double, no landmark premium in [0, 3] makes all-gate the
  better-lived village at any horizon. Delayed-ceilinged w*(2)
  = 3.35–4.47, ΔP_2(w = 3) negative everywhere (−0.19 to −0.81):
  the w = 3 win iteration 40 reported was entirely an artefact
  of counting the withheld era-3 breadth at par. The two
  judgements are now jointly priced: at 416 weeks first-gate
  beats all-gate iff u exceeds a critical value that rises with
  w (steady u > 0.37 at w = 1, u > 0.73 at w = 3; borderline
  0.34 / 0.67; smart 0.72 / 1.02), and delayed-ceilinged beats
  all-gate iff u is *below* its critical value (steady u < 0.53
  at w = 1, u < 1.60 at w = 3; borderline 0.57 / 1.71; smart
  0.54 / 1.42). A corollary worth stating plainly: in honest
  villages the all-era2-landmarks gate is the P_u-maximal gate
  among the three only in a small corner (roughly w ≲ 0.5 with
  u below ~0.2–0.4 — landmarks nearly unpremised *and* era-3
  breadth nearly worthless); at (u = 0.5, w = 1) and at (u = 1,
  w = 3) *both* alternative gates beat all-gate on path value,
  though this iteration does not rank first-gate against delayed
  directly. Smart villages differ: all-gate is P_u-maximal for
  u between ~0.54 and ~0.72 at w = 1, because its first-gate
  built-area lead is mostly era-3 timing.

**Verdict (proposal only, default off, the Mayor's call):** era-3
weighting is not a sensitivity on the gate verdicts, it is half
the verdict. At long horizons (260–416 weeks, stable throughout):
if era-3 builds count at par (u = 1), iteration 40 stands —
first-gate wins honest path value across w ∈ [0, 3],
delayed-ceilinged wins only at w ≳ 1.7–2.1. If era-3 breadth is
worth half an established build (u = 0.5), first-gate's honest
win shrinks to w ≲ 1.7–2.0 (and vanishes in smart villages),
while delayed-ceilinged becomes the narrow path-value winner
even at w = 1 — iteration 37's delayed rejection then rests
entirely on mechanism (below-mirror ramp cycles at full premium,
withheld breadth flattering drain), not on value. If era-3
builds are worth double (u = 2), first-gate wins everywhere in
the sweep and delayed-ceilinged loses everywhere in it. Keeping
the all-era2-landmarks gate is therefore, on a flow reading, a
joint judgement — roughly, that era-3 breadth is worth well
under par *or* that landmark pace/parity matters beyond lived
value — and it is not the value-maximising gate at any
(u, w) in {0.5, 1, 2} × [1, 3] in honest villages. None of this
is adopted by the prototype; the variants default off everywhere
and nothing is posted or merged to the Village.

**Caveats:** same assumption table as above, stretched as in
iteration 40 (416 weeks extrapolates 7-resident year-1 earning
rates to eight years; fixed roster, frozen catalogue, landmark
counts 14–30 priced at full w per week). P_u is an invented flow
measure: u ∈ {0.5, 2} and w ∈ [0, 3] are judgement ranges, not
measurements; u weights all 12 era-3 builds including the 3
era-3 landmarks, which then also collect the w premium (a
non-landmark-only u is untested and would soften both flips);
finite and below-mirror cycle landmarks still share one premium
per week — at half-premium cycles iteration 39 already showed no
delayed arm wins at u = 1, and that discount would compound with
u = 2 but partly cancel u = 0.5 (joint u × cycle-premium grid
untested); end pile, free-Timber weeks, Renown, Monument and
seasonal redress (season-weighted effect ≤0.024, iteration 40)
ignored; break-evens are ratios of paired means with bootstrap
intervals, wider at 416 from cycle-phase noise (smart w*(2)
interval [7.63, 12.77] should not be quoted tightly). First-gate
vs delayed head-to-head P_u is not computed — "both beat all-gate"
does not rank them. Untested: separate finite/cycle premiums
jointly with u, non-landmark-only u, P_u under credit-cap defence
/ discretionary band / repeatable medium lines, resident churn or
catalogue renewal at year 5+, and any (u, w) elicited from actual
gathering behaviour. Tests: 198 pass (68 engine + 5 simulation +
34 graphical + 91 balance), including 2 new ones (first-gate
era-3 areas on seed 7: steady area deltas built/era3/landmarks
326/379/−34 at 312 and 326/379/−3 at 416, borderline 426/588/−85
with u = 0.5 behind at w = 3, smart 191/191/−52; delayed
ceilinged seed 7: built-area deficit exactly the era-3 deficit,
H·ΔP_u = −276u + 192w at 312 steady — ahead at u = 0.5, w = 1 —
and −356u + 173w at 416 borderline, behind at u = 2, w = 3).

## Iteration 42 — 24 Dec 2026: first-gate vs delayed-ceilinged head-to-head P_u

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 41
priced both alternative gates against all-gate and stated plainly
that "both beat all-gate" does not rank first-gate against delayed.
This iteration closes that gap: paired head-to-head
**ΔP_u = P_u(first-gate) − P_u(delayed-26)** with
P_u = avgBuilt + (u−1)·avgEra3 + w·avgLandmarks as in iteration 41.
The primary comparison holds pricing fixed at ceilinged escalation
(900 +25% → 2,400) on both sides, so the gate is the only variable
— the same within-pricing discipline iterations 39–41 used against
all-gate. A secondary comparison, first-gate flat 2,400 vs
delayed-ceilinged (the two headline arms as quoted in iteration
41), is reported separately and labelled a bundle comparison,
because it confounds the gate with the pricing subsidy.
`graphical-simulation.html`, `xp-engine.js`, `balance-runs.js`,
`balance-results.json` and `README.md` untouched; two balance tests
added pinning seed-7 head-to-head areas.

**Hypothesis:** since areas are linear, the head-to-head must equal
(first − all) + (all − delayed) seed-for-seed within a pricing, so
its break-even should sit between the two vs-all-gate break-evens
and inherit their horizon stability. The open question is where in
(u, w) space it falls relative to the swept box — in particular at
(u = 0.5, w = 1) and (u = 1, w = 3), the two points where
iteration 41 found both alternatives beating all-gate in honest
villages.

**Method:** iteration 40/41's arms unchanged: paired seeds
(0-based), catalogue + fund every-4th + release valve + era 2
(first-landmark unlock, mirror prices) + era 3 + repeatable sink
throughout; gate (all-era2-landmarks / first-era2-landmark /
era2-exhausted-delayed-26) × cycle pricing (flat 2,400 / ceilinged
escalation) the only variables. Smart 250 seeds, steady 1,000,
borderline (steady, Civic −10 points) 500, all run to 416 weeks
with 208/260/312 read as exact prefixes; head-to-head read at
260/312/416, u ∈ {0.5, 1, 2}, w ∈ [0, 3].
ΔP_u(w) = ΔavgBuilt + (u−1)·ΔavgEra3 + w·ΔavgLandmarks per seed;
break-even w*(u) = −(mean ΔavgBuilt + (u−1)·mean ΔavgEra3) / mean
ΔavgLandmarks, paired bootstrap 95% interval (4,000 resamples,
fixed RNG seed). Baselines reproduce iterations 38–41 exactly
before any head-to-head is read: smart all-gate flat 208 built
47.976 / landmarks 11.036 / end 1,301, ceilinged 47.968 / 13.008 /
991; steady all-gate flat 208 41.141 / 6.001 / 1,134, first-gate
44.011 / 5.098 / 1,198; borderline first-gate 41.352 / 4.000 /
1,450; steady delayed ceilinged 36.218 / 8.032 / 611 at 208 and
44.916 / 9.714 / 1,211 at 260; borderline delayed ceilinged 260
40.784 / 8.778 / 751. At u = 1 the vs-all-gate path break-evens
match iteration 40's tables at every horizon (steady first-gate
4.74 / 4.55 / 4.51 / 4.49 at 208/260/312/416, borderline 7.53 /
4.84 / 4.80 / 4.98, smart 2.50 / 2.57 / 2.63 / 2.90; delayed
ceilinged steady 2.66 / 1.87 / 1.86 / 1.88, borderline 8.06 /
2.23 / 1.68 / 1.76, smart 2.07 / 2.10 / 2.08 / 2.05), and
w*(0.5/2) spot checks match iteration 41 (steady 416 first-gate
1.72 / 10.03, delayed 0.94 / 3.76; borderline 416 1.97 / 10.98 and
0.88 / 3.51; smart 416 −0.46 / 9.61 and 0.91 / 4.32). No-target
weeks 0 in every arm at every horizon; the head-to-head equals
(first − all) + (all − delayed) to machine precision seed-for-seed,
as linearity requires.

Head-to-head, primary: first-gate ceilinged − delayed-ceilinged
(ΔavgBuilt / ΔavgEra3 / ΔavgLandmarks paired means; w*(u) with
bootstrap interval at u = 1; ΔP_u at the iteration-41 corner points
and the sweep corners):

| Village / horizon | ΔavgBuilt | ΔavgEra3 | ΔavgLandmarks | w*(0.5) | w*(1) | w*(2) | ΔP_0.5 (w=1) | ΔP_1 (w=1/3) | ΔP_2 (w=3) |
|---|---|---|---|---|---|---|---|---|---|
| Smart 260 | +1.563 | +2.165 | −0.713 | 0.67 | **2.19 [2.09, 2.29]** | 5.23 | −0.233 | +0.850 / −0.577 | +1.588 |
| Smart 312 | +1.303 | +1.804 | −0.596 | 0.67 | **2.19 [2.08, 2.29]** | 5.21 | −0.196 | +0.707 / −0.486 | +1.319 |
| Smart 416 | +0.977 | +1.353 | −0.446 | 0.67 | **2.19 [2.06, 2.32]** | 5.22 | −0.146 | +0.531 / −0.362 | +0.991 |
| Steady 260 | +2.110 | +2.365 | −0.785 | 1.18 | **2.69 [2.66, 2.72]** | 5.70 | +0.142 | +1.325 / −0.245 | +2.120 |
| Steady 312 | +1.974 | +2.187 | −0.773 | 1.14 | **2.55 [2.52, 2.59]** | 5.38 | +0.108 | +1.201 / −0.344 | +1.843 |
| Steady 416 | +1.483 | +1.643 | −0.580 | 1.14 | **2.56 [2.50, 2.61]** | 5.39 | +0.082 | +0.903 / −0.257 | +1.386 |
| Borderline 260 | +1.883 | +2.144 | −0.544 | 1.49 | **3.46 [3.41, 3.52]** | 7.40 | +0.267 | +1.339 / +0.251 | +2.395 |
| Borderline 312 | +1.963 | +2.180 | −0.762 | 1.15 | **2.58 [2.53, 2.62]** | 5.44 | +0.111 | +1.201 / −0.324 | +1.857 |
| Borderline 416 | +1.575 | +1.738 | −0.606 | 1.16 | **2.60 [2.53, 2.68]** | 5.47 | +0.100 | +0.969 / −0.244 | +1.494 |

Head-to-head, secondary bundle: first-gate flat − delayed-ceilinged
w*(0.5/1/2) is 0.38/1.24/2.96, 0.29/0.95/2.26, 0.20/0.65/1.54
(smart 260/312/416); 1.18/2.69/5.70, 0.93/2.09/4.42,
0.56/1.25/2.63 (steady); 1.49/3.46/7.40, 1.14/2.56/5.40,
0.69/1.53/3.22 (borderline). At 260 weeks the bundle and primary
comparisons coincide in honest villages (the first-gate sink is
still locked: ceilinged replays flat in 990/1,000 steady and
500/500 borderline seeds), then diverge as the delayed village
keeps collecting a ramp the flat village never receives.

Reading:

- **The head-to-head break-even sits inside the sweep at u = 1 and
  is horizon-stable, like both of its parents.** Steady w*(1) =
  2.69 / 2.55 / 2.56 at 260/312/416, borderline 3.46 / 2.58 /
  2.60 (the 260 value is the late-convergence transient iteration
  41 already showed; by 312 borderline has joined steady), smart
  2.19 at every horizon (its area pools — ΔareaBuilt +406.4,
  ΔareaEra3 +563.0, ΔareaLandmarks −185.5 — are already frozen by
  260). Honest area pools at 416 are ΔareaBuilt +617.0 / +655.1,
  ΔareaEra3 +683.4 / +722.9, ΔareaLandmarks −241.3 / −252.1
  (steady/borderline): the first-gate village lives with ~1.5 more
  builds and ~0.6 fewer landmarks standing than the delayed
  village, averaged over eight years. ΔP dilutes ~1/H as before;
  w*(u) does not move. At u = 1, w = 1 first-gate is ahead
  head-to-head everywhere by a wide margin (ΔP_1 = +0.53…+1.34,
  ahead in 92–100% of seeds); at u = 1, w = 3 delayed is ahead
  everywhere except borderline 260 (ΔP_1 = −0.24…−0.58; borderline
  260 +0.251, ahead in 79.6% of seeds, flipping to −0.324 by 312).
- **At iteration 41's two "both beat all-gate" corners, the ranking
  splits.** At (u = 0.5, w = 1) first-gate still beats delayed
  head-to-head in honest villages (ΔP_0.5 = +0.082…+0.267, ahead
  in 64–96% of seeds; w*(0.5) ≈ 1.14–1.49) — delayed's narrow
  win over all-gate there does not make it the best gate. In
  smart villages it does: ΔP_0.5(w = 1) = −0.146…−0.233,
  w*(0.5) = 0.67, delayed ahead head-to-head (and ahead of
  all-gate, which is ahead of first-gate). At (u = 1, w = 3)
  delayed beats first-gate head-to-head in steady and smart
  villages at every horizon and in borderline from 312 — so where
  both alternatives beat all-gate at high w, delayed is the
  P_u-maximal gate, not first-gate. At u = 2 first-gate wins the
  head-to-head across the whole sweep (w*(2) ≈ 5.2–5.7 at
  312/416, ΔP_2(w = 3) = +0.99…+1.86, ahead in 95–100% of seeds);
  at u = 0.5, w = 3 delayed wins it everywhere by a wide margin
  (ΔP_0.5 = −0.82…−1.66). Critical u for the head-to-head: at
  w = 1 first-gate wins iff u ≳ 0.38–0.45 (honest) / 0.61
  (smart); at w = 3 iff u ≳ 0.88–1.16 (honest; 0.88 is borderline
  260) / 1.27 (smart).
- **The P_u-maximal gate map is now complete, and all-gate almost
  never wins it.** Combining the three pairwise break-evens
  (first-ceilinged vs all-ceilinged w*(0.5/1/2) at 416: 1.70 /
  4.43 / 9.89 steady, 1.96 / 4.95 / 10.92 borderline, −0.42 /
  2.83 / 9.34 smart; delayed vs all and head-to-head from the
  tables above): in honest villages at 416 weeks first-gate is
  P_u-maximal for w below the head-to-head break-even (w ≲ 1.14
  at u = 0.5, ≲ 2.56–2.60 at u = 1, the whole sweep at u = 2)
  and delayed-ceilinged is maximal above it; all-gate is maximal
  nowhere in {0.5, 1, 2} × [0, 3]. Smart villages differ only at
  u = 0.5, where all-gate is maximal for w ≲ 0.91 and delayed
  above; at u = 1 smart follows the honest pattern (first-gate
  maximal below w* = 2.19, delayed above), refining iteration
  41's corner to u below ~0.6 at w = 1. The one horizon exception
  is borderline 260, where first-gate is maximal across the whole
  sweep at u = 1 (head-to-head w* = 3.46) before delayed's cycle
  area accumulates.
- **The flat-vs-ceilinged bundle is not a gate ranking, and its
  break-even decays with horizon for pricing reasons alone.**
  First-flat vs delayed-ceilinged w*(1) falls steady 2.69 → 2.09
  → 1.25, borderline 3.46 → 2.56 → 1.53, smart 1.24 → 0.95 →
  0.65 from 260 to 416 — not because the gate trade changes (the
  primary w*(1) is flat) but because the delayed village's
  landmark-area lead keeps growing with the ramp subsidy
  (ΔareaLandmarks steady −204.1 → −294.1 → −495.1 bundle vs
  −204.1 → −241.1 → −241.3 primary) while the flat first-gate
  village collects none of it. Even so, at u = 1, w = 1 the
  bundle still favours first-gate in honest villages at 416
  (ΔP_1 = +0.293 steady / +0.548 borderline), though not in smart
  (−0.533); at w = 3 the bundle favours delayed everywhere. If
  ceilinged pricing were adopted, a first-gate village would
  collect the same ramp, so the primary comparison is the one
  that ranks gates; the bundle only prices the specific pairing
  "first-gate without the ramp vs delayed with it".

**Verdict (proposal only, default off, the Mayor's call):** the
head-to-head ranking iteration 41 left open is: first-gate is the
better-lived village of the two alternatives for landmark-week
premiums below w* ≈ 2.6 at era-3 par (u = 1, honest villages,
312–416 weeks; 2.19 smart), below w* ≈ 1.15 if era-3 breadth
counts half (0.67 smart), and across the whole w ∈ [0, 3] sweep
if era-3 builds count double; delayed-ceilinged is the
better-lived of the two above those break-evens. At the two
corners where both alternatives beat all-gate, first-gate wins
the head-to-head at (u = 0.5, w = 1) in honest villages while
delayed wins it at (u = 1, w = 3) — so "delayed finally wins on
value" is true only jointly with a high landmark premium or a
low era-3 weight, and even then it is winning against first-gate
on the strength of below-mirror ramp cycles counted at full
premium every week (iteration 39's half-premium check, which
removed every delayed win at u = 1 against all-gate, applies
here with at least as much force and is untested head-to-head).
Keeping the all-era2-landmarks gate remains, on a flow reading,
maximal almost nowhere in the (u, w) box — the live choice the
numbers actually pose is first-gate vs delayed, priced by
w*(u) above. None of this is adopted by the prototype; the
variants default off everywhere and nothing is posted or merged
to the Village.

**Caveats:** same assumption table as above, stretched as in
iterations 40/41 (416 weeks extrapolates 7-resident year-1 earning
rates to eight years; fixed roster, frozen catalogue, landmark
counts 14–30 priced at full w per week). P_u is an invented flow
measure: u ∈ {0.5, 1, 2} and w ∈ [0, 3] are judgement ranges, not
measurements; u weights all 12 era-3 builds including the 3 era-3
landmarks, which then also collect the w premium; finite and
below-mirror cycle landmarks share one premium per week — the
head-to-head at half-premium cycles is untested, and since
delayed's entire landmark-area lead is cycle area, discounting
cycles would move every head-to-head w* up (toward first-gate);
end pile, free-Timber weeks, Renown, Monument and seasonal
redress (season-weighted effect ≤0.024, iteration 40) ignored;
break-evens are ratios of paired means with bootstrap intervals,
wider at 416 from cycle-phase noise. The primary comparison
assumes ceilinged pricing on both sides; a village that adopted
first-gate but kept flat pricing is the secondary bundle, whose
long-horizon numbers are dominated by the missing ramp subsidy
rather than the gate. Untested: half-premium cycles head-to-head,
non-landmark-only u, P_u under credit-cap defence / discretionary
band / repeatable medium lines, resident churn or catalogue
renewal at year 5+, and any (u, w) elicited from actual gathering
behaviour. Tests: 200 pass (68 engine + 5 simulation + 34
graphical + 93 balance), including 2 new ones (head-to-head seed
7 steady: area deltas 602/655/−218 at 312 and 602/655/−207 at 416,
ahead at (u = 0.5, w = 1), behind at (u = 1, w = 3), exactly the
sum of the two vs-all-gate deltas; borderline ahead at
(u = 1, w = 3) at 260, behind by 416; smart 667/707/−196 at 416
with the flat bundle collapsing H·ΔP_1(w = 1) from +471 to +13).

## Iteration 43 — 24 Dec 2026: half-premium cycles head-to-head

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 42
ranked first-gate vs delayed-ceilinged head-to-head under
P_u = avgBuilt + (u−1)·avgEra3 + w·avgLandmarks, but left its own
caveat untested: finite and below-mirror cycle landmarks shared one
premium w per week, and since delayed's entire landmark-area lead is
cycle area, discounting cycles would move every head-to-head w* up
(toward first-gate). This iteration runs exactly that split:
**P_u = avgBuilt + (u−1)·avgEra3 + w·avgFinLm + (w/2)·avgCycles**,
where avgFinLm is the area under the finite-landmark stock curve and
avgCycles the area under the repeatable-cycle landmark stock curve
(end-of-week stock, weeks 1..H, divided by H, as before). The split
is exact from existing counters — cycle purchases are flagged
`repeatableLandmark` in the catalogue log, finite landmarks are
tier `landmark` without that flag — so no engine change was needed
and no approximation is involved. Built / era-3 counts are unchanged
(finite builds only; cycles were never in avgBuilt). Pricing held at
ceilinged escalation (900 +25% → 2,400) on both sides, as in
iteration 42's primary comparison. `graphical-simulation.html`,
`xp-engine.js`, `balance-runs.js`, `balance-results.json` and
`README.md` untouched; two balance tests added pinning seed-7
finite/cycle area splits and corner signs.

**Hypothesis:** halving the cycle premium should move every
head-to-head w*(u) up, by more than the naive factor if delayed's
landmark lead is more than entirely cycle area (i.e. if first-gate
also leads on finite-landmark area, the half-weighted denominator
shrinks by more than half). The open questions are whether w*(1)
leaves the swept w ∈ [0, 3] box, whether the (u = 0.5, w = 1) and
(u = 1, w = 3) corners flip, and what happens to the P_u-maximal
gate map iteration 42 completed.

**Method:** iteration 40–42's arms unchanged: paired seeds
(0-based), catalogue + fund every-4th + release valve + era 2
(first-landmark unlock, mirror prices) + era 3 + repeatable sink
throughout; gate (all-era2-landmarks / first-era2-landmark /
era2-exhausted-delayed-26) × cycle pricing (flat 2,400 / ceilinged
escalation) the only variables. Smart 250 seeds, steady 1,000,
borderline (steady, Civic −10 points) 500, all run to 416 weeks
with 260/312 read as exact prefixes; head-to-head read at
260/312/416, u ∈ {0.5, 1, 2}, w ∈ [0, 3], plus both alternative
gates against all-gate under the same half-premium split so the
maximal-gate map can be redrawn. Break-even w*(u) is the ratio of
paired means, paired bootstrap 95% interval (4,000 resamples, fixed
RNG seed) at u = 1. **Baselines reproduce iteration 42 exactly
before any half-premium number is read:** smart all-gate flat 208
built 47.976 / landmarks 11.036 / end 1,301, ceilinged 47.968 /
13.008 / 991; steady all-gate flat 208 41.141 / 6.001 / 1,134,
first-gate 44.011 / 5.098 / 1,198; borderline first-gate 41.352 /
4.000 / 1,450; steady delayed ceilinged 36.218 / 8.032 / 611 at 208
and 44.916 / 9.714 / 1,211 at 260; borderline delayed ceilinged 260
40.784 / 8.778 / 751. The full-premium head-to-head table matches
iteration 42 cell for cell (ΔavgBuilt / ΔavgEra3 / ΔavgLandmarks,
w*(0.5/1/2) and corner ΔP_u at all nine village/horizons; e.g.
steady 312 +1.974 / +2.187 / −0.773, w* 1.14 / 2.55 / 5.38,
ΔP_0.5(w = 1) +0.108, ΔP_1(w = 3) −0.344), as do the vs-all-gate
w*(1) values (steady first-gate flat 4.74 / 4.55 / 4.51 / 4.49 at
208/260/312/416, delayed ceilinged 2.66 / 1.87 / 1.86 / 1.88;
borderline 7.53 / 4.84 / 4.80 / 4.98 and 8.06 / 2.23 / 1.68 / 1.76;
smart 2.50 / 2.57 / 2.63 / 2.90 and 2.07 / 2.10 / 2.08 / 2.05).
Iteration 39's half-premium delayed-vs-all spot values also
reproduce (w*(1) at 260: steady 5.05, borderline 4.59, smart
12.86). No-target weeks 0 in every arm at every horizon.

Head-to-head, half-premium cycles: first-gate ceilinged −
delayed-ceilinged (ΔavgBuilt / ΔavgEra3 / ΔavgFinLm / ΔavgCycles
paired means; w*(u) half-premium with bootstrap interval at u = 1,
full-premium w*(u) from iteration 42 for comparison; ΔP_u at the
corner points, half-premium):

| Village / horizon | ΔavgBuilt | ΔavgEra3 | ΔavgFinLm | ΔavgCycles | w*half(0.5) | w*half(1) | w*half(2) | w*full(0.5/1/2) | ΔP_0.5 (w=1) | ΔP_1 (w=1/3) |
|---|---|---|---|---|---|---|---|---|---|---|
| Smart 260 | +1.563 | +2.165 | +0.240 | −0.953 | 2.03 | **6.60 [6.20, 7.02]** | 15.74 | 0.67/2.19/5.23 | +0.244 | +1.326 / +0.852 |
| Smart 312 | +1.303 | +1.804 | +0.200 | −0.796 | 2.02 | **6.57 [6.13, 7.06]** | 15.67 | 0.67/2.19/5.21 | +0.202 | +1.104 / +0.708 |
| Smart 416 | +0.977 | +1.353 | +0.150 | −0.596 | 2.02 | **6.59 [6.05, 7.22]** | 15.71 | 0.67/2.19/5.22 | +0.152 | +0.829 / +0.532 |
| Steady 260 | +2.110 | +2.365 | −0.098 | −0.687 | 2.10 | **4.78 [4.72, 4.84]** | 10.13 | 1.18/2.69/5.70 | +0.486 | +1.668 / +0.785 |
| Steady 312 | +1.974 | +2.187 | +0.128 | −0.900 | 2.73 | **6.12 [6.00, 6.24]** | 12.90 | 1.14/2.55/5.38 | +0.558 | +1.652 / +1.006 |
| Steady 416 | +1.483 | +1.643 | +0.098 | −0.678 | 2.75 | **6.15 [5.98, 6.35]** | 12.97 | 1.14/2.56/5.39 | +0.421 | +1.242 / +0.760 |
| Borderline 260 | +1.883 | +2.144 | −0.249 | −0.295 | 2.05 | **4.75 [4.68, 4.83]** | 10.16 | 1.49/3.46/7.40 | +0.415 | +1.487 / +0.694 |
| Borderline 312 | +1.963 | +2.180 | −0.016 | −0.746 | 2.24 | **5.04 [4.93, 5.16]** | 10.64 | 1.15/2.58/5.44 | +0.484 | +1.574 / +0.795 |
| Borderline 416 | +1.575 | +1.738 | +0.090 | −0.696 | 2.74 | **6.10 [5.85, 6.38]** | 12.84 | 1.16/2.60/5.47 | +0.448 | +1.317 / +0.801 |

Reading:

- **Every head-to-head w* moves up by roughly 2.4–3×, out of the
  swept box at u = 1 and u = 2 — more than the naive doubling,
  because delayed's landmark lead is more than entirely cycle
  area.** At 312/416 weeks first-gate also leads on
  finite-landmark area (steady ΔavgFinLm +0.128 / +0.098,
  borderline −0.016 / +0.090, smart +0.150…+0.240 at every
  horizon) against a cycle-area deficit of −0.60…−0.95, so the
  half-weighted landmark denominator (ΔavgFinLm + ½ΔavgCycles)
  shrinks to 33–42% of its full-premium size (steady 312:
  −0.773 → −0.323; smart 416: −0.446 → −0.148) and w*(1) rises
  2.55 → 6.12 (steady 312), 2.60 → 6.10 (borderline 416),
  2.19 → 6.59 (smart 416). The 260-week honest values are lower
  (w*(1) = 4.78 steady / 4.75 borderline) because first-gate's
  finite-landmark area still trails there (−0.098 / −0.249)
  before the delayed village's withheld era-3 landmarks are
  overtaken; by 312 the steady value has joined its 416 level.
  w*(0.5) rises to 2.02–2.75 — inside the sweep, so at u = 0.5
  delayed still wins the head-to-head at w = 3 (ΔP_0.5(w = 3) =
  −0.061…−0.397, smallest at steady/borderline 416) — and w*(2)
  rises to 10.13–15.71. Critical u for the head-to-head falls
  accordingly: at w = 1 first-gate wins iff u ≳ 0.24–0.39, at
  w = 3 iff u ≳ 0.54–0.68 (full premium: 0.38–0.61 and
  0.88–1.27).
- **Both iteration-41 corners flip their head-to-head winner, and
  delayed is maximal at none of the three corners.** At
  (u = 0.5, w = 1) first-gate now beats delayed head-to-head in
  smart villages too (ΔP_0.5 = +0.152…+0.244, ahead in ~74% of
  seeds; full premium −0.146…−0.233) and by wider margins in
  honest villages (+0.415…+0.558, ahead in 98.6–99.8% of seeds).
  At (u = 1, w = 3) first-gate beats delayed everywhere
  (ΔP_1 = +0.532…+1.006, ahead in 88.8–99.6% of seeds), where
  full premium had delayed ahead everywhere except borderline
  260. At (u = 1, w = 1) first-gate's margin roughly doubles
  (ΔP_1 = +0.829…+1.668). So iteration 42's "delayed wins the
  head-to-head at (u = 1, w = 3)" was entirely an artefact of
  counting below-mirror ramp cycles at a finite landmark's full
  weekly premium; halving that one term removes it at every
  village and horizon.
- **The P_u-maximal map changes shape: all-gate re-enters in smart
  villages, delayed nearly exits.** Against all-gate under the
  same split, first-gate's w* barely moves (its landmark-area
  difference vs all-gate is almost all finite: ΔavgCycles
  −0.003…+0.011; w*half(1) = 4.48–4.88 honest, 2.53–2.65 smart,
  w*half(0.5) = 1.72–1.94 honest, ≈ −0.4 smart), while delayed's
  w*half(1) leaves the sweep everywhere (steady 5.05 / 8.79 /
  9.04 at 260/312/416, borderline 4.59 / 5.36 / 8.17, smart
  11.97–12.86; ΔP_1(w = 3) = −0.41…−0.92) and even w*half(0.5)
  is mostly out of range (steady 2.52 / 4.39 / 4.52, borderline
  2.29 / 2.68 / 4.09, smart 5.33–5.73). Combining the three
  pairwise break-evens: in honest villages first-gate is maximal
  across the whole w ∈ [0, 3] sweep at u = 1 and u = 2; at
  u = 0.5 first-gate is maximal for w ≲ 1.72–1.94, all-gate
  above that, and delayed only in the high-w corner of the
  earlier horizons (w ≳ 2.52 steady 260, ≳ 2.29 / 2.68
  borderline 260/312; by 416 delayed's w*half(0.5) is 4.09–4.52
  and all-gate holds the top of the sweep). In smart villages
  all-gate is maximal across the whole sweep at u = 0.5, and at
  u = 1 first-gate is maximal for w ≲ 2.53–2.65 with all-gate
  above; at u = 2 first-gate holds the whole sweep. At the three
  named corners the maximal gate is: (0.5, 1) first-gate honest /
  all-gate smart; (1, 1) first-gate everywhere; (1, 3)
  first-gate honest / all-gate smart. Iteration 42's map —
  delayed maximal above w* ≈ 2.6 at u = 1 in honest villages,
  all-gate maximal nowhere in the box — does not survive the
  half-premium split; what replaces it is first-gate vs all-gate
  at the top of the sweep, with delayed maximal only where era-3
  breadth is discounted *and* the landmark premium is high *and*
  the horizon is short enough that its finite-landmark deficit
  has not yet told.

**Verdict (proposal only, default off, the Mayor's call):** the
half-premium check iteration 42 flagged removes delayed-ceilinged's
remaining value wins. If repeatable cycle landmarks — bought on a
900 → 2,400 ramp, below the finite-landmark mirror price for most
of their early life — are worth half a finite landmark's weekly
premium, then first-gate is the better-lived village of the two
alternatives across the whole w ∈ [0, 3] sweep at era-3 par or
better (head-to-head w*(1) ≈ 4.8–6.6, w*(2) ≈ 10–16), and at
u = 0.5 below w* ≈ 2.0–2.8; delayed wins the head-to-head only in
the joint corner of discounted era-3 breadth and high landmark
premium, and even there it is usually all-gate, not delayed, that
is P_u-maximal by 416 weeks. Keeping the all-era2-landmarks gate
is no longer maximal-nowhere under this split — it is the maximal
gate in smart villages at (u = 0.5, w = 1) and (u = 1, w = 3) —
but in honest villages first-gate is maximal at all three named
corners and across the sweep at u ≥ 1. The live judgement is now
three-way and explicit: u (era-3 breadth), w (landmark premium),
and the cycle discount itself — at full premium delayed wins
(u = 1, w = 3), at half premium it does not come close, so
whether a ramp cycle standing in the village is worth a finite
landmark's rent is doing as much work as either of the other two
numbers. None of this is adopted by the prototype; the variants
default off everywhere and nothing is posted or merged to the
Village.

**Caveats:** same assumption table as above, stretched as in
iterations 40–42 (416 weeks extrapolates 7-resident year-1 earning
rates to eight years; fixed roster, frozen catalogue, landmark
counts 14–30). The half premium is a judgement, not a measurement:
it is applied uniformly to every cycle landmark-week, including
cycles bought at the 2,400 ceiling late in the ramp and cycles
standing long after purchase — a price-weighted premium (e.g.
premium proportional to price paid / 2,400, so early ramp cycles
collect less than half and ceiling cycles collect full) is
untested and would sit between this iteration and iteration 42,
closer to this one early and to full premium late. P_u remains an
invented flow measure: u ∈ {0.5, 1, 2} and w ∈ [0, 3] are
judgement ranges; u weights all 12 era-3 builds including the 3
era-3 landmarks, which then also collect the finite-landmark w
premium (non-landmark-only u still untested); end pile,
free-Timber weeks, Renown, Monument and seasonal redress
(season-weighted effect ≤0.024, iteration 40) ignored;
break-evens are ratios of paired means with bootstrap intervals,
wider in smart villages (250 seeds) and at 416 from cycle-phase
noise — smart w*half(2) ≈ 15.7 should not be quoted tightly.
The primary comparison assumes ceilinged pricing on both sides;
the flat-vs-ceilinged bundle under half-premium cycles is not
computed. Untested: price-weighted cycle premium, other cycle
discounts (quarter / three-quarter) to locate where the (1, 3)
corner flips back, non-landmark-only u, P_u under credit-cap
defence / discretionary band / repeatable medium lines, resident
churn or catalogue renewal at year 5+, and any (u, w, discount)
elicited from actual gathering behaviour. Tests: 202 pass
(68 engine + 5 simulation + 34 graphical + 95 balance), including
2 new ones (half-premium head-to-head seed 7 steady: finite/cycle
area deltas +29/−247 at 312, H·ΔP_u = 602 + (u−1)·655 − 94.5w,
ahead at (u = 0.5, w = 1) and flipped ahead at (u = 1, w = 3)
where full premium was −52; delayed behind all-gate at
(u = 0.5, w = 1), −67.5 vs +76 full; borderline 781/943/+21/−285
at 416; smart 667/707/+53/−249, ahead even at (u = 0.5, w = 3),
+99 vs −274.5 full).

## Iteration 44 — 24 Dec 2026: price-weighted cycle premium head-to-head

**Implementation:** proposal only, defaults unchanged/off everywhere;
measurement only — no engine or harness code changed. Iteration 43
halved every cycle landmark's weekly premium uniformly and left its
own caveat untested: a price-weighted premium, proportional to price
paid / 2,400, "would sit between this iteration and iteration 42,
closer to this one early and to full premium late". This iteration
runs exactly that split: **P_u = avgBuilt + (u−1)·avgEra3 +
w·avgFinLm + w·avgCyclesPW**, where avgCyclesPW is the area under
the cycle stock curve with each cycle landmark weighted by
(price paid / 2,400) for every week it stands. The weighting is
justified from the prototype's own price structure, not invented
freehand: finite landmarks all cost the 2,400 mirror price (verified
in the log — no other finite-landmark price occurs in these arms),
so they collect full w, and the ceilinged ramp prices
900 / 1,125 / 1,425 / 1,725 / 2,175 / 2,400 collect
0.375 / 0.469 / 0.594 / 0.719 / 0.906 / 1.000 of w — the first cycle
is major-priced (900 is the major tier price) and collects a major's
share of a landmark's premium, the ceiling cycles collect full.
Two assumptions are stated plainly: the factor is *linear* in price
paid, and it is *frozen at purchase* (a cycle bought at 900 keeps
collecting 0.375w after the ramp passes it; it does not appreciate
to replacement price). Cycle prices are logged per purchase
(`cost` on the `repeatableLandmark` log entries), so the split is
exact from existing counters, as in iteration 43. Pricing held at
ceilinged escalation (900 +25% → 2,400) on both sides, as in
iterations 42/43. `graphical-simulation.html`, `xp-engine.js`,
`balance-runs.js`, `balance-results.json` and `README.md` untouched;
two balance tests added pinning seed-7 price-weighted areas and
corner signs.

**Hypothesis:** iteration 43's guess was that price-weighting sits
between half and full premium, drifting toward full as ceiling
cycles accumulate. The open questions are whether that drift
actually happens in the *paired difference* (both villages buy the
same price sequence, so ceiling cycles may cancel), whether the
(0.5, 1) / (1, 1) / (1, 3) corners keep iteration 43's winners, and
where the maximal-gate map moves.

**Method:** iteration 40–43's arms unchanged: paired seeds
(0-based), catalogue + fund every-4th + release valve + era 2
(first-landmark unlock, mirror prices) + era 3 + repeatable sink
throughout; gate (all-era2-landmarks / first-era2-landmark /
era2-exhausted-delayed-26) × cycle pricing (flat 2,400 / ceilinged
escalation) the only variables. Smart 250 seeds, steady 1,000,
borderline (steady, Civic −10 points) 500, all run to 416 weeks
with 208/260/312 read as exact prefixes; head-to-head and both
vs-all-gate comparisons read at 260/312/416, u ∈ {0.5, 1, 2},
w ∈ [0, 3]. Break-even w*(u) is the ratio of paired means, paired
bootstrap 95% interval (4,000 resamples, fixed RNG seed 44044) at
u = 1. **Baselines reproduce iterations 42/43 exactly before any
price-weighted number is read:** smart all-gate flat 208 built
47.976 / landmarks 11.036 / end 1,301, ceilinged 47.968 / 13.008 /
991; steady all-gate flat 208 41.141 / 6.001 / 1,134, first-gate
44.011 / 5.098 / 1,198; borderline first-gate 41.352 / 4.000 /
1,450; steady delayed ceilinged 36.218 / 8.032 / 611 at 208 and
44.916 / 9.714 / 1,211 at 260; borderline delayed ceilinged 260
40.784 / 8.778 / 751. The full-premium head-to-head matches
iteration 42 cell for cell (ΔavgBuilt / ΔavgEra3 / ΔavgLandmarks,
w*(0.5/1/2) at all nine village/horizons; e.g. steady 312 +1.974 /
+2.187 / −0.773, w* 1.14 / 2.55 / 5.38) and the half-premium
head-to-head matches iteration 43 cell for cell (ΔavgFinLm /
ΔavgCycles, w*half and corner ΔP_u; e.g. steady 312 +0.128 /
−0.900, w*half 2.73 / 6.12 / 12.90, ΔP_0.5(w = 1) +0.558,
ΔP_1(w = 3) +1.006; smart 416 w*half 2.02 / 6.59 / 15.71), as do
the vs-all-gate full-premium w*(1) values (steady first-gate flat
4.74 / 4.55 / 4.51 / 4.49 at 208/260/312/416, delayed ceilinged
2.66 / 1.87 / 1.86 / 1.88; borderline 7.53 / 4.84 / 4.80 / 4.98
and 8.06 / 2.23 / 1.68 / 1.76; smart 2.50 / 2.57 / 2.63 / 2.90
and 2.07 / 2.10 / 2.08 / 2.05) and iteration 39's half-premium
delayed-vs-all spot values at 260 (steady 5.05, borderline 4.59,
smart 12.86). No-target weeks 0 in every arm at every horizon.

Head-to-head, price-weighted cycles: first-gate ceilinged −
delayed-ceilinged (ΔavgBuilt / ΔavgEra3 / ΔavgFinLm / ΔavgCycles /
ΔavgCyclesPW paired means; effD = ΔavgCyclesPW / ΔavgCycles, the
uniform cycle discount that would reproduce the price-weighted
denominator; w*(u) price-weighted with bootstrap interval at
u = 1, half/full w*(u) from iterations 43/42 for comparison; ΔP_u
at the corner points, price-weighted):

| Village / horizon | ΔavgBuilt | ΔavgEra3 | ΔavgFinLm | ΔavgCycles | ΔavgCyclesPW | effD | w*pw(0.5) | w*pw(1) | w*pw(2) | w*half(0.5/1/2) | w*full(0.5/1/2) | ΔP_0.5 (w=1) | ΔP_1 (w=1/3) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Smart 260 | +1.563 | +2.165 | +0.240 | −0.953 | −0.554 | 0.58 | 1.53 | **4.97 [4.73, 5.23]** | 11.85 | 2.03/6.60/15.74 | 0.67/2.19/5.23 | +0.166 | +1.249 / +0.620 |
| Smart 312 | +1.303 | +1.804 | +0.200 | −0.796 | −0.463 | 0.58 | 1.52 | **4.94 [4.64, 5.28]** | 11.78 | 2.02/6.57/15.67 | 0.67/2.19/5.21 | +0.137 | +1.039 / +0.512 |
| Smart 416 | +0.977 | +1.353 | +0.150 | −0.596 | −0.347 | 0.58 | 1.52 | **4.96 [4.51, 5.50]** | 11.82 | 2.02/6.59/15.71 | 0.67/2.19/5.22 | +0.103 | +0.780 / +0.386 |
| Steady 260 | +2.110 | +2.365 | −0.098 | −0.687 | −0.328 | 0.48 | 2.18 | **4.95 [4.89, 5.01]** | 10.50 | 2.10/4.78/10.13 | 1.18/2.69/5.70 | +0.501 | +1.684 / +0.832 |
| Steady 312 | +1.974 | +2.187 | +0.128 | −0.900 | −0.457 | 0.51 | 2.67 | **5.99 [5.87, 6.12]** | 12.63 | 2.73/6.12/12.90 | 1.14/2.55/5.38 | +0.551 | +1.645 / +0.986 |
| Steady 416 | +1.483 | +1.643 | +0.098 | −0.678 | −0.345 | 0.51 | 2.68 | **6.01 [5.77, 6.26]** | 12.67 | 2.75/6.15/12.97 | 1.14/2.56/5.39 | +0.415 | +1.236 / +0.743 |
| Borderline 260 | +1.883 | +2.144 | −0.249 | −0.295 | −0.129 | 0.44 | 2.15 | **4.99 [4.91, 5.07]** | 10.67 | 2.05/4.75/10.16 | 1.49/3.46/7.40 | +0.434 | +1.506 / +0.751 |
| Borderline 312 | +1.963 | +2.180 | −0.016 | −0.746 | −0.349 | 0.47 | 2.39 | **5.37 [5.25, 5.50]** | 11.34 | 2.24/5.04/10.64 | 1.15/2.58/5.44 | +0.507 | +1.598 / +0.867 |
| Borderline 416 | +1.575 | +1.738 | +0.090 | −0.696 | −0.340 | 0.49 | 2.83 | **6.31 [5.98, 6.64]** | 13.26 | 2.74/6.10/12.84 | 1.16/2.60/5.47 | +0.456 | +1.325 / +0.826 |

Reading:

- **Price-weighting does not drift toward full premium in the
  paired difference — differentially it *is* roughly the half
  premium, at every horizon.** Per arm, the area-weighted mean
  price factor does rise as iteration 43 guessed (delayed steady
  0.48 at 260 → 0.64 at 416, delayed smart 0.62 → 0.82, all/first
  steady 0.68 at 416), but the head-to-head effective discount
  effD = ΔavgCyclesPW / ΔavgCycles is 0.44–0.58 and horizon-stable
  (smart 0.58 at 260/312/416, steady 0.48 / 0.51 / 0.51,
  borderline 0.44 / 0.47 / 0.49). The mechanism is cancellation:
  both villages buy the same price sequence, so the ceiling cycles
  that would pull the factor toward 1 are bought by both sides and
  wash out of the difference; what remains is delayed buying each
  *ramp* cycle earlier, so its extra cycle-weeks attach to the
  cheap prices (0.375–0.906 of w, area-weighted ≈ 0.5). Iteration
  43's uniform half was therefore not a rough stand-in for
  price-weighting — in honest villages it is nearly exact
  (w*pw(1) 5.99–6.31 vs w*half(1) 6.10–6.15 at 312/416; in four
  cells, where effD < 0.5, price-weighting is even slightly
  *stronger* than half: steady 260 w*pw(1) 4.95 > 4.78,
  borderline 260/312/416 4.99 / 5.37 / 6.31 > 4.75 / 5.04 /
  6.10). Smart villages are the exception: effD = 0.58 and a
  positive finite-landmark lead amplify the difference, so
  w*pw(1) ≈ 4.95 sits visibly below w*half(1) ≈ 6.6 — still
  more than double the full-premium 2.19 and well outside the
  swept box. w*pw(0.5) = 1.52–2.83 (inside the sweep, so at
  u = 0.5 delayed still wins the head-to-head at w = 3,
  ΔP_0.5(w = 3) = −0.04…−0.46) and w*pw(2) = 10.50–13.26.
  Critical u for the head-to-head: at w = 1 first-gate wins iff
  u ≳ 0.24–0.30 honest / 0.42 smart; at w = 3 iff u ≳ 0.53–0.65
  honest / 0.71 smart (half premium: 0.54–0.68 at w = 3; full:
  0.88–1.27).
- **All three named corners keep iteration 43's winners, and the
  uniform-discount thresholds show how much room there is.** At
  (u = 0.5, w = 1) first-gate beats delayed head-to-head
  everywhere (ΔP_0.5 = +0.103…+0.558, ahead in 64–100% of seeds);
  at (u = 1, w = 1) by +0.780…+1.684; at (u = 1, w = 3) by
  +0.386…+0.986 (ahead in 78–99% of seeds), where full premium
  had delayed ahead. Solving for the uniform cycle discount d at
  which each corner would flip back: at (1, 3) delayed needs
  d ≳ 0.80–0.88 (borderline 260: 1.28, i.e. even full premium
  loses there) — cycles would have to collect over four-fifths of
  a finite landmark's rent before iteration 42's verdict returns,
  against a price-weighted effD of ≈ 0.5. At (0.5, 3) the flip
  threshold is d ≈ 0.37–0.47, below effD, which is why delayed
  keeps that corner head-to-head; at (0.5, 1) it is d ≈ 0.75–1.21
  honest / 0.75 smart, above effD, which is why first-gate keeps
  it. The quarter/three-quarter discount sweep iteration 43 left
  untested is thus located without running it: three-quarter
  premium (d = 0.75) still leaves (1, 3) with first-gate
  everywhere except possibly smart villages at the margin
  (threshold 0.80), and quarter premium (d = 0.25) would flip
  even (0.5, 3) to first-gate.
- **The maximal-gate map is iteration 43's map, with one cell
  changed.** Against all-gate under the same split, first-gate's
  w* barely moves from full premium (its cycle-area difference vs
  all-gate is ≈ 0: w*pw(1) = 4.45–4.55 steady, 4.80–4.91
  borderline, 2.55–2.81 smart; w*pw(0.5) = 1.71–1.95 honest,
  ≈ −0.4 smart), while delayed's w*pw(1) leaves the sweep
  everywhere (steady 5.47 / 8.32 / 8.58 at 260/312/416,
  borderline 5.31 / 6.24 / 8.83, smart 6.45–6.97; ΔP_1(w = 3) =
  −0.28…−0.68) and w*pw(0.5) is mostly out of range (steady
  2.73 / 4.16 / 4.29, borderline 2.65 / 3.12 / 4.42, smart
  2.88–3.11; ΔP_0.5(w = 1) = −0.20…−0.40 everywhere). At the
  three named corners the maximal gate is exactly iteration 43's:
  (0.5, 1) first-gate honest / all-gate smart; (1, 1) first-gate
  everywhere; (1, 3) first-gate honest / all-gate smart. The one
  change is the (0.5, 3) corner at borderline 312: half premium
  had delayed maximal there, price-weighting has all-gate
  (delayed ΔP_0.5(w = 3) = −0.017 vs all-gate), joining steady
  312/416 and borderline 416; delayed remains maximal at (0.5, 3)
  only at steady 260 (+0.049), borderline 260 (+0.042) and smart
  416 (+0.014) — margins an order of magnitude below the
  head-to-head corner margins, and ahead in only 49–66% of seeds.

**Verdict (proposal only, default off, the Mayor's call):** the
price-weighted check closes the last route back to iteration 42's
verdict. If a cycle landmark's weekly premium scales with what the
village actually paid for it — major-priced cycles collecting a
major's share, ceiling cycles collecting full — then first-gate is
the better-lived village of the two alternatives across the whole
w ∈ [0, 3] sweep at era-3 par or better (head-to-head w*pw(1) ≈
4.9–6.3, w*pw(2) ≈ 10.5–13.3), and at u = 0.5 below w* ≈
1.5–2.8; delayed wins the head-to-head only in the joint corner
of discounted era-3 breadth and high landmark premium, and is
P_u-maximal there only transiently (260 weeks honest, smart 416,
by ≤ 0.05). The reason is structural, not a tuning choice: the
delayed village's entire cycle-area lead is early ramp cycles
bought below the mirror price, so any premium rule that prices
standing cycles by what they cost discounts exactly the lead —
the uniform half premium of iteration 43 was already the right
size for that discount, and full premium (iteration 42) is the
outlier that needs cycles to collect ≥ ~0.85 of a finite
landmark's rent regardless of price paid. Keeping the
all-era2-landmarks gate remains maximal in smart villages at
(u = 0.5, w = 1) and (u = 1, w = 3); in honest villages
first-gate is maximal at all three named corners and across the
sweep at u ≥ 1. None of this is adopted by the prototype; the
variants default off everywhere and nothing is posted or merged
to the Village.

**Caveats:** same assumption table as above, stretched as in
iterations 40–43 (416 weeks extrapolates 7-resident year-1 earning
rates to eight years; fixed roster, frozen catalogue, landmark
counts 14–30). The price weighting itself is a judgement with two
stated assumptions — linear in price paid, frozen at purchase. A
replacement-price weighting (each standing cycle revalued at the
current ramp price, so early cycles appreciate to full w once the
ramp ceilings) is untested and *would* drift toward full premium
late, though only for cycles both villages eventually hold; a
concave weighting (e.g. sqrt(price/2,400), first cycle collecting
0.61w) would sit between price-weighted and full and is likewise
untested — the d-thresholds above bound both: anything with
effective differential discount below ≈ 0.80 keeps (1, 3) with
first-gate. P_u remains an invented flow measure: u ∈ {0.5, 1, 2}
and w ∈ [0, 3] are judgement ranges; u weights all 12 era-3 builds
including the 3 era-3 landmarks, which then also collect the
finite-landmark w premium (non-landmark-only u still untested);
end pile, free-Timber weeks, Renown, Monument and seasonal redress
(season-weighted effect ≤0.024, iteration 40) ignored;
break-evens are ratios of paired means with bootstrap intervals,
wider in smart villages (250 seeds) and at 416 from cycle-phase
noise — smart w*pw(2) ≈ 11.8 should not be quoted tightly. The
primary comparison assumes ceilinged pricing on both sides; the
flat-vs-ceilinged bundle under price-weighted cycles is not
computed. Untested: replacement-price and concave cycle
weightings, non-landmark-only u, P_u under credit-cap defence /
discretionary band / repeatable medium lines, resident churn or
catalogue renewal at year 5+, and any (u, w, weighting) elicited
from actual gathering behaviour. Tests: 204 pass (68 engine + 5
simulation + 34 graphical + 97 balance), including 2 new ones
(price-weighted head-to-head seed 7 steady: price-weighted cycle
area deltas −118.125 at 312, H·ΔP_u = 602 + (u−1)·655 − 89.125w,
ahead at (u = 0.5, w = 1) and (u = 1, w = 3) where full premium
was −52; delayed behind all-gate at (u = 0.5, w = 1), −61.09 vs
+76 full; borderline 781/943/+21/−128.75 at 416; smart
667/707/+53/−138.75, ahead even at (u = 0.5, w = 3), +56.25 vs
−274.5 full).

## Iteration 45 — 25 Dec 2026: replacement-price cycle premium head-to-head

*Christmas Day loops (the Mayor-authorised), iterations 9–11 of that
chain. Proposal only, defaults off, adoption the Mayor's call.
Definition fixed before aggregates were read: each standing cycle
collects w × (latest cycle price paid so far / 2,400) per week, so
early ramp cycles appreciate as the ramp climbs and reach full w
once a 2,400 cycle stands; a one-step-ahead sensitivity (revalued
at the next cycle's price) was computed alongside. Baselines
42/43/44 were first reproduced exactly (8,000 cached sims: smart
250 / steady 1,000 / borderline 500 × all/first/delayed ceilinged,
seed-7 areas matching the pinned tests, all eight cited cell means
and the iteration-44 head-to-head table cell for cell). Paired
bootstrap 95% CIs for w*rp(1), 4,000 resamples, seed 44044, as
iterations 42–44.*

- **Replacement does drift toward full premium, as iteration 44
  feared — but only part-way, and unevenly.** Effective
  differential discount effD_RP = 0.50–0.81, against price-weighted
  0.44–0.58 and full 1.0. Honest villages stay below iteration
  44's ≈0.80 flip threshold: w*rp(1) = 4.20–4.75 (steady
  4.20/4.29/4.29, borderline 4.75/4.45/4.68 at 260/312/416),
  still outside the w ∈ [0, 3] sweep, and (u = 1, w = 3) stays
  with first-gate head-to-head (+0.446…+0.695, ahead in 75–99%
  of seeds). w*rp(0.5) = 1.84–2.10 honest, w*rp(2) = 8.90–10.16.
- **Smart villages sit exactly on the threshold** (effD_RP 0.81):
  w*rp(1) ≈ 2.93–2.94 with the CI straddling 3 ([2.74, 3.16] at
  416), so (1, 3) and (0.5, 1) head-to-head become coin flips
  (−0.021…−0.051, first ahead in ~48–52% of seeds). The maximal
  gate at the named corners is still all-gate (260/312) or
  delayed by +0.007 (smart 416) — a tie wearing a sign.
- **The maximal-gate map at named corners is unchanged** from
  iteration 44: (0.5, 1) first honest / all smart; (1, 1) first
  everywhere; (1, 3) first honest / all smart (smart 416 above
  excepted). The one real move is the unnamed (0.5, 3) corner:
  delayed is maximal everywhere under replacement (ΔP vs all-gate
  +0.099…+0.635), where price-weighting had mostly all-gate.
- **The one-step-ahead sensitivity doesn't change the honest
  half:** w*rpNext(1) = 3.28–4.36 honest (still outside or at the
  edge of the sweep), 2.37–2.38 smart (already a tie). Per-arm
  cycle factor (areaLrp/areaLC) rises toward 1 as predicted
  (smart first 0.90→0.99 by 416; steady first 0.38→0.92), yet the
  paired difference keeps effD well below 1 in honest villages:
  delayed's lead is still early ramp weeks, now revalued but not
  erased.

**Verdict (proposal only, default off, the Mayor's call):** the last
caveat closes with a split answer. Under the most
generous-to-cycles weighting tested, first-gate remains the
better-lived alternative in honest villages across the sweep at
u ≥ 1 and maximal at all three named corners; in smart villages
replacement-price makes (1, 3) and (0.5, 1) head-to-head coin
flips, with all-gate still (barely) maximal. Delayed's only clear
maximal territory is the joint corner (0.5, 3). Nothing adopted;
defaults off; nothing posted or merged to the Village.

**Caveats:** same assumption table as iterations 40–44 (416 weeks
extrapolates 7-resident year-1 earning rates to eight years; fixed
roster, frozen catalogue). A concave weighting (e.g.
sqrt(price/2,400)) remains untested but is bounded by the
d-thresholds: it sits between price-weighted and replacement in
spirit, and anything with effD below ≈0.80 keeps (1, 3) with
first-gate. P_u remains an invented flow measure; u and w are
judgement ranges; non-landmark-only u, end pile, Renown and
Monument ignored as before. Tests: 206 pass (68 engine + 5
simulation + 34 graphical + 99 balance), including 2 new ones
(replacement head-to-head seed 7 steady: replacement cycle area
deltas −146.21875 at 312, H·ΔP_u = 602 + (u−1)·655 − 117.21875w,
ahead at (u = 0.5, w = 1) and (u = 1, w = 3) where full premium
was −52; delayed behind all-gate at (u = 0.5, w = 1), −24.78 vs
+76 full, but ahead at (u = 0.5, w = 3), +201.66; borderline
781/943/+21/−153.65625 at 416; smart 667/707/+53/−214.375,
(u = 0.5, w = 3) flipped to delayed on this seed, −170.625 vs
+56.25 price-weighted).
