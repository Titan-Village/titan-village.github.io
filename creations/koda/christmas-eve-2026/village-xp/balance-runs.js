'use strict';
/**
 * Village XP v1.0 — headless balance / learnings runs (prototype only).
 *
 * Proposal only: nothing posted, merged, or ledgered. Uses the real rules
 * engine (xp-engine.js) for caps, levels, newcomer start, bundle gates,
 * quorum/active-set freezing, Timber faucet, and Monument ratchet.
 *
 * What the charter does NOT specify, and this harness must therefore assume
 * (all assumptions are parameters below, sensitivity-tested where it matters):
 *  - Renown award amounts per contribution (charter sets caps only).
 *    Bases mirror simulation.html: build 14, write 12, review 10, integrate 9.
 *  - How weekly contributions are grouped into bundles. Two policies:
 *    "curated" (planned village greedily forms compliant bundles) and
 *    "naive" (simulation.html's sequential chunks of 4).
 *  - How many bundles are medium-or-larger. Assumed: first 2 of 4 target
 *    bundles are medium (needs >=2 Civic), rest small (>=1 Civic),
 *    mirroring simulation.html.
 *  - Newcomer grace duration. Assumed 2 weeks (sensitivity: 0/2/4).
 *  - Timber spend policy / catalogue depth. Assumed a "balanced saver"
 *    (sensitivity: greedy-cheapest, save-everything affordability).
 *  - Monument progress. Charter §6: passive, exogenous (Titan trend),
 *    checkpoints every 6-8 weeks. Modelled as an exogenous advance /
 *    holding / regression process at 7-week checkpoints. It is NOT driven
 *    by bundles or XP here (simulation.html drives it from bundlesDone,
 *    which contradicts §6 — see LEARNINGS.md).
 *  - N^0.75 scaling constant B (charter gives shape, no B, and no mapping
 *    to bundle value / faucet). Faucet stays 300/week in main runs;
 *    scaling arithmetic is analysed deterministically at the end.
 *
 * Run:  node balance-runs.js [--seeds N] [--json]
 * Writes balance-results.json next to this file and prints a summary.
 */
const fs = require('fs');
const path = require('path');
const E = require('./xp-engine.js');

// ---------------------------------------------------------------- RNG utils
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pct = (sorted, q) => sorted.length
  ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))] : NaN;
function stats(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const mean = xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  return {
    n: xs.length, mean: +mean.toFixed(2),
    p10: +pct(s, 0.10).toFixed(2), p50: +pct(s, 0.50).toFixed(2),
    p90: +pct(s, 0.90).toFixed(2),
    min: s.length ? +s[0].toFixed(2) : NaN, max: s.length ? +s[s.length - 1].toFixed(2) : NaN,
  };
}
const r2 = (x) => +x.toFixed(2);

// ---------------------------------------------------------------- parameters
const WEEKS = 52;
const JOIN_WEEKS = [14, 27, 40]; // residents 5, 6, 7 join (4 -> 7 over the year)
const BASE_BY_TYPE = { build: 14, write: 12, review: 10, integrate: 9 };
// Charter sources: build/write/integrate are theme contributions; review is
// reviewing/helping. (simulation.html maps integrate -> presentation and
// never awards personalQuest at all; see LEARNINGS.md.)
const SOURCE_BY_TYPE = { build: 'theme', write: 'theme', integrate: 'theme', review: 'review' };
const TYPE_WEIGHTS = [['build', 0.35], ['write', 0.25], ['review', 0.25], ['integrate', 0.15]];
const TARGET_BUNDLES = ['medium', 'medium', 'small', 'small'];
const COSTS = { decor: 75, medium: 300, major: 900, landmark: 2400, seasonal: 50 };
// Proposal-only earmarked landmark fund (LEARNINGS.md rec. 2/8, default
// off; mechanism declared at runYear's landmarkFund option below):
// every 4th completed bundle's 75 Timber is earmarked — exactly 25% of
// the faucet, in whole bundle units, no fractional Timber.
const LANDMARK_FUND_EVERY = 4;
// Proposal-only fund refinements (LEARNINGS.md iteration 15 verdict,
// default off; mechanism declared at runYear's options below):
// (1) gathering-set rate — when the gathering names the target it also
//     chooses the earmark rate from these three (every 3rd bundle =
//     33% of the faucet, 4th = 25%, 6th = 17%) instead of the charter
//     fixing 25%; (2) release valve — a half-year review gathering
//     (week 26) releases the whole fund back to free Timber and
//     pauses earmarking until the next year if the fund has not
//     reached a quarter of the target cost (600 of 2,400) in half a
//     year, i.e. the earmark pace alone implies a >2-year horizon.
const LANDMARK_FUND_RATES = [3, 4, 6];
const LANDMARK_FUND_RELEASE_WEEK = 26;
const LANDMARK_FUND_RELEASE_BELOW = 600; // quarter of the 2,400 landmark
// Proposal-only fund refinement (LEARNINGS.md iteration 15 verdict #3,
// default off; mechanism declared at runYear's options below): (3)
// free-Timber reserve floor — an earmark bundle's 75 Timber is
// diverted into the fund only if free Timber after the diversion
// would still be at least the floor; otherwise that bundle's 75
// stays free and the earmark is skipped (no catch-up debt). The
// gathering-set menu is anchored to catalogue costs: 150 protects
// one seasonal project, 300 one medium build (the breadth tier the
// strict fund taxes in thin villages), 450 a medium + a seasonal
// (half a major). 0 = off, exactly the strict fund.
const LANDMARK_FUND_RESERVE_FLOORS = [150, 300, 450];
// Proposal-only pace-review responses (iteration 20, default
// 'full-release' = iteration 18's valve exactly; mechanism declared
// at runYear's landmarkFundPaceReviewMode option below): at the same
// week-26 pace trigger, instead of releasing the whole fund the
// gathering may release half of it (whole 75-Timber bundle units,
// rounded up) and pause, step the earmark rate one menu notch down
// (or, sensitivity, up) with the fund untouched, or combine a
// half release with a rate step-down and no pause.
const LANDMARK_FUND_PACE_REVIEW_MODES = ['full-release', 'partial-half',
  'rate-down', 'rate-up', 'partial-half-rate-down'];
// Half of a fund, in whole bundle units, rounded up (so a 375 fund
// releases 225 and keeps 150; a 75 fund releases in full).
const partialHalfRelease = (fund) => Math.min(fund,
  Math.ceil((fund / 2) / 75) * 75);
// One menu notch slower ('down': 3->4, 4->6, 6->6) or faster
// ('up': 6->4, 4->3, 3->3); non-menu sensitivity rates move to the
// nearest menu rate beyond them, or stay at the boundary.
const revotedRate = (every, direction) => direction === 'down'
  ? (LANDMARK_FUND_RATES.find((r) => r > every) ?? every)
  : ([...LANDMARK_FUND_RATES].reverse().find((r) => r < every) ?? every);
// Proposal-only discretionary-band pace-review trigger (iteration 22,
// default off; mechanism declared at runYear's landmarkFundPaceBand
// option below): at the week-26 review, a fund below 450 auto-releases
// (full release + pause, as iteration 18), a fund of 450-900 inclusive
// goes to a gathering vote, and a fund above 900 is untouched. A vote
// is human, so the band is measured only under declared vote-outcome
// scenarios: always release, never release, a seeded coin flip
// (p = 0.5, separate RNG stream so earning/spend pairing is untouched),
// or a deferred second pace check at week 39. Fund balances are whole
// 75-Timber units, so in practice auto is fund <= 375, vote is
// 450-900, and no-release is fund >= 975.
const LANDMARK_FUND_PACE_BAND_AUTO_BELOW = 450;
const LANDMARK_FUND_PACE_BAND_VOTE_UP_TO = 900;
const LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK = 39;
const LANDMARK_FUND_PACE_BAND_SECOND_CHECK_BELOW = 900; // 600 x 39/26
const LANDMARK_FUND_PACE_BAND_VOTES = ['always', 'never', 'coin-flip',
  'second-check'];
const paceBandZone = (fund) => (fund > 0
  && fund < LANDMARK_FUND_PACE_BAND_AUTO_BELOW ? 'auto'
  : fund >= LANDMARK_FUND_PACE_BAND_AUTO_BELOW
    && fund <= LANDMARK_FUND_PACE_BAND_VOTE_UP_TO ? 'vote' : 'none');
// Declared coin for the 'coin-flip' vote scenario: a pure function of
// (seed, review week) on its own stream — it never draws from the
// village RNG, so the same calendar review flips the same way in
// every variant and earning stays paired. Release iff coin < 0.5.
const paceBandVoteCoin = (seed, week) =>
  mulberry32(hashSeed(`pace-band-vote|${seed}|${week}`))();
// Proposal-only pace-review threshold scaling (iteration 24, default
// 'fixed' = the declared below-600 trigger exactly; mechanism declared
// at runYear's landmarkFundReleaseBelowMode option below): the
// declared 600 is a quarter of a 2,400 era-1/mirror landmark but only
// a sixth of a 3,600 premium era-2 landmark, so 'target-quarter'
// rescales the threshold to a quarter of the CURRENT target's cost
// (600 at 2,400 — seed-for-seed identical to fixed — 900 at 3,600).
const LANDMARK_FUND_RELEASE_BELOW_MODES = ['fixed', 'target-quarter'];
const paceReviewThreshold = (mode, below, targetCost) =>
  (mode === 'target-quarter' && targetCost ? targetCost / 4 : below);
// Proposal-only per-target review week (iteration 25, default off;
// mechanism declared at runYear's landmarkFundPerTargetReviewWeek
// option below): iteration 24 showed rescaling the threshold alone
// to a quarter of a 3,600 premium target at week 26 raises the pace
// cutoff 23.08 -> 34.62/week and repeals the fund, while judging the
// same quarter (900) at week 39 — the pace-equivalent week —
// preserves it. Per-target mode generalises that sensitivity: both
// the calendar review week and the threshold scale with the current
// target's price relative to the 2,400 landmark the declared trigger
// was calibrated on (26wk/600 at 2,400 — identical to the declared
// trigger; 39wk/900 at 3,600), so the pace cutoff stays 23.08/week
// and the threshold stays a quarter of the target at the declared
// defaults. The named-target guard scales with the week (age >=
// reviewWeek - 1: 25 weeks at 2,400, 38 at 3,600), so the naming
// deadline is week 1 of the review year either way. With no target
// there is nothing to scale: the declared week/threshold stand.
const paceReviewSchedule = ({ perTargetReviewWeek = false,
  reviewWeek = LANDMARK_FUND_RELEASE_WEEK,
  below = LANDMARK_FUND_RELEASE_BELOW, belowMode = 'fixed',
  targetCost = null } = {}) => {
  if (!perTargetReviewWeek || !targetCost) {
    return { reviewWeek,
      threshold: paceReviewThreshold(belowMode, below, targetCost) };
  }
  const scale = targetCost / COSTS.landmark;
  return {
    reviewWeek: Math.min(WEEKS, Math.max(1, Math.round(reviewWeek * scale))),
    threshold: below * scale,
  };
};
// Sensitivity-only fund target preference (iteration 24, default
// 'least-built' = the declared naming rule exactly): 'era2-first' /
// 'era1-first' restrict the named-target pool to that era's unbuilt
// landmarks while any remain available, so a pace review whose target
// is an era-2 (premium) landmark can be measured on purpose instead
// of only when least-built naming happens to reach one.
const LANDMARK_FUND_TARGET_PREFERENCES = ['least-built', 'era1-first',
  'era2-first'];
// Sensitivity-only mid-cycle rename to a premium target (iteration
// 26, default off; mechanism declared at runYear's
// landmarkFundRenameToPremiumWeek option below): a fund saving
// toward a cheaper (2,400) landmark is renamed at a declared week
// to an unbuilt premium era-2 landmark (3,600), fund balance
// carried over. The pace-review guard is the crux: read literally
// ("target named at least reviewWeek - 1 weeks ago") a rename
// resets the guard clock, so any rename after week 1 of a review
// year evades that year's review under BOTH the fixed 600@26
// trigger (age at week 26 < 25) and the per-target 900@39 trigger
// (age at week 39 < 38) — the naming deadline is week 1 either
// way. renameGuardAges gives the first review at/after a rename
// week under each schedule, assuming the renamed target stays
// named and premium; the guard-preserved reading (the clock
// follows the saving cycle, not the name) is the sensitivity.
const renameGuardAges = (renameWeek) => {
  const firstReview = (reviewWeekOfYear, guardAgeWeeks) => {
    let reviewWeek = reviewWeekOfYear;
    while (reviewWeek < renameWeek) reviewWeek += WEEKS;
    return { reviewWeek, targetAgeWeeks: reviewWeek - renameWeek,
      guardAgeWeeks,
      eligible: reviewWeek - renameWeek >= guardAgeWeeks };
  };
  return { renameWeek,
    fixed: firstReview(LANDMARK_FUND_RELEASE_WEEK,
      LANDMARK_FUND_RELEASE_WEEK - 1),
    perTarget: firstReview(39, 38) };
};
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Proposal-only catalogue-depth exercise (LEARNINGS.md rec. 3, default
// off): a concrete finite catalogue of 24 builds — 8 per branch
// (Hearth / Making / Memory), each branch 3 decor (75) + 3 medium (300)
// + 1 major (900) + 1 landmark (2,400) at charter indicative costs,
// total 13,275 Timber. Every build names its Diorama-Law action and
// slot (replace / toggle within a fixed slot / expand the canvas —
// never merely add; validated against xp-engine checkDioramaUnlock in
// balance-tests.js). Slots are unique: two builds never compete for
// the same fixed slot, and canvas expansions each open a distinct
// district (which is also what raises a district ambience budget, §4).
// Ids/costs for lanterns, noticeboard, porch, circle, hall,
// observatory and beacon-garden match graphical-simulation.html's
// existing 7-build list, so the toy's scene rendering keeps working
// when the catalogue toggle swaps its build list for this one.
const CATALOGUE = [
  // Hearth — gathering, welcome, home.
  { id: 'lanterns', name: 'Lantern Path', branch: 'Hearth', tier: 'decor', cost: 75, action: 'toggle', slotId: 'path-lighting' },
  { id: 'welcome-benches', name: 'Welcome Bench Pair', branch: 'Hearth', tier: 'decor', cost: 75, action: 'replace', slotId: 'porch-benches' },
  { id: 'hearth-banner', name: 'Hearthside Banner', branch: 'Hearth', tier: 'decor', cost: 75, action: 'toggle', slotId: 'square-banner' },
  { id: 'porch', name: 'Welcome Porch Roof', branch: 'Hearth', tier: 'medium', cost: 300, action: 'replace', slotId: 'porch-roof' },
  { id: 'circle', name: 'Gathering Circle', branch: 'Hearth', tier: 'medium', cost: 300, action: 'expand-canvas', slotId: 'green-circle', expandsCanvas: true },
  { id: 'long-table', name: 'Long Table Shelter', branch: 'Hearth', tier: 'medium', cost: 300, action: 'replace', slotId: 'market-awning' },
  { id: 'hearth-hall', name: 'Hearth Hall', branch: 'Hearth', tier: 'major', cost: 900, action: 'expand-canvas', slotId: 'hearth-district', expandsCanvas: true },
  { id: 'beacon-garden', name: 'Beacon Garden', branch: 'Hearth', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'beacon-atoll', expandsCanvas: true },
  // Making — workshop, craft, instruments.
  { id: 'tool-shelf', name: 'Tool Library Shelf', branch: 'Making', tier: 'decor', cost: 75, action: 'replace', slotId: 'workshop-wall' },
  { id: 'makers-mark', name: "Maker's Mark Plaque", branch: 'Making', tier: 'decor', cost: 75, action: 'toggle', slotId: 'workshop-sign' },
  { id: 'drying-racks', name: 'Drying Rack Row', branch: 'Making', tier: 'decor', cost: 75, action: 'toggle', slotId: 'workshop-yard' },
  { id: 'materials-store', name: 'Materials Store', branch: 'Making', tier: 'medium', cost: 300, action: 'replace', slotId: 'storage-lean-to' },
  { id: 'kiln-shelter', name: 'Kiln Shelter', branch: 'Making', tier: 'medium', cost: 300, action: 'expand-canvas', slotId: 'kiln-yard', expandsCanvas: true },
  { id: 'bench-bridge', name: 'Bridge of Benches', branch: 'Making', tier: 'medium', cost: 300, action: 'expand-canvas', slotId: 'cottage-bridge', expandsCanvas: true },
  { id: 'observatory', name: 'Observatory Nook', branch: 'Making', tier: 'major', cost: 900, action: 'replace', slotId: 'workshop-roof' },
  { id: 'great-wheel', name: 'Great Wheel Watermill', branch: 'Making', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'stream-district', expandsCanvas: true },
  // Memory — library, archive, themes.
  { id: 'noticeboard', name: 'Noticeboard', branch: 'Memory', tier: 'decor', cost: 75, action: 'replace', slotId: 'blank-plaque' },
  { id: 'tree-rings', name: 'Tree-Ring Plaques', branch: 'Memory', tier: 'decor', cost: 75, action: 'toggle', slotId: 'community-tree' },
  { id: 'story-stones', name: 'Story Stones', branch: 'Memory', tier: 'decor', cost: 75, action: 'replace', slotId: 'path-edge' },
  { id: 'long-shelf', name: 'Long Shelf Reading Nook', branch: 'Memory', tier: 'medium', cost: 300, action: 'replace', slotId: 'library-wall' },
  { id: 'archivist-porch', name: "Archivist's Porch", branch: 'Memory', tier: 'medium', cost: 300, action: 'replace', slotId: 'library-porch' },
  { id: 'theme-beds', name: 'Theme Garden Beds', branch: 'Memory', tier: 'medium', cost: 300, action: 'toggle', slotId: 'garden-beds' },
  { id: 'hall', name: 'Hall of Themes', branch: 'Memory', tier: 'major', cost: 900, action: 'expand-canvas', slotId: 'themes-district', expandsCanvas: true },
  { id: 'chronicle-spire', name: 'Chronicle Spire', branch: 'Memory', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'chronicle-district', expandsCanvas: true },
];
// Seasonal redress as a repeatable project line (rec. 3), replacing the
// 50-Timber-every-7-weeks token when the catalogue variant is on: one
// named redress project per season, each a swap within the same
// ambience slot (never layers, §4), available from its season turn
// until bought, and available again the next year. Cost 150/project is
// a proposal assumption (charter says seasonal redressing ~50 as a
// sink; a quarterly project at 150 is the same order as the token's
// ~350/year but is a visible gathering choice, not a drip). Maximum
// seasonal sink is therefore 600/year, and only if the gathering
// actually picks the projects over builds — which is part of what the
// exercise measures.
const SEASONAL_PROJECTS = [
  { id: 'redress-spring', name: 'Spring Redress', branch: 'Hearth', tier: 'seasonal', cost: 150, action: 'toggle', slotId: 'ambience-green', availableWeek: 1, repeatable: 'annual' },
  { id: 'redress-summer', name: 'Summer Redress', branch: 'Hearth', tier: 'seasonal', cost: 150, action: 'toggle', slotId: 'ambience-green', availableWeek: 14, repeatable: 'annual' },
  { id: 'redress-autumn', name: 'Autumn Redress', branch: 'Hearth', tier: 'seasonal', cost: 150, action: 'toggle', slotId: 'ambience-green', availableWeek: 27, repeatable: 'annual' },
  { id: 'redress-winter', name: 'Winter Redress', branch: 'Hearth', tier: 'seasonal', cost: 150, action: 'toggle', slotId: 'ambience-green', availableWeek: 40, repeatable: 'annual' },
];

// Proposal-only repeatable medium-tier project lines (LEARNINGS.md
// iteration 14 fix #2, default off): iteration 14 found the catalogue's
// medium tier (9 builds) exhausts in 82% of steady years (median week
// 42) because gathering demand (~10.5 mediums/year steady, deep
// catalogue) exceeds tier supply, while total catalogue cost depth is
// ample. Declared mechanism: ONE named repeatable medium project per
// branch at the charter medium cost (300), each a Diorama-Law
// replace/toggle within its own fixed slot (renewal/refit/rebinding —
// never merely add, never layers), available all year and repeatable
// after completion, but capped at once per line per year — so at most
// 3 repeatable mediums (900 Timber) per year village-wide. The cap is
// the point: an uncapped line is an infinite 300-Timber drain that can
// always outbid landmark saving; a capped line adds bounded tier depth
// (year-1 medium supply 9 -> 12) without becoming the era-2 sink by
// itself. Lines compete as ordinary 300-Timber options under the
// largest-affordable gathering policy (buy probability 30%, least-built
// branch tie-break, as unique mediums), are paid from free Timber only
// when the landmark fund is on, grant no Renown, and never touch
// earning. They are catalogue companions: with catalogueDepth off
// (assumed-deep catalogue) the variant is inert, since deep mediums
// already never exhaust. repeatableMediumPerYear /
// repeatableMediumCost are sensitivity parameters only; ablations and
// the graphical toy use the defaults (1/year/line, 300).
const REPEATABLE_MEDIUM_PROJECTS = [
  { id: 'green-renewal', name: 'Gathering Green Renewal', branch: 'Hearth', tier: 'medium', cost: 300, action: 'toggle', slotId: 'gathering-green', repeatable: 'annual' },
  { id: 'workshop-refit', name: 'Workshop Refit', branch: 'Making', tier: 'medium', cost: 300, action: 'replace', slotId: 'workshop-benches', repeatable: 'annual' },
  { id: 'archive-rebind', name: 'Archive Rebinding', branch: 'Memory', tier: 'medium', cost: 300, action: 'replace', slotId: 'archive-shelves', repeatable: 'annual' },
];
const REPEATABLE_MEDIUM_PER_YEAR = 1; // per line; <= 3/year village-wide
const REPEATABLE_MEDIUM_COST = 300; // charter medium cost

// Proposal-only décor+seasonal in the same gathering (LEARNINGS.md
// iteration 14 fix #3 / rec. 8, default off): iterations 14/16 found
// the one-choice-per-week gathering cannibalises décor and seasonal
// projects whenever a 300-Timber option exists (seasonal line:
// steady décor 3.85 -> 2.54/year; repeatable mediums: décor and
// seasonal each ~-0.7/year). Declared mechanism (see runYear's
// sameGatheringDecorSeasonal option for the full statement): after a
// successful main gathering purchase, the gathering may additionally
// buy at most one unbuilt décor (75) and at most one available
// seasonal project (150) in the same gathering. Extra buys use the
// same 30% buy probability as a smaller-tier main choice.
const SAME_GATHERING_EXTRA_BUY_P = 0.30;

// Proposal-only era-2 catalogue (iteration 23, default off): what
// happens after the first landmark / when the 24-build era-1
// catalogue runs out. Declared mechanism (see runYear's era2Catalogue
// option): a second-era catalogue of 12 builds — 4 per branch, one
// per tier (decor 75 / medium 300 / major 900 / landmark 2,400 at
// charter indicative costs, total 11,025) — unlocks when the first
// era-1 landmark is built. Mirror prices are the control: only depth
// and unlock timing change, so any change in the valve / rate-down /
// trigger conclusions is attributable to the new sink, not to price
// inflation. The premium sensitivity (era2Premium) reprices era 2 at
// decor 150 / medium 450 / major 1,350 / landmark 3,600 (total
// 16,650) to test a pricier second era; the pace-review trigger stays
// at its declared 600 in both, so premium also tests a trigger that
// is no longer a quarter of the target. Slots are era-2-specific and
// unique across both catalogues (Diorama Law, as era 1). Era-2 builds
// are ordinary gathering options once unlocked, and era-2 landmarks
// join the fund's named-target pool once unlocked — so the fund does
// not stop at the third era-1 landmark. Inert without catalogueDepth
// (the assumed-deep catalogue already never exhausts).
const ERA2_CATALOGUE = [
  // Hearth — gathering, welcome, home.
  { id: 'festival-bunting', name: 'Festival Bunting', branch: 'Hearth', tier: 'decor', cost: 75, action: 'toggle', slotId: 'era2-square-bunting', era: 2 },
  { id: 'night-market', name: 'Night Market Stalls', branch: 'Hearth', tier: 'medium', cost: 300, action: 'replace', slotId: 'era2-market-row', era: 2 },
  { id: 'hearthspire-commons', name: 'Hearthspire Commons', branch: 'Hearth', tier: 'major', cost: 900, action: 'expand-canvas', slotId: 'era2-hearthspire-district', expandsCanvas: true, era: 2 },
  { id: 'aurora-hearth', name: 'Aurora Hearth', branch: 'Hearth', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'era2-aurora-atoll', expandsCanvas: true, era: 2 },
  // Making — workshop, craft, instruments.
  { id: 'apprentice-tool-wall', name: 'Apprentice Tool Wall', branch: 'Making', tier: 'decor', cost: 75, action: 'replace', slotId: 'era2-workshop-wall', era: 2 },
  { id: 'glasshouse-workshop', name: 'Glasshouse Workshop', branch: 'Making', tier: 'medium', cost: 300, action: 'expand-canvas', slotId: 'era2-glasshouse-yard', expandsCanvas: true, era: 2 },
  { id: 'clockwork-atelier', name: 'Clockwork Atelier', branch: 'Making', tier: 'major', cost: 900, action: 'replace', slotId: 'era2-workshop-tower', era: 2 },
  { id: 'great-loom-hall', name: 'Great Loom Hall', branch: 'Making', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'era2-loom-district', expandsCanvas: true, era: 2 },
  // Memory — library, archive, themes.
  { id: 'marginalia-plaques', name: 'Marginalia Plaques', branch: 'Memory', tier: 'decor', cost: 75, action: 'toggle', slotId: 'era2-library-steps', era: 2 },
  { id: 'oral-history-booth', name: 'Oral History Booth', branch: 'Memory', tier: 'medium', cost: 300, action: 'replace', slotId: 'era2-library-alcove', era: 2 },
  { id: 'star-chart-gallery', name: 'Star Chart Gallery', branch: 'Memory', tier: 'major', cost: 900, action: 'replace', slotId: 'era2-library-dome', era: 2 },
  { id: 'deep-stacks', name: 'Chronicle Deep Stacks', branch: 'Memory', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'era2-stacks-district', expandsCanvas: true, era: 2 },
];
// Unlock timings: 'first-landmark' is the declared mechanism;
// 'all-landmarks' (era 2 opens only once every era-1 landmark is
// built — pure continuation, no competition with era-1 saving) and
// 'immediate' (era 2 available from week 1 — just a deeper catalogue)
// are sensitivity bounds.
const ERA2_UNLOCKS = ['first-landmark', 'all-landmarks', 'immediate'];
const ERA2_PREMIUM_COSTS = { decor: 150, medium: 450, major: 1350, landmark: 3600 };

// Proposal-only era-3 catalogue (iteration 27, default off): the
// next sink past era-2 exhaustion. Iteration 23 found era 2 only
// postpones the dead-end (smart/busy exhaust the combined 36-build
// catalogue ~week 121-127 at a 156-week horizon); this measures WHEN
// the next sink must arrive. Declared mechanism (see runYear's
// era3Catalogue option): a third-era catalogue of 12 builds —
// 4 per branch, one per tier, mirror prices (decor 75 / medium 300 /
// major 900 / landmark 2,400, total 11,025; combined enabled
// catalogue 48 builds / 35,325) — so only unlock timing varies.
// Era-3 slots are era-3-specific and unique across all catalogues
// (Diorama Law, as eras 1-2). Inert without catalogueDepth AND
// era2Catalogue (its unlock triggers are era-2 events).
const ERA3_CATALOGUE = [
  // Hearth — gathering, welcome, home.
  { id: 'crane-garlands', name: 'Paper Crane Garlands', branch: 'Hearth', tier: 'decor', cost: 75, action: 'toggle', slotId: 'era3-square-garlands', era: 3 },
  { id: 'wintergarden-table', name: 'Long Table Wintergarden', branch: 'Hearth', tier: 'medium', cost: 300, action: 'replace', slotId: 'era3-market-glasshouse', era: 3 },
  { id: 'hearth-amphitheatre', name: 'Common Hearth Amphitheatre', branch: 'Hearth', tier: 'major', cost: 900, action: 'expand-canvas', slotId: 'era3-amphitheatre-district', expandsCanvas: true, era: 3 },
  { id: 'lantern-constellation', name: 'Lantern Constellation', branch: 'Hearth', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'era3-constellation-atoll', expandsCanvas: true, era: 3 },
  // Making — workshop, craft, instruments.
  { id: 'tools-frieze', name: 'Story of Tools Frieze', branch: 'Making', tier: 'decor', cost: 75, action: 'replace', slotId: 'era3-workshop-frieze', era: 3 },
  { id: 'tidewheel-workshop', name: 'Tidewheel Workshop', branch: 'Making', tier: 'medium', cost: 300, action: 'expand-canvas', slotId: 'era3-tidewheel-yard', expandsCanvas: true, era: 3 },
  { id: 'instrument-tower', name: "Instrument Makers' Tower", branch: 'Making', tier: 'major', cost: 900, action: 'replace', slotId: 'era3-instrument-tower', era: 3 },
  { id: 'starforge-hall', name: 'Starforge Hall', branch: 'Making', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'era3-starforge-district', expandsCanvas: true, era: 3 },
  // Memory — library, archive, themes.
  { id: 'margin-markers', name: 'Margin Garden Markers', branch: 'Memory', tier: 'decor', cost: 75, action: 'toggle', slotId: 'era3-library-garden', era: 3 },
  { id: 'cartographers-room', name: "Cartographers' Reading Room", branch: 'Memory', tier: 'medium', cost: 300, action: 'replace', slotId: 'era3-map-room', era: 3 },
  { id: 'memory-theatre', name: 'Memory Theatre', branch: 'Memory', tier: 'major', cost: 900, action: 'replace', slotId: 'era3-memory-theatre', era: 3 },
  { id: 'library-of-seasons', name: 'Library of Seasons', branch: 'Memory', tier: 'landmark', cost: 2400, action: 'expand-canvas', slotId: 'era3-seasons-district', expandsCanvas: true, era: 3 },
];
// Unlock timings (the sensitivity): 'first-era2-landmark' is the
// declared mechanism, parallel to era 2 unlocking at the first
// era-1 landmark (iteration 23's middle that worked);
// 'all-era2-landmarks' (pure continuation), 'era2-exhausted' (the
// next sink chartered only once era 2 is fully built — the literal
// post-exhaustion sink), 'era2-exhausted-delayed-26' (exhaustion
// plus a half-year charter/design lag), and 'immediate' (available
// week 1 — just a deeper catalogue) bound it.
const ERA3_UNLOCKS = ['first-era2-landmark', 'all-era2-landmarks',
  'era2-exhausted', 'era2-exhausted-delayed-26', 'immediate'];
const ERA3_DELAY_WEEKS = 26; // half a year of charter lag

// Proposal-only repeatable next-landmark sink (iteration 28, default
// off): instead of (or after) a finite era 3, one repeatable
// landmark-tier project at the mirror landmark price (2,400) that
// the fund can always name next, so earmarking never goes
// targetless. Declared mechanism (see runYear's repeatableLandmark
// option): finite landmarks keep naming priority — the repeatable
// sink becomes nameable/buyable only once every AVAILABLE finite
// landmark is built (the exact week the fund would otherwise have
// no target), and each purchase renames the next cycle (branch
// rotates Hearth -> Making -> Memory, so the named target is the
// "Next Hearth/Making/Memory Landmark"). It is not a catalogue
// build: it never enters builtIds / builtCount / finite-catalogue
// exhaustion, which keep measuring the finite catalogue; repeatable
// purchases are logged and counted separately. The
// 'catalogue-exhausted' sensitivity waits until every available
// finite build is built, leaving a targetless gap between the last
// landmark and exhaustion. Inert without catalogueDepth (the deep
// catalogue's generic next landmark already repeats).
const REPEATABLE_LANDMARK = {
  id: 'repeatable-next-landmark', tier: 'landmark', cost: 2400,
  action: 'expand-canvas', slotId: 'next-landmark-district',
  expandsCanvas: true, repeatableLandmark: true,
};
const REPEATABLE_LANDMARK_BRANCHES = ['Hearth', 'Making', 'Memory'];
const REPEATABLE_LANDMARK_UNLOCKS = ['all-landmarks', 'catalogue-exhausted'];
// Proposal-only cycle-price sensitivity menu (iteration 29, default
// the 2,400 mirror price above): 900 = a major-tier cycle, 1,500 =
// between major and landmark, 3,600 = the era-2 premium landmark
// price, 4,800 = double mirror. Sensitivity only — the declared
// mechanism stays the mirror price; runYear's repeatableLandmarkCost
// parameterises it (excluded from the seed hash, like the sink
// itself, so prices replay paired village weeks).
const REPEATABLE_LANDMARK_PRICES = [900, 1500, 2400, 3600, 4800];
// Proposal-only capped/premium cycle variants (iteration 30, both
// default off; runYear's repeatableLandmarkEscalation /
// repeatableLandmarkCheapCapPerYear / repeatableLandmarkOverflowCost):
//  - Escalation: each successive cycle costs (1 + escalation) times
//    the previous, from the base price, rounded to the nearest 75
//    (one bundle's Timber). Unbounded — the price eventually leaves
//    any village behind.
//  - Cheap cap + premium overflow: the first
//    repeatableLandmarkCheapCapPerYear cycles each 52-week year cost
//    the (cheap) base price; further cycles that year cost the flat
//    overflow price (the 2,400 mirror in the measured arm), so the
//    sink never goes targetless but cheap cadence is calendar-bound.
//    With overflowCost null the cap is hard: the sink is unnameable /
//    unbuyable for the rest of that year (targetless weeks return).
// Escalation applies to the base price only; the overflow price is
// a flat premium ceiling. Pure helper so tests/deterministic() can
// price a cycle without a run; returns null for a hard-capped cycle.
//
// Proposal-only ceilinged escalation (iteration 35, default off;
// runYear's repeatableLandmarkEscalationCeiling): the escalating
// price is capped at the ceiling, so from 900 at +25% the sequence
// is 900 / 1,125 / 1,425 / 1,725 / 2,175 / 2,400 / 2,400 … — cheap
// entry, mirror price thereafter, never dearer than a finite
// landmark. The ceiling caps the base/escalated price only; a
// cheap-cap overflow price is flat and unaffected, as with
// escalation itself.
//
// Iteration 36 measured the combination (ceilinged escalation +
// cheap cap 2/year + 2,400 overflow): the first two cycles each
// 52-week year are ramp-priced, further cycles that year pay the
// flat overflow. The cheap slot renews yearly but the ramp index
// is the global cycle count, so an overflow purchase burns a ramp
// step and the discount never renews — below-mirror cycles are
// fewer than under ceilinged escalation alone (see LEARNINGS.md).
// No new option: the existing four compose, all default off/null.
const REPEATABLE_LANDMARK_ESCALATION = 0.25;
const REPEATABLE_LANDMARK_ESCALATION_CEILING = REPEATABLE_LANDMARK.cost;
const REPEATABLE_LANDMARK_CHEAP_CAP_PER_YEAR = 2;
const REPEATABLE_LANDMARK_OVERFLOW_COST = REPEATABLE_LANDMARK.cost;
function repeatableLandmarkCycleCost({ baseCost = REPEATABLE_LANDMARK.cost,
  cycle = 0, escalation = 0, escalationCeiling = null,
  cheapCapPerYear = null, boughtThisYear = 0,
  overflowCost = null } = {}) {
  if (cheapCapPerYear !== null && boughtThisYear >= cheapCapPerYear) {
    return overflowCost; // flat premium, or null = hard cap
  }
  const raw = escalation > 0
    ? Math.max(75,
      Math.round(baseCost * (1 + escalation) ** cycle / 75) * 75)
    : baseCost;
  return escalationCeiling === null
    ? raw : Math.min(escalationCeiling, raw);
}

function pickType(rng) {
  let x = rng();
  for (const [t, w] of TYPE_WEIGHTS) { if (x < w) return t; x -= w; }
  return 'integrate';
}
function civicProb(type, mode) {
  if (mode === 'farming') return 0.08; // farmers tag Craft, dodge civic work
  // Reviewing/integrating are usually the civic labour; build/write less so.
  return { build: 0.15, write: 0.25, review: 0.65, integrate: 0.70 }[type];
}

// Mode plans: weekly activity multiplier, quest/presentation probabilities,
// monument exogenous process. "steady"/"quiet"/"farming" mirror
// simulation.html's scriptedPlan activity levels; "random" draws a weekly
// village mood. Farming residents additionally behave differently (below).
function weekPlan(mode, week, rng) {
  switch (mode) {
    case 'steady':
      return { activity: 0.72, questP: 0.75, presentP: 0.60, monAdvance: 0.75, monHold: 0.10, monRegress: 0.15 };
    case 'quiet': {
      if (week % 4 === 3) return { activity: 0.18, questP: 0.25, presentP: 0.20, monAdvance: 0.30, monHold: 0.55, monRegress: 0.15, holding: 'holiday' };
      if (week % 4 === 2) return { activity: 0.30, questP: 0.35, presentP: 0.30, monAdvance: 0.45, monHold: 0.40, monRegress: 0.15, holding: 'travel' };
      return { activity: 0.55, questP: 0.60, presentP: 0.45, monAdvance: 0.65, monHold: 0.15, monRegress: 0.20 };
    }
    case 'farming':
      // Monument process identical to random: XP behaviour must not move it.
      return { activity: 0.95, questP: 0.90, presentP: 0.90, monAdvance: 0.65, monHold: 0.15, monRegress: 0.20 };
    case 'random':
    default:
      return { activity: 0.35 + rng() * 0.45, questP: 0.65, presentP: 0.50, monAdvance: 0.65, monHold: 0.15, monRegress: 0.20 };
  }
}

// ------------------------------------------------------------- bundle forming
// Curated: greedily build a minimal compliant bundle from the pool —
// civic first, then distinct residents (quorum), then a second type.
// Returns {bundles, leftover}. Incomplete target bundles are diagnosed
// from the leftover pool so failure reasons are comparable.
//
// Proposal-only defences (LEARNINGS.md rec. 7, default off, passed as
// `defences` = {bundleCreditCap, distinctMediumCivic}): the allocator
// respects them while forming, as a planned village would — residents
// credited in 2 completed bundles are ineligible for later bundles that
// week (incomplete bundles consume no credit), candidate choice prefers
// the least-credited resident so credit spreads, and a medium bundle's
// Civic slots must come from distinct residents (a second Civic item from
// the same resident is left in the pool for a small bundle instead).
// Civic candidate choice under the distinct-Civic defence prefers the
// resident holding the most Civic items, so duplicate Civic is spent
// first and scarce distinct Civic contributors are preserved for medium
// bundles — without this, greedy small-first allocation would waste a
// farmer's second Civic item on a small bundle and overstate the
// defence's effect.
//
// That rule-aware allocator is itself smarter than the original greedy
// allocator (it completes more bundles even with no defences), so the
// defence comparison must use it on BOTH sides or the allocator, not the
// rule, drives the difference. `plannedAllocation: true` therefore turns
// on least-credited + duplicate-Civic-first candidate choice without any
// eligibility cap; paired baselines use it, defence runs imply it, and
// the main modes / earlier ablations keep the original allocator so
// their numbers stay comparable with the first LEARNINGS.md run.
function formCurated(pool, activeIds, sizes = TARGET_BUNDLES, defences = {}) {
  const attempt = (order) => formCuratedOrder(pool, activeIds, order, defences);
  const a = attempt(sizes);
  const b = attempt([...sizes].reverse());
  const count = (x) => x.bundles.filter((bd) =>
    E.evaluateBundle(bd, { activeResidentIds: activeIds, ...defences }).complete).length;
  // A planned village allocates scarce Civic contributions where they
  // complete the most bundles (small-first can beat medium-first when
  // Civic supply is thin); ties keep the charter-designated order.
  return count(b) > count(a) ? b : a;
}
function formCuratedOrder(pool, activeIds, sizes, defences = {}) {
  const cap = defences.bundleCreditCap
    ? (defences.bundleCreditCap === true
      ? E.PROPOSED_BUNDLE_CREDIT_CAP : defences.bundleCreditCap) : 0;
  const planned = !!(defences.plannedAllocation || cap || defences.distinctMediumCivic);
  const creditCounts = {};
  const capped = (id) => cap && (creditCounts[id] || 0) >= cap;
  const remaining = [...pool];
  const bundles = [];
  for (const size of sizes) {
    const civicReq = size === 'small' ? 1 : 2;
    const distinctCivicReq = defences.distinctMediumCivic && size !== 'small' ? 2 : 0;
    const quorum = Math.max(2, E.quorumFor(activeIds.length));
    const chosen = [];
    const take = (pred, civicTake = false) => {
      let i = -1;
      if (planned) {
        // Planned allocation: spread credit (least-credited first), and
        // spend duplicate Civic before scarce distinct Civic
        // contributors. Pool order breaks ties.
        const civicRemaining = {};
        if (civicTake) {
          for (const c of remaining) {
            if (c.tag === 'civic') civicRemaining[c.residentId] =
              (civicRemaining[c.residentId] || 0) + 1;
          }
        }
        let bestCredit = Infinity, bestCivic = -1;
        remaining.forEach((c, j) => {
          if (capped(c.residentId) || !pred(c)) return;
          const credit = creditCounts[c.residentId] || 0;
          const civic = civicTake ? (civicRemaining[c.residentId] || 0) : 0;
          if (credit < bestCredit
            || (credit === bestCredit && civic > bestCivic)) {
            bestCredit = credit; bestCivic = civic; i = j;
          }
        });
      } else {
        i = remaining.findIndex(pred);
      }
      if (i >= 0) chosen.push(remaining.splice(i, 1)[0]);
      return i >= 0;
    };
    // 1) civic requirement (prefer distinct residents while doing so;
    //    under the distinct-Civic defence, medium Civic MUST be distinct)
    const civicOf = () => chosen.filter((c) => c.tag === 'civic');
    while (civicOf().length < civicReq
      || new Set(civicOf().map((c) => c.residentId)).size < distinctCivicReq) {
      const have = new Set(chosen.map((c) => c.residentId));
      if (!take((c) => c.tag === 'civic' && !have.has(c.residentId), true)
        && (distinctCivicReq || !take((c) => c.tag === 'civic', true))) break;
    }
    // 2) distinct residents up to quorum
    while (new Set(chosen.map((c) => c.residentId)).size < quorum) {
      const have = new Set(chosen.map((c) => c.residentId));
      if (!take((c) => !have.has(c.residentId))) break;
    }
    // 3) at least two types
    if (new Set(chosen.map((c) => c.type)).size < 2) {
      const haveT = new Set(chosen.map((c) => c.type));
      take((c) => !haveT.has(c.type));
    }
    const bundle = { size, contributions: chosen };
    bundles.push(bundle);
    if (planned && E.evaluateBundle(bundle,
      { activeResidentIds: activeIds, ...defences }).complete) {
      for (const id of new Set(chosen.map((c) => c.residentId))) {
        creditCounts[id] = (creditCounts[id] || 0) + 1;
      }
    }
  }
  return { bundles, leftover: remaining, creditCounts };
}
// Naive: simulation.html's sequential chunks of 4 (first two medium).
function formNaive(pool) {
  const bundles = [];
  for (let i = 0; i < pool.length && bundles.length < 6; i += 4) {
    bundles.push({ size: bundles.length < 2 ? 'medium' : 'small', contributions: pool.slice(i, i + 4) });
  }
  return { bundles, leftover: [] };
}

// ------------------------------------------------------------------ one year
function runYear(opts) {
  const { mode, seed, grouping = 'curated', graceWeeks = 2, spendPolicy = 'balanced',
    smartFarming = false, noDiminishing = false, noCivicGate = false,
    awardScale = 1, milestoneAwards = false, civicBoost = 0,
    bundleSizes = 'mixed', contribBoost = false,
    // Proposal-only defences (default off). Deliberately NOT in the RNG
    // seed hash below: before/after runs replay the same village weeks
    // (paired seeds), only bundle eligibility changes. Spend-policy RNG
    // draws can still diverge once Timber balances differ.
    bundleCreditCap = false, distinctMediumCivic = false,
    plannedAllocation = false,
    // Proposal-only variant (LEARNINGS.md rec. 6, default off): at most
    // 1 medium bundle/week, the other three small — weekly Civic
    // requirement for a full faucet drops 6 -> 5. Like the defences it
    // is NOT in the RNG seed hash below, so on/off replay the same
    // village weeks (paired seeds); unlike bundleSizes, whose values
    // are in the hash and so are not paired with the mixed baseline.
    oneMediumBundle = false,
    // Proposal-only variant (LEARNINGS.md rec. 2/5, default off): review
    // contribution base 10 -> 15 (review source cap stays 20). Like the
    // defences and oneMediumBundle it is NOT in the RNG seed hash below,
    // so on/off replay the same village weeks (paired seeds); only the
    // Renown paid per verified review changes. Timber eligibility never
    // reads Renown, so Timber should be identical seed-for-seed.
    reviewBase15 = false,
    // Proposal-only variant (LEARNINGS.md rec. 3, default off): finite
    // 24-build catalogue (CATALOGUE above) + seasonal redress as a
    // repeatable project line, replacing the assumed-deep catalogue
    // and the 50/7-week seasonal token. Like the other variants it is
    // NOT in the RNG seed hash below, so on/off replay the same
    // village weeks (paired seeds) until spend-policy RNG draws
    // diverge once balances / affordable tiers differ. Only the
    // gathering's spend options change; earning is untouched.
    catalogueDepth = false,
    // Proposal-only variant (LEARNINGS.md rec. 2/8, default off):
    // earmarked landmark fund — the named-savings fix for iteration
    // 14's landmark-gap pile. Declared mechanism:
    //  - The gathering names ONE landmark as the fund target (with the
    //    catalogue: the unbuilt landmark in the least-built branch at
    //    naming time, catalogue order breaking ties; the name sticks
    //    until bought, then the next landmark is named. Without the
    //    catalogue: a generic repeatable "next landmark").
    //  - Standing earmark: every landmarkFundEvery-th completed
    //    bundle's 75 Timber (default every 4th = 25% of the faucet)
    //    is earmarked into the fund at settlement, capped at the
    //    target's remaining cost. It does NOT consume the weekly
    //    gathering choice — agency sits in naming the target/rate,
    //    and the gathering still makes its one spend choice, from
    //    free (unearmarked) Timber only.
    //  - Sequestration: non-landmark purchases (décor / medium /
    //    major / seasonal) can only be paid from free Timber
    //    (total balance − fund). The named landmark can be bought
    //    once fund + free reaches its cost, paid from the fund
    //    first with free Timber topping up. No un-earmarking /
    //    release valve and no expiry in this prototype (a real
    //    charter might allow a gathering vote to release; modelling
    //    strict sequestration is what measures the commitment).
    //  - If every catalogue landmark is built there is no target
    //    and earmarking stops. The fund earns nothing, grants no
    //    Renown, and never touches earning.
    // Like the other variants it is NOT in the RNG seed hash below,
    // so on/off replay the same village weeks (paired seeds) until
    // spend-policy RNG draws diverge once free balances differ.
    // landmarkFundEvery was a sensitivity parameter in iteration 15;
    // iteration 18 promotes it to the gathering-set rate (declared
    // choices LANDMARK_FUND_RATES = every 3rd/4th/6th bundle; other
    // positive integers remain sensitivity extremes, e.g. every=1).
    landmarkFund = false, landmarkFundEvery = LANDMARK_FUND_EVERY,
    // Proposal-only fund refinement (LEARNINGS.md iteration 15
    // verdict #2, default off): release valve. Declared mechanism:
    //  - Once a year, at the week-26 gathering (after that week's
    //    earmark, before the spend choice), the gathering reviews
    //    the fund. If the current target has been named for at
    //    least half a year and the fund is still below 600 (a
    //    quarter of the 2,400 target — at that pace the earmark
    //    alone needs >78 more weeks, a >2-year horizon), the
    //    gathering votes to release: the ENTIRE fund returns to
    //    free Timber (total balance unchanged; only the earmark
    //    lifts) and earmarking PAUSES until the next year, when
    //    naming/rate are re-voted. At most one release per year by
    //    construction; the target stays named during the pause.
    //  - A fund at/above 600 is untouched: the valve is a
    //    pace-triggered escape for thin faucets, not a general
    //    un-earmarking. A discretionary release of a near-complete
    //    fund (the gathering's heart has moved on) is agency this
    //    policy cannot model; the unconditional-release sensitivity
    //    (landmarkFundReleaseBelow huge) bounds what exercising it
    //    at week 26 would cost.
    //  - Inert without landmarkFund. Never touches earning or
    //    Renown; released Timber is ordinary free Timber.
    // Like the other variants it is NOT in the RNG seed hash.
    // Sensitivity knobs only: landmarkFundReleaseWeek (review week
    // of year), landmarkFundReleaseBelow (threshold), and
    // landmarkFundReleasePause=false (earmarking resumes the week
    // after release instead of pausing to year-end).
    landmarkFundReleaseValve = false,
    landmarkFundReleaseWeek = LANDMARK_FUND_RELEASE_WEEK,
    landmarkFundReleaseBelow = LANDMARK_FUND_RELEASE_BELOW,
    landmarkFundReleasePause = true,
    // Proposal-only threshold scaling (iteration 24, default 'fixed'
    // reproduces the declared below-600 trigger exactly).
    // 'target-quarter' sets the review threshold to a quarter of the
    // current fund target's cost instead of the fixed 600: identical
    // for a 2,400 era-1/mirror target, 900 for a 3,600 premium era-2
    // target (pace cutoff 23.08 -> 34.62 Timber/week). Everything
    // else — review week, named-target guard, response modes — is
    // unchanged. Inert without landmarkFund + the valve (the review
    // itself); composition with the discretionary band is rejected
    // (the band fixes its own 450/900 thresholds). Never touches
    // earning or Renown. Like the other variants it is NOT in the
    // RNG seed hash.
    landmarkFundReleaseBelowMode = 'fixed',
    // Proposal-only per-target review week (iteration 25, default
    // off reproduces the declared week-26 review exactly). On: the
    // calendar review week AND the threshold scale with the current
    // fund target's price (paceReviewSchedule above) — 26wk/600 for
    // a 2,400 target, 39wk/900 for a 3,600 premium target — so the
    // threshold stays a quarter of the target while the pace cutoff
    // stays 23.08 Timber/week. The review is still once per calendar
    // year, in the week-of-year the CURRENT target's price implies:
    // a premium target named before week 39 is judged at week 39
    // (guard age >= 38), a 2,400 target at week 26 (guard >= 25);
    // renaming across the boundary can therefore skip a year's
    // review (premium bought after week 26, cheaper target named)
    // or add a guard-blocked log entry (cheaper target reviewed at
    // 26, premium named before 39 — age < 38, so it cannot trigger
    // that year; at most one triggered review per year still holds).
    // A release at week 39 pauses earmarking for the remaining 13
    // weeks (vs 26 after a week-26 release); a rate-down at week 39
    // likewise steps the rate for 13 weeks. Inert without
    // landmarkFund + the valve (the review itself, as with the
    // threshold mode; strict-fund reviews are still logged, at the
    // scaled week). Composition with the discretionary band is
    // rejected (the band fixes week 26 and its own thresholds).
    // Never touches earning or Renown. Like the other variants it
    // is NOT in the RNG seed hash.
    landmarkFundPerTargetReviewWeek = false,
    // Sensitivity-only target naming (iteration 24, default
    // 'least-built' is the declared rule exactly): 'era2-first'
    // names an available era-2 landmark while any is unbuilt (then
    // falls back to era 1), 'era1-first' the reverse; within the
    // preferred era the least-built-branch rule still applies. The
    // name still sticks until bought, so era2-first only bites once
    // era 2 is available (pair with era2Unlock 'immediate' to name
    // an era-2 target from week 1 — a declared-target sensitivity,
    // not the natural unlock path). Inert without the catalogue.
    // NOT in the RNG seed hash.
    landmarkFundTargetPreference = 'least-built',
    // Sensitivity-only mid-cycle rename to a premium target
    // (iteration 26, default null = off, exactly the pre-variant
    // behaviour). Declared mechanism: at the START of the declared
    // rename week (before that week's earmark, pace review and
    // spend choice), if the fund's current target is cheaper than
    // an available unbuilt era-2 landmark, the gathering renames
    // the fund to that premium landmark (least-built branch among
    // era-2 landmarks, as era2-first naming). The fund balance,
    // bundle counter, earmark rate and any pause carry over
    // unchanged — only the name (and therefore the remaining cost
    // and the review schedule) changes; earmarking continues
    // toward the pricier target, now capped at its cost. The
    // rename happens at most once (the declared week); if no
    // pricier era-2 landmark is available that week (era 2 still
    // locked, all era-2 landmarks built, or the current target
    // already premium) nothing is renamed and the attempt is
    // logged as not applied. After the renamed target is bought,
    // the next target is named by landmarkFundTargetPreference
    // as usual (the measured scenario pairs rename with
    // 'era1-first', so exactly one saving cycle is premium).
    // landmarkFundRenameResetsGuard (default true) is the literal
    // named-target guard reading: the renamed target counts as
    // named at the rename week, so a rename after week 1 of a
    // review year is guard-blocked at that year's review under
    // both the fixed and per-target schedules (renameGuardAges
    // above). False is the guard-preserved sensitivity: the
    // clock follows the saving cycle and the rename does not
    // reset it. Inert without landmarkFund + catalogueDepth +
    // an available era-2 catalogue. Composition with the
    // discretionary band is rejected (untested; the band fixes
    // week 26 and its own thresholds). Never touches earning or
    // Renown. Like the other variants it is NOT in the RNG seed
    // hash, so rename on/off replay the same village weeks
    // (paired seeds) until spend choices diverge.
    landmarkFundRenameToPremiumWeek = null,
    landmarkFundRenameResetsGuard = true,
    // Proposal-only pace-review responses (iteration 20, default
    // 'full-release' reproduces iteration 18 exactly). Declared
    // mechanism: the trigger is unchanged (week-26 review, target
    // named at least half a year, fund > 0 and below 600, after
    // that week's earmark, before the spend choice; at most one
    // review firing per year). Only the response differs:
    //  - 'partial-half': release half the fund, rounded UP to a
    //    whole 75-Timber bundle unit (375 releases 225, keeps
    //    150); the remainder stays earmarked for the same target
    //    and earmarking pauses to year-end, exactly as the full
    //    valve (landmarkFundReleasePause=false is the no-pause
    //    sensitivity: earmarking resumes the week after review).
    //  - 'rate-down' (rate re-vote): nothing is released; the
    //    earmark rate steps one menu notch slower for the rest of
    //    the year (3rd->4th, 4th->6th, 6th stays 6th), the bundle
    //    counter's phase resets so the next earmark is a full new
    //    interval away, and at the next year the rate is re-voted
    //    back to the gathering-set starting rate (counter phase
    //    resets again) until that year's review. No pause.
    //  - 'rate-up' (sensitivity, catch-up re-vote): same, one
    //    notch faster (6th->4th, 4th->3rd, 3rd stays 3rd).
    //  - 'partial-half-rate-down' (composed sensitivity): release
    //    half as above AND step the rate one notch slower, with
    //    NO pause (earmarking continues at the slower rate); the
    //    pause flag does not apply to this mode.
    // Inert without landmarkFund + landmarkFundReleaseValve (the
    // valve toggle is the pace review itself). Never touches
    // earning or Renown. Like the other variants it is NOT in the
    // RNG seed hash.
    landmarkFundPaceReviewMode = 'full-release',
    // Proposal-only discretionary-band trigger (iteration 22, default
    // off = the declared week-26 / below-600 trigger exactly).
    // Declared mechanism, band on: at the week-26 review gathering
    // (after that week's earmark, before the spend choice; same
    // named-target guard — target named at least 25 weeks ago), a
    // fund below 450 auto-releases in full and earmarking pauses to
    // year-end, a fund of 450-900 inclusive goes to a gathering
    // vote, and a fund above 900 is untouched. A vote to release is
    // the same full release + pause; a vote to keep changes nothing
    // (no pause, earmarking continues). The vote itself is human, so
    // it is modelled only as a declared outcome scenario,
    // landmarkFundPaceBandVote:
    //  - 'always' / 'never': the gathering always / never releases
    //    a band fund. ('never' is exactly a 450 auto trigger;
    //    'always' is exactly a 901 trigger — the band's two bounds.)
    //  - 'coin-flip': release with p = 0.5, drawn from a separate
    //    seeded stream keyed by (seed, review week) — see
    //    paceBandVoteCoin above; never touches the village RNG.
    //  - 'second-check': the gathering defers — earmarking continues
    //    and at week 39 (after that week's earmark, before the spend
    //    choice) the fund releases in full + pauses to year-end iff
    //    it is still below 900 (the pace-equivalent of 600 at week
    //    26: 600 x 39/26) for the SAME target named at the vote;
    //    at/above 900, a bought/renamed target, or an empty fund
    //    keeps the earmark. One second check per vote, no re-vote.
    // Default vote scenario is 'never' (no discretionary release
    // unless a scenario is declared). Inert without landmarkFund +
    // landmarkFundReleaseValve (the valve toggle is the pace review
    // itself). Composition is rejected, not silently ignored: the
    // band fixes the response (full release), the review week (26)
    // and its own thresholds, so a non-'full-release' pace-review
    // mode or a non-default review week/threshold with the band on
    // throws. Never touches earning or Renown. Like the other
    // variants it is NOT in the RNG seed hash.
    landmarkFundPaceBand = false,
    landmarkFundPaceBandVote = 'never',
    // Proposal-only fund refinement (LEARNINGS.md iteration 15
    // verdict #3, default off): free-Timber reserve floor. Declared
    // mechanism:
    //  - When the gathering names the fund target (and rate) it may
    //    also set a reserve floor F from LANDMARK_FUND_RESERVE_FLOORS
    //    (150 / 300 / 450; 0 = no floor, the strict fund).
    //  - At settlement, an earmark bundle's 75 Timber (capped at the
    //    target's remaining cost, as before) is diverted into the
    //    fund ONLY if free Timber after the diversion would still
    //    be >= F. Otherwise that bundle's 75 stays free and the
    //    earmark is SKIPPED: the bundle counter advances, no
    //    earmark debt accrues, and the next earmark opportunity is
    //    the next every-Nth bundle, retested against the floor.
    //    The floor is protection, not a loan from the fund.
    //  - The floor constrains earmarking only. It is not a spending
    //    lock: the gathering may spend free Timber below F on
    //    ordinary builds, and the named landmark's free-Timber
    //    top-up may take free Timber below F (to zero). The release
    //    valve, if also on, is unchanged.
    //  - Inert without landmarkFund, and floor 0 reproduces the
    //    strict fund exactly. Never touches earning or Renown.
    // Like the other variants it is NOT in the RNG seed hash.
    // Sensitivity knob only: landmarkFundReserveMode 'defer' carries
    // a floor-blocked earmark forward as due, paid from subsequent
    // completed bundles (at most one per bundle) once the floor
    // allows, instead of forfeiting it.
    landmarkFundReserveFloor = 0,
    landmarkFundReserveMode = 'skip',
    // Proposal-only variant (LEARNINGS.md iteration 14 fix #2, default
    // off): repeatable medium-tier project lines — one named 300-Timber
    // project per branch (REPEATABLE_MEDIUM_PROJECTS above), repeatable
    // after completion but capped at repeatableMediumPerYear purchases
    // per line per year (default 1, so <= 3/year, <= 900/year). Like
    // the other variants it is NOT in the RNG seed hash below, so on/off
    // replay the same village weeks (paired seeds) until spend-policy
    // RNG draws diverge once affordable options differ. Only the
    // gathering's spend options change; earning is untouched. Inert
    // without catalogueDepth (deep mediums never exhaust). The cap and
    // cost parameters are sensitivity knobs only.
    repeatableMedium = false,
    repeatableMediumPerYear = REPEATABLE_MEDIUM_PER_YEAR,
    repeatableMediumCost = REPEATABLE_MEDIUM_COST,
    // Sensitivity only: gate each line until its branch's unique
    // mediums are all built (renewal as gap-filler after tier
    // exhaustion, never a substitute for a unique build).
    repeatableMediumGated = false,
    // Proposal-only variant (LEARNINGS.md iteration 14 fix #3 / rec. 8,
    // default off): décor + seasonal purchasable in the SAME gathering
    // as the main choice. Declared mechanism:
    //  - The main gathering choice is unchanged (largest affordable
    //    option, landmark always / major 85% / smaller 30%). Extras
    //    happen only alongside a SUCCESSFUL main purchase: if the main
    //    choice is declined (the gathering saves) or nothing is
    //    affordable, there are no extras — they are not a backdoor
    //    second main choice in saving weeks.
    //  - At most ONE extra décor (75, an unbuilt catalogue décor,
    //    least-built branch first, week rotation breaking ties as for
    //    the main choice) and at most ONE extra seasonal project
    //    (150, earliest available unbought project), considered in
    //    that order (décor first: it is the category the seasonal
    //    line cannibalised, and a seasonal project stays available
    //    next gathering while décor breadth is the scarcer good).
    //  - No doubling a category: if the main purchase was itself
    //    décor, there is no extra décor that gathering (likewise
    //    seasonal/seasonal). Extras are never medium/major/landmark
    //    or repeatable-medium lines.
    //  - Each eligible extra is bought with probability 30% (the
    //    smaller-tier main-choice probability), rolled independently
    //    and only when that extra is eligible and affordable.
    //  - Affordability is sequential and from FREE Timber only:
    //    extras are checked against free Timber (total - fund)
    //    remaining after the main purchase and after any earlier
    //    extra, so under the landmark fund they can never draw on
    //    earmarked Timber — but they can drain the free Timber that
    //    would have topped the fund up (that interaction is part of
    //    what is measured). A repeatable-medium main purchase can
    //    carry extras like any other main purchase.
    //  - Catalogue companion: inert without catalogueDepth (the deep
    //    catalogue's 50-Timber seasonal token already rides along
    //    with the balanced spend, and deep décor is not slot-bound).
    // Like the other variants it is NOT in the RNG seed hash below,
    // so on/off replay the same village weeks (paired seeds) until
    // spend-policy RNG draws diverge once balances differ. Only the
    // gathering's spend options change; earning is untouched.
    // Sensitivity knobs only (not ablations): sameGatheringExtras
    // 'decor'/'seasonal' allows only that one extra category;
    // sameGatheringReserve keeps that much free Timber unspent after
    // an extra (a reserve floor protecting the next tier / fund
    // top-up); sameGatheringAnnualCap caps extra purchases per year;
    // sameGatheringBuyP overrides the 30% extra buy probability
    // (1 = gathering always takes an eligible extra).
    sameGatheringDecorSeasonal = false,
    sameGatheringExtras = 'both',
    sameGatheringReserve = 0,
    sameGatheringAnnualCap = null,
    sameGatheringBuyP = SAME_GATHERING_EXTRA_BUY_P,
    // Proposal-only era-2 catalogue (iteration 23, default off;
    // ERA2_CATALOGUE above). Declared mechanism:
    //  - Era 2 (12 builds, 4/branch, one per tier) unlocks when the
    //    first era-1 landmark is built (era2Unlock sensitivities:
    //    'all-landmarks' = only after all three era-1 landmarks,
    //    'immediate' = from week 1). Before unlock the gathering's
    //    options are era 1 exactly; after unlock era-2 builds are
    //    ordinary options under the same largest-affordable policy
    //    and buy probabilities, paid from free Timber only under the
    //    fund except a named era-2 landmark target.
    //  - The fund's named-target pool is the unbuilt landmarks of
    //    the AVAILABLE catalogue: era-2 landmarks become nameable
    //    at unlock (least-built branch first, era-1 order before
    //    era-2 on ties), so earmarking continues past the third
    //    era-1 landmark instead of stopping with no target. The
    //    pace-review trigger / valve / rate-down are unchanged
    //    (week 26, below 600, same named-target guard) — whether
    //    their conclusions survive a second era is the question.
    //  - Mirror prices by default (75/300/900/2,400): the control
    //    isolates depth/unlock. era2Premium reprices era 2
    //    (150/450/1,350/3,600) as a sensitivity; the trigger stays
    //    600, i.e. a sixth of a premium landmark, not a quarter.
    //  - Catalogue companion: inert without catalogueDepth.
    //    Tier/catalogue exhaustion is measured over the enabled
    //    catalogue (era 1 + era 2 when on); era-1-only exhaustion
    //    is recoverable from the log (era-2 entries carry era: 2).
    // Like the other variants it is NOT in the RNG seed hash, so
    // on/off replay the same village weeks (paired seeds) until
    // spend-policy RNG draws diverge once options differ. Only the
    // gathering's spend options and fund target pool change;
    // earning and Renown are untouched.
    era2Catalogue = false,
    era2Unlock = 'first-landmark',
    era2Premium = false,
    // Sensitivity-only (iteration 24, default off): premium pricing
    // for era-2 LANDMARKS only (3,600; decor/medium/major stay at
    // mirror 75/300/900), isolating the pace-review target's price
    // from the rest of the premium era. era2Premium (full premium)
    // takes precedence if both are set. NOT in the RNG seed hash.
    era2PremiumLandmarkOnly = false,
    // Proposal-only era-3 catalogue (iteration 27, default off;
    // ERA3_CATALOGUE above). Declared mechanism:
    //  - Era 3 (12 builds, 4/branch, one per tier, mirror prices)
    //    unlocks when the first era-2 landmark is built, parallel
    //    to era 2 unlocking at the first era-1 landmark. Before
    //    unlock the gathering's options are eras 1-2 exactly; after
    //    unlock era-3 builds are ordinary options under the same
    //    largest-affordable policy and buy probabilities, paid from
    //    free Timber only under the fund except a named era-3
    //    landmark target.
    //  - The fund's named-target pool is the unbuilt landmarks of
    //    the AVAILABLE catalogue: era-3 landmarks become nameable
    //    at unlock (least-built branch first, era order on ties),
    //    so earmarking continues past the sixth landmark instead
    //    of stopping with no target. If the fund had no target when
    //    era 3 unlocks (all era-1/2 landmarks already built), the
    //    next target is named at unlock and the guard clock starts
    //    that week.
    //  - era3Unlock sensitivities (ERA3_UNLOCKS above):
    //    'all-era2-landmarks', 'era2-exhausted' (unlocks the week
    //    the last era-2 build is bought; era-3 buys start the
    //    following gathering, as with era 2), and
    //    'era2-exhausted-delayed-26' (available from the start of
    //    week exhaustion+26 — a half-year charter lag during which
    //    the only sink is the seasonal line), plus 'immediate'
    //    (week 1) as the early bound. Mirror prices throughout:
    //    only timing varies, never price.
    //  - Catalogue companion: inert without catalogueDepth AND
    //    era2Catalogue. Tier/catalogue exhaustion is measured over
    //    the enabled catalogue (eras 1+2+3 when on); era-3 entries
    //    carry era: 3 in the log.
    // Like the other variants it is NOT in the RNG seed hash, so
    // on/off replay the same village weeks (paired seeds) until
    // spend-policy RNG draws diverge once options differ. Only the
    // gathering's spend options and fund target pool change;
    // earning and Renown are untouched.
    era3Catalogue = false,
    era3Unlock = 'first-era2-landmark',
    // Proposal-only repeatable next-landmark sink (iteration 28,
    // default off; REPEATABLE_LANDMARK above). Declared mechanism:
    //  - One repeatable landmark-tier project at the mirror price
    //    (2,400), named per cycle ("Next Hearth Landmark", branch
    //    rotating), becomes nameable by the fund and buyable by the
    //    gathering once every available finite landmark is built —
    //    the week earmarking would otherwise stop for want of a
    //    target. Finite landmarks always keep naming priority, so
    //    pre-chartering it cannot cannibalise finite saving: while
    //    a finite target is named, the repeatable sink is not yet
    //    unlocked, and after unlock it is the only landmark-tier
    //    option. Each purchase pays from the fund first (as any
    //    named landmark), renames the next cycle, and restarts the
    //    pace-review guard clock; the 600/week-26 review arithmetic
    //    is unchanged (mirror price).
    //  - repeatableLandmarkUnlock 'catalogue-exhausted' is the late
    //    sensitivity: the sink waits until every available finite
    //    build is built, so the fund sits targetless between the
    //    last landmark and exhaustion. Enabled-but-locked era-3
    //    landmarks do not block either gate (available catalogue);
    //    if era 3 unlocks later, finite landmarks resume naming
    //    priority at the next renaming (the current repeatable
    //    name sticks until bought).
    //  - Catalogue companion: inert without catalogueDepth. It
    //    composes with era3Catalogue (finite era 3 first, repeatable
    //    sink after its landmarks) — measured in iteration 28.
    //    Finite builtCount / catalogue exhaustion are unchanged in
    //    meaning; repeatable purchases count separately.
    // Like the other variants it is NOT in the RNG seed hash, so
    // on/off replay the same village weeks (paired seeds) until
    // spend choices diverge. Only the gathering's spend options and
    // fund target pool change; earning and Renown are untouched.
    repeatableLandmark = false,
    repeatableLandmarkUnlock = 'all-landmarks',
    // Cycle-price sensitivity (iteration 29, default the 2,400
    // mirror price = iteration 28 exactly): only the repeatable
    // item's cost changes. Tier stays 'landmark' at every price, so
    // the gathering's largest-affordable policy and buyP = 1 are
    // unchanged in kind; the pace review stays the declared fixed
    // 600-at-week-26 trigger (its fraction of the cycle price
    // therefore varies — part of what the sweep measures). Excluded
    // from the seed hash, so prices are paired-seed comparable.
    repeatableLandmarkCost = REPEATABLE_LANDMARK.cost,
    // Capped/premium cycle variants (iteration 30, defaults off =
    // iteration 29 flat price exactly; helper above): escalation is
    // the per-cycle fractional price rise from the base price;
    // cheapCapPerYear bounds cheap (base-price) cycles per 52-week
    // year, further cycles that year costing the flat overflowCost
    // (null overflow = hard cap, sink unnameable/unbuyable until
    // the next year). All excluded from the seed hash, so variants
    // replay paired village weeks. Tier/gate/pace review unchanged.
    // Ceilinged escalation (iteration 35, default null = iteration
    // 30 unbounded escalation exactly): escalationCeiling caps the
    // escalating price (measured arm: from 900 at +25% up to the
    // 2,400 mirror, flat thereafter). It is an escalation modifier,
    // so it requires a positive escalation; excluded from the seed
    // hash like the other variants.
    repeatableLandmarkEscalation = 0,
    repeatableLandmarkEscalationCeiling = null,
    repeatableLandmarkCheapCapPerYear = null,
    repeatableLandmarkOverflowCost = null,
    // Horizon in weeks (default one year). Not in the seed hash, so a
    // 104-week run's first 52 weeks replay the 52-week run exactly;
    // used to measure catalogue exhaustion past year 1. Residents
    // stay at 7 after week 40 and seasonal projects repeat annually.
    weeks = WEEKS } = opts;
  const defences = { bundleCreditCap, distinctMediumCivic, plannedAllocation };
  const baseByType = reviewBase15
    ? { ...BASE_BY_TYPE, review: 15 } : BASE_BY_TYPE;
  const sizes = oneMediumBundle ? ['medium', 'small', 'small', 'small']
    : bundleSizes === 'small' ? ['small', 'small', 'small', 'small']
    : bundleSizes === 'medium' ? ['medium', 'medium', 'medium', 'medium'] : TARGET_BUNDLES;
  if (!(sameGatheringBuyP >= 0 && sameGatheringBuyP <= 1)) {
    throw new TypeError(`sameGatheringBuyP must be in [0,1], got ${sameGatheringBuyP}`);
  }
  if (!['both', 'decor', 'seasonal'].includes(sameGatheringExtras)) {
    throw new TypeError(`sameGatheringExtras must be 'both'|'decor'|'seasonal', got ${sameGatheringExtras}`);
  }
  if (!Number.isInteger(landmarkFundEvery) || landmarkFundEvery < 1) {
    throw new TypeError(`landmarkFundEvery must be a positive integer, got ${landmarkFundEvery}`);
  }
  if (!Number.isInteger(landmarkFundReleaseWeek)
    || landmarkFundReleaseWeek < 1 || landmarkFundReleaseWeek > WEEKS) {
    throw new TypeError(`landmarkFundReleaseWeek must be an integer in 1..${WEEKS}, got ${landmarkFundReleaseWeek}`);
  }
  if (!(landmarkFundReleaseBelow > 0)) {
    throw new TypeError(`landmarkFundReleaseBelow must be > 0, got ${landmarkFundReleaseBelow}`);
  }
  if (!(Number.isFinite(landmarkFundReserveFloor) && landmarkFundReserveFloor >= 0)) {
    throw new TypeError(`landmarkFundReserveFloor must be a finite number >= 0, got ${landmarkFundReserveFloor}`);
  }
  if (!LANDMARK_FUND_PACE_REVIEW_MODES.includes(landmarkFundPaceReviewMode)) {
    throw new TypeError(`landmarkFundPaceReviewMode must be one of ${LANDMARK_FUND_PACE_REVIEW_MODES.join('|')}, got ${landmarkFundPaceReviewMode}`);
  }
  if (!LANDMARK_FUND_PACE_BAND_VOTES.includes(landmarkFundPaceBandVote)) {
    throw new TypeError(`landmarkFundPaceBandVote must be one of ${LANDMARK_FUND_PACE_BAND_VOTES.join('|')}, got ${landmarkFundPaceBandVote}`);
  }
  if (!LANDMARK_FUND_RELEASE_BELOW_MODES.includes(landmarkFundReleaseBelowMode)) {
    throw new TypeError(`landmarkFundReleaseBelowMode must be one of ${LANDMARK_FUND_RELEASE_BELOW_MODES.join('|')}, got ${landmarkFundReleaseBelowMode}`);
  }
  if (!LANDMARK_FUND_TARGET_PREFERENCES.includes(landmarkFundTargetPreference)) {
    throw new TypeError(`landmarkFundTargetPreference must be one of ${LANDMARK_FUND_TARGET_PREFERENCES.join('|')}, got ${landmarkFundTargetPreference}`);
  }
  if (landmarkFundPaceBand
    && (landmarkFundPaceReviewMode !== 'full-release'
      || landmarkFundReleaseWeek !== LANDMARK_FUND_RELEASE_WEEK
      || landmarkFundReleaseBelow !== LANDMARK_FUND_RELEASE_BELOW
      || landmarkFundReleaseBelowMode !== 'fixed'
      || landmarkFundPerTargetReviewWeek)) {
    throw new TypeError('landmarkFundPaceBand fixes full-release at week 26 '
      + 'with its own 450/900 thresholds; composition with a pace-review '
      + 'mode or a non-default review week/threshold is untested');
  }
  if (landmarkFundRenameToPremiumWeek !== null
    && (!Number.isInteger(landmarkFundRenameToPremiumWeek)
      || landmarkFundRenameToPremiumWeek < 1
      || landmarkFundRenameToPremiumWeek > weeks)) {
    throw new TypeError('landmarkFundRenameToPremiumWeek must be null or '
      + `an integer in 1..${weeks}, got ${landmarkFundRenameToPremiumWeek}`);
  }
  if (typeof landmarkFundRenameResetsGuard !== 'boolean') {
    throw new TypeError('landmarkFundRenameResetsGuard must be a boolean, '
      + `got ${landmarkFundRenameResetsGuard}`);
  }
  if (landmarkFundPaceBand && landmarkFundRenameToPremiumWeek !== null) {
    throw new TypeError('landmarkFundPaceBand composition with a '
      + 'mid-cycle rename to a premium target is untested');
  }
  if (!['skip', 'defer'].includes(landmarkFundReserveMode)) {
    throw new TypeError(`landmarkFundReserveMode must be 'skip'|'defer', got ${landmarkFundReserveMode}`);
  }
  if (!ERA2_UNLOCKS.includes(era2Unlock)) {
    throw new TypeError(`era2Unlock must be one of ${ERA2_UNLOCKS.join('|')}, got ${era2Unlock}`);
  }
  if (!ERA3_UNLOCKS.includes(era3Unlock)) {
    throw new TypeError(`era3Unlock must be one of ${ERA3_UNLOCKS.join('|')}, got ${era3Unlock}`);
  }
  if (!REPEATABLE_LANDMARK_UNLOCKS.includes(repeatableLandmarkUnlock)) {
    throw new TypeError(`repeatableLandmarkUnlock must be one of ${REPEATABLE_LANDMARK_UNLOCKS.join('|')}, got ${repeatableLandmarkUnlock}`);
  }
  if (!(Number.isFinite(repeatableLandmarkCost)
    && repeatableLandmarkCost > 0)) {
    throw new TypeError(`repeatableLandmarkCost must be a finite number > 0, got ${repeatableLandmarkCost}`);
  }
  if (!(Number.isFinite(repeatableLandmarkEscalation)
    && repeatableLandmarkEscalation >= 0)) {
    throw new TypeError(`repeatableLandmarkEscalation must be a finite number >= 0, got ${repeatableLandmarkEscalation}`);
  }
  if (!(repeatableLandmarkEscalationCeiling === null
    || (Number.isFinite(repeatableLandmarkEscalationCeiling)
      && repeatableLandmarkEscalationCeiling > 0))) {
    throw new TypeError(`repeatableLandmarkEscalationCeiling must be null or a finite number > 0, got ${repeatableLandmarkEscalationCeiling}`);
  }
  if (repeatableLandmarkEscalationCeiling !== null
    && !(repeatableLandmarkEscalation > 0)) {
    throw new TypeError('repeatableLandmarkEscalationCeiling needs '
      + 'repeatableLandmarkEscalation > 0 (it caps the escalating price)');
  }
  if (!(repeatableLandmarkCheapCapPerYear === null
    || (Number.isInteger(repeatableLandmarkCheapCapPerYear)
      && repeatableLandmarkCheapCapPerYear >= 1))) {
    throw new TypeError(`repeatableLandmarkCheapCapPerYear must be null or a positive integer, got ${repeatableLandmarkCheapCapPerYear}`);
  }
  if (!(repeatableLandmarkOverflowCost === null
    || (Number.isFinite(repeatableLandmarkOverflowCost)
      && repeatableLandmarkOverflowCost > 0))) {
    throw new TypeError(`repeatableLandmarkOverflowCost must be null or a finite number > 0, got ${repeatableLandmarkOverflowCost}`);
  }
  if (repeatableLandmarkOverflowCost !== null
    && repeatableLandmarkCheapCapPerYear === null) {
    throw new TypeError('repeatableLandmarkOverflowCost needs '
      + 'repeatableLandmarkCheapCapPerYear (overflow past the cheap cap)');
  }
  const rng = mulberry32(hashSeed(`${mode}|${seed}|${grouping}|${graceWeeks}|${spendPolicy}|${smartFarming}|${noDiminishing}|${noCivicGate}|${awardScale}|${milestoneAwards}|${civicBoost}|${bundleSizes}|${contribBoost}`));

  // Resident propensities: founders heterogeneous (one intermittent,
  // Aegis-like); random mode redraws them per seed.
  let propensities = [0.95, 0.90, 0.55, 0.85, 0.85, 0.80, 0.90];
  if (mode === 'random') {
    propensities = propensities.map((_, i) => (i === 2 ? 0.30 + rng() * 0.30 : 0.55 + rng() * 0.43));
  }
  const residents = [];
  const addResident = (idx, week) => {
    const levels = residents.map((r) => E.levelForRenown(r.lifetime).level);
    const startRenown = residents.length ? E.newcomerStartRenown(levels) : 0;
    const r = {
      id: `r${idx}`, idx, joinedWeek: week, lifetime: startRenown,
      startRenown, startLevel: E.levelForRenown(startRenown).level,
      propensity: propensities[idx], lastActionAt: null,
      graceUntilWeek: week + graceWeeks - 1,
      weeklyRenown: [], capHitWeeks: 0, activeWeeks: 0,
      attempts: 0, zeroAttempts: 0, sourceTotals: { personalQuest: 0, theme: 0, review: 0, presentation: 0 },
      levelWeek: {}, // level -> first week reached
    };
    if (residents.length) {
      const sorted = [...residents.map((x) => x.lifetime)].sort((a, b) => a - b);
      r.joinMedianRenown = sorted[Math.floor((sorted.length - 1) / 2)];
      r.joinMedianLevel = [...levels].sort((a, b) => a - b)[Math.floor((levels.length - 1) / 2)];
      r.leapfrogged = residents.filter((x) => x.lifetime < startRenown).length;
    }
    residents.push(r);
    return r;
  };
  for (let i = 0; i < 4; i++) {
    const r = addResident(i, 1);
    r.lifetime = 0; r.startRenown = 0; r.startLevel = 1; r.graceUntilWeek = 0;
    // Founders are pre-existing villagers: seed a verified action just
    // before week 1 so the literal 14-day rule does not make the week-1
    // active set empty (charter is silent on bootstrap; see LEARNINGS).
    r.lastActionAt = -3 * 24 * 60 * 60 * 1000;
  }

  let timber = 0, timberEarnedTotal = 0, timberSpentTotal = 0;
  const purchases = { decor: 0, medium: 0, major: 0, landmark: 0, seasonal: 0 };
  let monument = 0, monumentHoldWeeks = 0;
  const weekly = []; // per-week village record
  const bundleFailures = {};
  let bundlesAttempted = 0, bundlesComplete = 0, contributionsTotal = 0;
  let cumEarnedAt = {}; // first week cumulative earned reaches each cost
  // Catalogue-variant state (inert when catalogueDepth is off).
  const builtIds = new Set();
  const seasonalBought = new Set(); // `${projectId}:${yearIndex}`
  const repeatableMediumBought = {}; // `${projectId}:${yearIndex}` -> count (cap per line per year)
  const sameGatheringExtrasByYear = {}; // yearIndex -> extra purchases (annual-cap sensitivity)
  const catalogueLog = []; // {week, id, branch, tier, cost} per purchase
  const tierExhaustedWeek = { decor: null, medium: null, major: null, landmark: null };
  let catalogueExhaustedWeek = null;
  // Era-2 state (iteration 23; inert when era2Catalogue is off or the
  // catalogue itself is off: enabledCatalogue() is CATALOGUE itself,
  // so every spend/target path below reduces to pre-variant behaviour).
  const era2Enabled = !!(era2Catalogue && catalogueDepth);
  let era2UnlockedWeek = era2Enabled && era2Unlock === 'immediate' ? 0 : null;
  const era2Item = (b) => (era2Premium
    ? { ...b, cost: ERA2_PREMIUM_COSTS[b.tier] }
    : era2PremiumLandmarkOnly && b.tier === 'landmark'
      ? { ...b, cost: ERA2_PREMIUM_COSTS.landmark } : b);
  // Era-3 state (iteration 27; inert when era3Catalogue is off or
  // either companion catalogue is off: enabledCatalogue() /
  // availableCatalogue() then reduce to the era-2 expressions).
  const era3Enabled = !!(era3Catalogue && catalogueDepth && era2Catalogue);
  let era3UnlockedWeek = era3Enabled && era3Unlock === 'immediate' ? 0 : null;
  let era3ScheduledWeek = null; // delayed unlock: available from this week
  // Repeatable next-landmark state (iteration 28; inert when
  // repeatableLandmark is off or the catalogue itself is off: the
  // sink never unlocks, is never a candidate or fund target, and
  // every path below reduces to pre-variant behaviour).
  const repeatableLandmarkEnabled = !!(repeatableLandmark && catalogueDepth);
  let repeatableLandmarkUnlockedWeek = null;
  let repeatableLandmarksBought = 0;
  // Iteration 30 variant state: cycles bought per 52-week year (the
  // cheap cap's calendar) and the current week (set each loop turn;
  // the next cycle's price depends on which year it is named in).
  const repeatableLandmarkBoughtByYear = {};
  let repeatableLandmarkCurrentWeek = 1;
  const repeatableLandmarkBoughtThisYear = () =>
    repeatableLandmarkBoughtByYear[
      Math.floor((repeatableLandmarkCurrentWeek - 1) / WEEKS)] || 0;
  // Next cycle's price, or null under a hard cap already spent this
  // year (sink unnameable/unbuyable until the year turns).
  const repeatableLandmarkNextCost = () => repeatableLandmarkCycleCost({
    baseCost: repeatableLandmarkCost, cycle: repeatableLandmarksBought,
    escalation: repeatableLandmarkEscalation,
    escalationCeiling: repeatableLandmarkEscalationCeiling,
    cheapCapPerYear: repeatableLandmarkCheapCapPerYear,
    boughtThisYear: repeatableLandmarkBoughtThisYear(),
    overflowCost: repeatableLandmarkOverflowCost,
  });
  const repeatableLandmarkAvailable = () => repeatableLandmarkEnabled
    && repeatableLandmarkUnlockedWeek !== null
    && repeatableLandmarkNextCost() !== null;
  const repeatableLandmarkItem = () => {
    const branch = REPEATABLE_LANDMARK_BRANCHES[
      repeatableLandmarksBought % REPEATABLE_LANDMARK_BRANCHES.length];
    return { ...REPEATABLE_LANDMARK, cost: repeatableLandmarkNextCost(),
      branch, name: `Next ${branch} Landmark` };
  };
  // Enabled = era 1 + era 2 (+ era 3) (exhaustion/accounting scope
  // when on); available = what the gathering may buy / the fund may
  // name now (each era joins only once unlocked).
  const enabledCatalogue = () => [
    ...CATALOGUE,
    ...(era2Enabled ? ERA2_CATALOGUE.map(era2Item) : []),
    ...(era3Enabled ? ERA3_CATALOGUE : []),
  ];
  const availableCatalogue = () => [
    ...CATALOGUE,
    ...(era2Enabled && era2UnlockedWeek !== null
      ? ERA2_CATALOGUE.map(era2Item) : []),
    ...(era3Enabled && era3UnlockedWeek !== null ? ERA3_CATALOGUE : []),
  ];
  // Landmark-fund state (inert when landmarkFund is off: fundBalance
  // stays 0, so free Timber === total Timber and every spend check
  // below reduces to the pre-variant behaviour).
  let fundBalance = 0, fundBundleCounter = 0, fundTotalEarmarked = 0;
  let fundEarmarkEvents = 0, fundMaxBalance = 0, fundLandmarkPurchases = 0;
  let fundFirstLandmarkWeek = null;
  // Release-valve state (inert when landmarkFundReleaseValve is off:
  // no release ever fires and earmarking never pauses).
  let fundReleaseEvents = 0, fundTotalReleased = 0;
  const fundReleaseWeeks = [];
  // Pace-review state (iteration 20; inert at 'full-release' beyond
  // the counters): current earmark rate (the starting rate until a
  // rate re-vote steps it), review firings, and rate re-votes.
  let fundCurrentEvery = landmarkFundEvery;
  let fundPaceReviewEvents = 0, fundRateRevoteEvents = 0;
  const fundRateRevoteWeeks = [];
  // Pace-review log (iteration 24; recording only, never feeds back
  // into behaviour): one entry per review week whenever the fund is
  // on — valve or not — naming the target, its cost/era/age, the fund
  // before any response, the effective threshold, and whether the
  // review was eligible (target named >= reviewWeek-1 weeks, fund
  // > 0) and triggered. This is what makes a premium-target review
  // countable, including the guard-blocked and strict-fund cases.
  const fundPaceReviewLog = [];
  // Discretionary-band state (iteration 22; inert zeroes when the
  // band is off): auto-releases, votes held and their outcomes,
  // second checks reached, and a pending second check
  // ({week, targetId, targetSinceWeek} or null).
  let fundBandAutoEvents = 0, fundBandVoteEvents = 0;
  let fundBandVoteReleaseEvents = 0, fundBandVoteKeepEvents = 0;
  let fundBandSecondCheckEvents = 0, fundBandSecondCheckReleaseEvents = 0;
  let fundBandPendingSecondCheck = null;
  // Reserve-floor state (inert when landmarkFundReserveFloor is 0:
  // no earmark is ever blocked, skipped, or deferred).
  let fundSkippedEarmarks = 0, fundSkippedTimber = 0;
  let fundDeferredAttempts = 0, fundEarmarkDue = 0;
  let fundPausedUntilWeek = 0; // earmarking paused while week <= this
  let fundTargetSinceWeek = 1; // when the current target was named
  // Mid-cycle rename state (iteration 26; empty log when off): at
  // most one entry, at the declared rename week, recording whether
  // the rename applied and the fund balance carried over.
  const fundRenameLog = [];
  const chooseFundTarget = (
    preference = landmarkFundTargetPreference) => {
    if (!landmarkFund) return null;
    if (!catalogueDepth) {
      return { id: 'next-landmark', name: 'Next Landmark', tier: 'landmark', cost: COSTS.landmark };
    }
    const branchBuilt = { Hearth: 0, Making: 0, Memory: 0 };
    for (const b of enabledCatalogue()) if (builtIds.has(b.id)) branchBuilt[b.branch]++;
    // Era-2 landmarks join the target pool only once unlocked
    // (availableCatalogue); era-1 order precedes era-2 on ties.
    let unbuilt = availableCatalogue()
      .filter((b) => b.tier === 'landmark' && !builtIds.has(b.id));
    if (!unbuilt.length) {
      // Repeatable sink (iteration 28): finite landmarks exhausted
      // (in the available catalogue) and the sink unlocked — name
      // the next repeatable cycle instead of going targetless.
      return repeatableLandmarkAvailable()
        ? repeatableLandmarkItem() : null;
    }
    // Target-preference sensitivity (iteration 24; 'least-built'
    // keeps the pool whole, exactly as declared).
    if (preference !== 'least-built') {
      const wantEra = preference === 'era2-first' ? 2 : 1;
      const preferred = unbuilt.filter((b) => (b.era || 1) === wantEra);
      if (preferred.length) unbuilt = preferred;
    }
    // Least-built branch first; catalogue order breaks ties (so the
    // first target is Hearth's Beacon Garden — a modelling choice,
    // not a claim about which landmark a real gathering would name).
    const order = enabledCatalogue();
    return unbuilt.sort((a, b) => branchBuilt[a.branch] - branchBuilt[b.branch]
      || order.findIndex((x) => x.id === a.id)
        - order.findIndex((x) => x.id === b.id))[0];
  };
  let fundTarget = chooseFundTarget();
  const freeTimber = () => timber - fundBalance;

  for (let week = 1; week <= weeks; week++) {
    repeatableLandmarkCurrentWeek = week;
    // Iteration 30 price refresh: a named repeatable cycle's price
    // can change at a year boundary (overflow premium back to the
    // cheap base price) while it stays named, and a hard-capped
    // sink becomes nameable again when the year turns. Refresh /
    // rename before earmarking; the guard clock (fundTargetSinceWeek)
    // is untouched — same saving cycle, repriced. At the flat
    // default price the refreshed item is field-identical.
    if (landmarkFund && repeatableLandmarkEnabled
      && repeatableLandmarkUnlockedWeek !== null) {
      if (fundTarget && fundTarget.repeatableLandmark) {
        fundTarget = repeatableLandmarkAvailable()
          ? repeatableLandmarkItem() : null;
      } else if (!fundTarget) {
        fundTarget = chooseFundTarget();
        if (fundTarget) fundTargetSinceWeek = week;
      }
    }
    // Delayed era-3 unlock (iteration 27): the half-year charter
    // lag elapses at the start of the scheduled week, before
    // earmarking, so a fund left targetless by era-2 exhaustion
    // names an era-3 landmark and earmarking resumes that week.
    if (era3Enabled && era3UnlockedWeek === null
      && era3ScheduledWeek !== null && week >= era3ScheduledWeek) {
      era3UnlockedWeek = era3ScheduledWeek;
      if (landmarkFund && !fundTarget) {
        fundTarget = chooseFundTarget();
        fundTargetSinceWeek = week;
      }
    }
    // Mid-cycle rename to a premium target (iteration 26, default
    // off): at the start of the declared week, before earmarking,
    // the pace review and the spend choice. Fund balance, counter,
    // rate and pause carry over; only the target (and, under the
    // literal guard reading, the named-since week) changes.
    if (landmarkFund && week === landmarkFundRenameToPremiumWeek) {
      const candidate = catalogueDepth
        ? chooseFundTarget('era2-first') : null;
      const applied = !!(fundTarget && candidate
        && (candidate.era || 1) === 2
        && candidate.cost > fundTarget.cost
        && candidate.id !== fundTarget.id);
      fundRenameLog.push({
        week,
        applied,
        fromId: fundTarget ? fundTarget.id : null,
        fromCost: fundTarget ? fundTarget.cost : null,
        toId: applied ? candidate.id : null,
        toCost: applied ? candidate.cost : null,
        fundBalance,
        resetsGuard: landmarkFundRenameResetsGuard,
        targetSinceWeekBefore: fundTargetSinceWeek,
      });
      if (applied) {
        fundTarget = candidate;
        if (landmarkFundRenameResetsGuard) fundTargetSinceWeek = week;
      }
    }
    // Rate re-vote expiry (iteration 20): a stepped rate lasts only
    // to year-end; the new year re-votes the starting rate and the
    // bundle counter's phase resets with it. Unreachable unless a
    // re-vote actually changed the rate.
    if (week > 1 && (week - 1) % WEEKS === 0
      && fundCurrentEvery !== landmarkFundEvery) {
      fundCurrentEvery = landmarkFundEvery;
      fundBundleCounter = 0;
    }
    if (JOIN_WEEKS.includes(week)) addResident(residents.length, week);
    const plan = weekPlan(mode, week, rng);
    const launchAt = (week - 1) * WEEK_MS;
    const activeIds = E.freezeActiveResidents(
      residents.map((r) => ({
        id: r.id, lastVerifiedActionAt: r.lastActionAt,
        newcomerGrace: week <= r.graceUntilWeek,
      })), launchAt);
    const quorum = E.quorumFor(activeIds.length);

    const pool = [];
    for (const r of residents) {
      let weekState = {};
      let gained = 0;
      const award = (source, amount) => {
        const res = E.awardRenown(weekState, source, amount);
        weekState = res.week; gained += res.awarded;
        r.sourceTotals[source] += res.awarded;
        return res.awarded;
      };
      const isFarmer = mode === 'farming' && r.idx < 2; // two farmers, rest normal-ish
      const activeP = Math.min(1, r.propensity * (plan.activity / 0.72) * (isFarmer ? 1.4 : 1));
      const isActive = rng() < activeP;
      if (isActive) {
        r.activeWeeks++;
        // Personal quest milestone (binary, pre-registered) + presentation.
        if (rng() < (isFarmer ? 0.95 : plan.questP)) award('personalQuest', 25);
        if (rng() < (isFarmer ? 0.95 : plan.presentP)) award('presentation', milestoneAwards ? 15 : 10 * awardScale);
        // Contributions.
        let n;
        if (isFarmer) n = smartFarming ? 8 : 10; // volume / rotation farming
        else if (contribBoost) n = 2 + (rng() < 0.70 ? 1 : 0) + (rng() < 0.70 ? 1 : 0); // mean 3.4
        else n = 1 + (rng() < 0.60 ? 1 : 0) + (rng() < 0.30 ? 1 : 0); // mean 1.9
        const typeCounts = {};
        for (let k = 0; k < n; k++) {
          let type;
          if (isFarmer && !smartFarming) type = 'build'; // naive repeat farming
          else if (isFarmer && smartFarming) type = E.CONTRIBUTION_TYPES[k % 4]; // rotate to dodge diminishing
          else type = pickType(rng);
          const tag = (isFarmer && smartFarming)
            ? (k % 4 === 2 ? 'civic' : 'craft') // minimal compliant civic
            : (rng() < Math.min(0.95, civicProb(type, isFarmer ? 'farming' : mode) + civicBoost) ? 'civic' : 'craft');
          // Verified transition: honest verification mostly passes; trivial
          // farmer diffs are floored out 40% of the time (charter trivial-diff floor).
          const verified = rng() < (isFarmer && !smartFarming ? 0.60 : 0.95);
          r.attempts++;
          if (!verified) { r.zeroAttempts++; continue; }
          const prior = typeCounts[type] || 0;
          typeCounts[type] = prior + 1;
          let base = noDiminishing ? baseByType[type] : E.applyDiminishing(baseByType[type], prior);
          base *= awardScale;
          if (milestoneAwards && prior === 0) {
            // Cap-reaching interpretation: first theme contribution pays the
            // full 40, first review the full 20 (charter sets caps, not amounts).
            base = SOURCE_BY_TYPE[type] === 'theme' ? 40 : 20;
          }
          const got = award(SOURCE_BY_TYPE[type], Math.round(base));
          if (got === 0) r.zeroAttempts++;
          pool.push({ residentId: r.id, type, tag, verified: true });
          contributionsTotal++;
        }
        r.lastActionAt = launchAt + Math.floor(rng() * 5) * 24 * 60 * 60 * 1000; // Mon-Fri
      }
      r.lifetime += gained;
      r.weeklyRenown.push(gained);
      if (gained >= 100) r.capHitWeeks++;
      const lvl = E.levelForRenown(r.lifetime).level;
      for (let L = 2; L <= lvl; L++) if (!r.levelWeek[L]) r.levelWeek[L] = week;
    }

    // Bundles -> Timber (real engine gates + faucet).
    const formed = grouping === 'naive' ? formNaive(pool)
      : formCurated(pool, activeIds, sizes, defences);
    let bundles = formed.bundles;
    if (noCivicGate) { // ablation: relabel everything civic so gate cannot bind
      bundles = bundles.map((b) => ({
        ...b, contributions: b.contributions.map((c) => ({ ...c, tag: 'civic' })),
      }));
    }
    const timberRes = E.awardTimberWeek(bundles,
      { activeResidentIds: activeIds, ...defences });
    bundlesAttempted += bundles.length;
    for (const res of timberRes.results) {
      if (res.complete) bundlesComplete++;
      else for (const f of res.failures) bundleFailures[f] = (bundleFailures[f] || 0) + 1;
    }
    timber += timberRes.total;
    timberEarnedTotal += timberRes.total;
    for (const [name, cost] of Object.entries(COSTS)) {
      if (!cumEarnedAt[name] && timberEarnedTotal >= cost) cumEarnedAt[name] = week;
    }

    // Landmark-fund earmark (proposal variant, default off): every
    // landmarkFundEvery-th completed bundle's 75 Timber is sequestered
    // into the named fund at settlement, before the gathering's spend
    // choice, capped at the target's remaining cost. The counter runs
    // across target changes; with no target (catalogue landmarks all
    // built) earmarking stops. Invariant: 0 <= fundBalance <= timber,
    // because each earmark is paid out of that bundle's own 75.
    // Reserve floor (default 0 = off): a due earmark is diverted only
    // if free Timber after the diversion stays >= the floor;
    // otherwise it is skipped (declared mechanism, counter advances,
    // no debt) or, under the 'defer' sensitivity, carried due and
    // retried on subsequent completed bundles, one per bundle.
    let fundSkippedThisWeek = 0;
    if (landmarkFund && fundTarget && week > fundPausedUntilWeek) {
      const completed = timberRes.results.filter((r) => r.complete).length;
      for (let i = 0; i < completed; i++) {
        fundBundleCounter++;
        if (fundBundleCounter % fundCurrentEvery === 0) fundEarmarkDue++;
        if (fundEarmarkDue > 0) {
          const amt = Math.min(75, fundTarget.cost - fundBalance, freeTimber());
          if (amt > 0 && freeTimber() - amt >= landmarkFundReserveFloor) {
            fundBalance += amt; fundTotalEarmarked += amt; fundEarmarkEvents++;
            fundMaxBalance = Math.max(fundMaxBalance, fundBalance);
            fundEarmarkDue--;
          } else if (amt > 0) {
            // Blocked by the reserve floor (unreachable at floor 0,
            // where freeTimber() - amt >= 0 always holds).
            if (landmarkFundReserveMode === 'defer') {
              fundDeferredAttempts++;
            } else {
              fundSkippedEarmarks++; fundSkippedTimber += amt;
              fundSkippedThisWeek++;
              fundEarmarkDue--;
            }
          } else {
            // Nothing to earmark (fund at target cost, or no free
            // Timber): the due earmark lapses rather than bunching
            // up against the next target.
            fundEarmarkDue--;
          }
        }
      }
    }

    // Landmark-fund release valve (proposal refinement, default off;
    // mechanism declared at the option above): at the half-year
    // review gathering, after earmarking and before the spend
    // choice, a fund still below the threshold for a target named
    // at least half a year ago is released in full to free Timber
    // and earmarking pauses to year-end. Total Timber is unchanged;
    // only the earmark lifts, so the freed Timber can be spent by
    // this same gathering.
    let fundReleasedThisWeek = 0;
    let fundRateRevotedThisWeek = false;
    let fundBandActionThisWeek = null;
    // Full release + pause, shared by the declared valve, the band's
    // auto zone, a band vote to release, and a second-check release.
    const releaseFullFund = () => {
      fundReleasedThisWeek = fundBalance;
      fundTotalReleased += fundReleasedThisWeek;
      fundReleaseEvents++;
      fundReleaseWeeks.push(week);
      fundBalance = 0;
      if (landmarkFundReleasePause) {
        fundPausedUntilWeek = Math.ceil(week / WEEKS) * WEEKS;
      }
    };
    // Effective review schedule (iterations 24/25): fixed 600 at
    // week 26 as declared; a quarter of the current target's cost
    // under 'target-quarter' (900 for a premium era-2 target; 600 —
    // identical — at 2,400); or, per-target (iteration 25), the
    // review week scales with the price too (39wk/900 at 3,600), so
    // the pace cutoff is unchanged. Default off: reviewWeek is the
    // declared week and every comparison below is pre-variant.
    const fundReviewSchedule = paceReviewSchedule({
      perTargetReviewWeek: landmarkFundPerTargetReviewWeek,
      reviewWeek: landmarkFundReleaseWeek,
      below: landmarkFundReleaseBelow,
      belowMode: landmarkFundReleaseBelowMode,
      targetCost: fundTarget ? fundTarget.cost : null,
    });
    const fundReviewThreshold = fundReviewSchedule.threshold;
    const fundReviewEligible = !!(fundTarget && fundBalance > 0
      && week - fundTargetSinceWeek >= fundReviewSchedule.reviewWeek - 1);
    const fundReviewTriggered = !!(landmarkFundReleaseValve
      && ((week - 1) % WEEKS) + 1 === fundReviewSchedule.reviewWeek
      && fundReviewEligible
      && (landmarkFundPaceBand
        ? paceBandZone(fundBalance) !== 'none'
        : fundBalance < fundReviewThreshold));
    if (landmarkFund
      && ((week - 1) % WEEKS) + 1 === fundReviewSchedule.reviewWeek) {
      fundPaceReviewLog.push({
        week,
        targetId: fundTarget ? fundTarget.id : null,
        targetEra: fundTarget ? (fundTarget.era || (fundTarget.repeatableLandmark ? 'repeatable' : 1)) : null,
        targetCost: fundTarget ? fundTarget.cost : null,
        targetAgeWeeks: fundTarget ? week - fundTargetSinceWeek : null,
        fundBefore: fundBalance,
        threshold: fundReviewThreshold,
        proportionalBelow: fundTarget ? fundTarget.cost / 4 : null,
        eligible: fundReviewEligible,
        triggered: fundReviewTriggered,
        valveEnabled: landmarkFundReleaseValve,
        mode: landmarkFundPaceBand ? 'pace-band'
          : landmarkFundPaceReviewMode,
      });
    }
    if (landmarkFund && fundReviewTriggered) {
      fundPaceReviewEvents++;
      if (landmarkFundPaceBand) {
        // Discretionary band (iteration 22): auto below 450, vote
        // 450-900 under the declared outcome scenario, untouched
        // above 900 (excluded by the zone check above).
        if (paceBandZone(fundBalance) === 'auto') {
          fundBandAutoEvents++;
          fundBandActionThisWeek = 'auto-release';
          releaseFullFund();
        } else {
          fundBandVoteEvents++;
          if (landmarkFundPaceBandVote === 'second-check') {
            fundBandActionThisWeek = 'second-check-pending';
            fundBandPendingSecondCheck = {
              week: week + (LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK
                - LANDMARK_FUND_RELEASE_WEEK),
              targetId: fundTarget.id,
              targetSinceWeek: fundTargetSinceWeek,
            };
          } else if (landmarkFundPaceBandVote === 'always'
            || (landmarkFundPaceBandVote === 'coin-flip'
              && paceBandVoteCoin(seed, week) < 0.5)) {
            fundBandVoteReleaseEvents++;
            fundBandActionThisWeek = 'vote-release';
            releaseFullFund();
          } else {
            fundBandVoteKeepEvents++;
            fundBandActionThisWeek = 'vote-keep';
          }
        }
      } else {
        const mode20 = landmarkFundPaceReviewMode;
        if (mode20 === 'full-release') {
          releaseFullFund();
        } else if (mode20 === 'partial-half'
          || mode20 === 'partial-half-rate-down') {
          fundReleasedThisWeek = partialHalfRelease(fundBalance);
          fundTotalReleased += fundReleasedThisWeek;
          fundReleaseEvents++;
          fundReleaseWeeks.push(week);
          fundBalance -= fundReleasedThisWeek;
          // Pause: partial release pauses to year-end as declared
          // (unless the no-pause sensitivity); the composed
          // partial+rate-down never pauses.
          if (mode20 === 'partial-half' && landmarkFundReleasePause) {
            fundPausedUntilWeek = Math.ceil(week / WEEKS) * WEEKS;
          }
        }
        if (mode20 === 'rate-down' || mode20 === 'rate-up'
          || mode20 === 'partial-half-rate-down') {
          fundCurrentEvery = revotedRate(fundCurrentEvery,
            mode20 === 'rate-up' ? 'up' : 'down');
          fundBundleCounter = 0; // phase resets: next earmark a full interval away
          fundRateRevoteEvents++;
          fundRateRevoteWeeks.push(week);
          fundRateRevotedThisWeek = true;
        }
      }
    }
    // Band second check (iteration 22, 'second-check' votes only):
    // at week 39, after earmarking and before the spend choice,
    // release in full + pause iff the fund for the same target named
    // at the vote is still below 900; otherwise keep the earmark.
    if (fundBandPendingSecondCheck
      && week === fundBandPendingSecondCheck.week) {
      fundBandSecondCheckEvents++;
      if (landmarkFund && fundTarget
        && fundTarget.id === fundBandPendingSecondCheck.targetId
        && fundTargetSinceWeek
          === fundBandPendingSecondCheck.targetSinceWeek
        && fundBalance > 0
        && fundBalance < LANDMARK_FUND_PACE_BAND_SECOND_CHECK_BELOW) {
        fundBandSecondCheckReleaseEvents++;
        fundBandActionThisWeek = 'second-check-release';
        releaseFullFund();
      } else {
        fundBandActionThisWeek = 'second-check-keep';
      }
      fundBandPendingSecondCheck = null;
    }

    // Gathering spend (one choice/week; seasonal redress every 7 weeks,
    // or as a project line under the catalogue variant). With the fund
    // on, non-landmark buys are limited to free Timber (checked at each
    // call site); a landmark buy is paid from the fund first.
    let spent = 0;
    const payFromFund = (cost) => {
      const fromFund = Math.min(fundBalance, cost);
      fundBalance -= fromFund;
      if (landmarkFund) {
        fundLandmarkPurchases++;
        if (!fundFirstLandmarkWeek) fundFirstLandmarkWeek = week;
        // A new saving cycle starts: the next target (named in
        // applyPurchase under the catalogue, generic otherwise) has
        // been named from this week for release-review purposes.
        fundTargetSinceWeek = week;
      }
      return fromFund;
    };
    const buy = (name) => {
      if (name === 'landmark') payFromFund(COSTS[name]);
      timber -= COSTS[name]; spent += COSTS[name]; purchases[name]++;
    };
    if (catalogueDepth && spendPolicy !== 'save') {
      // Finite catalogue: the gathering prefers the largest affordable
      // unbuilt build (or available seasonal project), with the same
      // buy probabilities as the balanced policy below (landmark
      // always, major 85%, anything smaller 30%) so the comparison
      // isolates catalogue finiteness, not gathering taste. Ties at
      // the largest affordable cost go to the branch with fewest
      // builds so far (a gathering spreading across Hearth / Making /
      // Memory), then catalogue order. A tier whose builds are all
      // built simply stops being an option — that forced saving /
      // falling through to smaller builds is the effect being
      // measured. Seasonal projects compete as ordinary 150-Timber
      // options once their season has turned; there is no token.
      const yearIndex = Math.floor((week - 1) / WEEKS);
      const weekOfYear = ((week - 1) % WEEKS) + 1;
      const branchBuilt = { Hearth: 0, Making: 0, Memory: 0 };
      for (const b of enabledCatalogue()) if (builtIds.has(b.id)) branchBuilt[b.branch]++;
      // Fund sequestration: only the named landmark may draw on the
      // fund (affordable when fund + free reaches its cost); every
      // other option, including a non-target landmark, must be
      // affordable from free Timber alone. Fund off: free === total.
      const candidates = [
        ...availableCatalogue().filter((b) => !builtIds.has(b.id)),
        ...SEASONAL_PROJECTS.filter((p) => weekOfYear >= p.availableWeek
          && !seasonalBought.has(`${p.id}:${yearIndex}`)),
        // Repeatable medium lines (proposal variant, default off):
        // ordinary 300-Timber options while the line is under its
        // per-year cap; paid from free Timber only under the fund,
        // like every non-landmark option (filter below).
        ...(repeatableMedium ? REPEATABLE_MEDIUM_PROJECTS
          .filter((p) => (repeatableMediumBought[`${p.id}:${yearIndex}`] || 0)
            < repeatableMediumPerYear
            && (!repeatableMediumGated || CATALOGUE
              .filter((b) => b.branch === p.branch && b.tier === 'medium')
              .every((b) => builtIds.has(b.id))))
          .map((p) => ({ ...p, cost: repeatableMediumCost })) : []),
        // Repeatable next-landmark sink (iteration 28, default
        // off): an ordinary landmark-tier option once unlocked,
        // paid from the fund first when it is the named target,
        // from free Timber only otherwise (filter below).
        ...(repeatableLandmarkAvailable()
          ? [repeatableLandmarkItem()] : []),
      ].filter((b) => (fundTarget && b.id === fundTarget.id)
        ? b.cost <= timber : b.cost <= freeTimber());
      if (candidates.length) {
        const maxCost = Math.max(...candidates.map((b) => b.cost));
        // Least-built branch first; rotate within that group by week
        // so catalogue order does not systematically favour Hearth.
        // The named fund target wins its tie outright: it is what the
        // village has been saving for.
        const tied = candidates.filter((b) => b.cost === maxCost);
        const minBranch = Math.min(...tied.map((b) => branchBuilt[b.branch]));
        const group = tied.filter((b) => branchBuilt[b.branch] === minBranch);
        const pick = (fundTarget && tied.some((b) => b.id === fundTarget.id))
          ? fundTarget : group[week % group.length];
        const buyP = pick.tier === 'landmark' ? 1 : pick.tier === 'major' ? 0.85 : 0.30;
        // One purchase application for main and extra buys alike, so
        // built/seasonal/repeatable bookkeeping and fund-target
        // renaming cannot diverge between them. Extras are flagged
        // in the log; everything else about them is ordinary.
        const applyPurchase = (item, extra = false) => {
          if (item.tier === 'landmark') payFromFund(item.cost);
          timber -= item.cost; spent += item.cost; purchases[item.tier]++;
          catalogueLog.push({ week, id: item.id, branch: item.branch, tier: item.tier, cost: item.cost,
            ...(item.era ? { era: item.era } : {}),
            ...(item.repeatable === 'annual' && item.tier === 'medium'
              ? { repeatable: true } : {}),
            ...(item.repeatableLandmark
              ? { repeatableLandmark: true,
                cycle: repeatableLandmarksBought + 1 } : {}),
            ...(extra ? { extra: true } : {}) });
          if (item.repeatableLandmark) {
            // Repeatable sink (iteration 28): counts as a landmark
            // purchase (purchases.landmark, fund cycle above) but
            // never toward builtIds / finite exhaustion; the next
            // cycle is named immediately, so the fund is never
            // targetless after unlock.
            repeatableLandmarksBought++;
            repeatableLandmarkBoughtByYear[yearIndex] =
              (repeatableLandmarkBoughtByYear[yearIndex] || 0) + 1;
            if (fundTarget && item.id === fundTarget.id) {
              fundTarget = chooseFundTarget();
            }
          } else if (item.tier === 'seasonal') {
            seasonalBought.add(`${item.id}:${yearIndex}`);
          } else if (item.repeatable === 'annual') {
            // Repeatable medium line: counts toward the year's cap,
            // never toward builtIds / tier exhaustion (the unique
            // medium tier still exhausts on its own schedule).
            const key = `${item.id}:${yearIndex}`;
            repeatableMediumBought[key] = (repeatableMediumBought[key] || 0) + 1;
          } else {
            builtIds.add(item.id);
            // Era-2 unlock (iteration 23): an era-1 landmark opens
            // era 2 — at the first one, or only once all three are
            // built under the 'all-landmarks' sensitivity. Unlock
            // precedes fund-target renaming below, so era-2
            // landmarks are nameable for the next saving cycle.
            if (era2Enabled && era2UnlockedWeek === null
              && item.tier === 'landmark' && !item.era
              && (era2Unlock === 'first-landmark'
                || CATALOGUE.filter((b) => b.tier === 'landmark')
                  .every((b) => builtIds.has(b.id)))) {
              era2UnlockedWeek = week;
            }
            // Era-3 unlock (iteration 27): an era-2 event opens
            // era 3 — at the first era-2 landmark (declared), once
            // all era-2 landmarks are built, or once era 2 is fully
            // built ('era2-exhausted', immediately or scheduled
            // ERA3_DELAY_WEEKS later). Unlock precedes fund-target
            // renaming below, so era-3 landmarks are nameable for
            // the next saving cycle; a fund left targetless (every
            // era-1/2 landmark already built) names one here.
            if (era3Enabled && era3UnlockedWeek === null
              && era3ScheduledWeek === null && item.era === 2
              && ((era3Unlock === 'first-era2-landmark'
                  && item.tier === 'landmark')
                || (era3Unlock === 'all-era2-landmarks'
                  && item.tier === 'landmark'
                  && ERA2_CATALOGUE.filter((b) => b.tier === 'landmark')
                    .every((b) => builtIds.has(b.id)))
                || ((era3Unlock === 'era2-exhausted'
                    || era3Unlock === 'era2-exhausted-delayed-26')
                  && ERA2_CATALOGUE.every((b) => builtIds.has(b.id))))) {
              if (era3Unlock === 'era2-exhausted-delayed-26') {
                era3ScheduledWeek = week + ERA3_DELAY_WEEKS;
              } else {
                era3UnlockedWeek = week;
                if (landmarkFund && !fundTarget) {
                  fundTarget = chooseFundTarget();
                  fundTargetSinceWeek = week;
                }
              }
            }
            // Repeatable-sink unlock (iteration 28): at the last
            // available finite landmark (declared) or the last
            // available finite build ('catalogue-exhausted').
            // Unlock precedes fund-target renaming below, so the
            // sink is nameable for the next saving cycle; a fund
            // left targetless (e.g. era 3 still locked) names it
            // here and its guard clock starts this week.
            if (repeatableLandmarkEnabled
              && repeatableLandmarkUnlockedWeek === null
              && (repeatableLandmarkUnlock === 'all-landmarks'
                ? availableCatalogue()
                  .filter((b) => b.tier === 'landmark')
                  .every((b) => builtIds.has(b.id))
                : availableCatalogue()
                  .every((b) => builtIds.has(b.id)))) {
              repeatableLandmarkUnlockedWeek = week;
              if (landmarkFund && !fundTarget) {
                fundTarget = chooseFundTarget();
                fundTargetSinceWeek = week;
              }
            }
            if (enabledCatalogue().filter((b) => b.tier === item.tier)
              .every((b) => builtIds.has(b.id))) tierExhaustedWeek[item.tier] = week;
            if (builtIds.size === enabledCatalogue().length) catalogueExhaustedWeek = week;
            // Fund target bought: name the next landmark (or none, if
            // all are built — earmarking then stops, fund already 0).
            if (fundTarget && item.id === fundTarget.id) fundTarget = chooseFundTarget();
          }
        };
        if (buyP === 1 || rng() < buyP) {
          applyPurchase(pick);
          // Décor + seasonal in the same gathering (proposal variant,
          // default off; mechanism declared at the option above).
          // Extras only alongside this successful main purchase, at
          // most one décor then one seasonal, never doubling the
          // main purchase's category, each rolled at 30% only when
          // eligible, and paid sequentially from free Timber only
          // (never the fund), subject to the reserve / annual-cap
          // sensitivity knobs.
          if (sameGatheringDecorSeasonal) {
            const extraEligible = (cost) =>
              (sameGatheringAnnualCap === null
                || (sameGatheringExtrasByYear[yearIndex] || 0) < sameGatheringAnnualCap)
              && freeTimber() - cost >= sameGatheringReserve;
            const buyExtra = (item) => {
              applyPurchase(item, true);
              sameGatheringExtrasByYear[yearIndex] =
                (sameGatheringExtrasByYear[yearIndex] || 0) + 1;
            };
            if (sameGatheringExtras !== 'seasonal' && pick.tier !== 'decor') {
              const branchBuiltNow = { Hearth: 0, Making: 0, Memory: 0 };
              for (const b of enabledCatalogue()) if (builtIds.has(b.id)) branchBuiltNow[b.branch]++;
              const decorOptions = availableCatalogue()
                .filter((b) => b.tier === 'decor' && !builtIds.has(b.id));
              if (decorOptions.length) {
                const minBranch = Math.min(
                  ...decorOptions.map((b) => branchBuiltNow[b.branch]));
                const group = decorOptions
                  .filter((b) => branchBuiltNow[b.branch] === minBranch);
                const decorPick = group[week % group.length];
                if (extraEligible(decorPick.cost)
                  && rng() < sameGatheringBuyP) buyExtra(decorPick);
              }
            }
            if (sameGatheringExtras !== 'decor' && pick.tier !== 'seasonal') {
              const seasonalPick = SEASONAL_PROJECTS.find((pr) =>
                weekOfYear >= pr.availableWeek
                && !seasonalBought.has(`${pr.id}:${yearIndex}`));
              if (seasonalPick && extraEligible(seasonalPick.cost)
                && rng() < sameGatheringBuyP) buyExtra(seasonalPick);
            }
          }
        }
      }
    } else if (week % 7 === 0 && freeTimber() >= COSTS.seasonal && spendPolicy !== 'save') buy('seasonal');
    if (!catalogueDepth && spendPolicy === 'balanced') {
      // Gathering prefers the largest affordable project, but sometimes
      // takes a small one; saving toward a major is possible because
      // small buys are probabilistic, not automatic. With the fund on,
      // the landmark threshold reads total (fund + free) and every
      // smaller threshold reads free Timber only.
      if (timber >= COSTS.landmark) buy('landmark');
      else if (freeTimber() >= COSTS.major) { if (rng() < 0.85) buy('major'); }
      else if (freeTimber() >= COSTS.medium) { if (rng() < 0.30) buy('medium'); }
      else if (freeTimber() >= COSTS.decor) { if (rng() < 0.30) buy('decor'); }
    } else if (!catalogueDepth && spendPolicy === 'saverMajor') {
      if (timber >= COSTS.landmark) buy('landmark');
      else if (freeTimber() >= COSTS.major) buy('major');
    } else if (!catalogueDepth && spendPolicy === 'greedy') {
      if (freeTimber() >= COSTS.decor) buy('decor'); // cheapest first, every week
    } // 'save': never spend (affordability / hoarding bound)
    timberSpentTotal += spent;

    // Monument: exogenous checkpoint every 7 weeks (charter: 6-8).
    if (week % 7 === 0) {
      const roll = rng();
      let proposed = monument, modeM = 'checkpoint';
      if (roll < plan.monHold) modeM = plan.holding || 'holiday';
      else if (roll < plan.monHold + plan.monAdvance) proposed = Math.min(6, monument + 1);
      else proposed = Math.max(0, monument - 1); // regression proposal; ratchet holds
      const adv = E.advanceMonument(monument, proposed, modeM);
      monument = adv.tierIndex;
      if (adv.state === 'restorative-sanctuary') monumentHoldWeeks++;
    }

    const creditValues = Object.values(timberRes.creditCounts);
    weekly.push({
      week, residents: residents.length, active: activeIds.length, quorum,
      pool: pool.length, poolCivic: pool.filter((c) => c.tag === 'civic').length,
      poolDistinct: new Set(pool.map((c) => c.residentId)).size,
      timberEarned: timberRes.total, timberBalance: timber,
      fundBalance, freeBalance: timber - fundBalance,
      fundReleased: fundReleasedThisWeek,
      fundBandAction: fundBandActionThisWeek,
      fundRateEvery: fundCurrentEvery,
      fundRateRevoted: fundRateRevotedThisWeek,
      fundSkippedEarmarks: fundSkippedThisWeek,
      fundEarmarkDue,
      fundPaused: week <= fundPausedUntilWeek,
      fundTargetId: fundTarget ? fundTarget.id : null,
      bundleCredits: creditValues.reduce((a, b) => a + b, 0),
      distinctCredited: creditValues.length,
      maxBundleCredit: creditValues.length ? Math.max(...creditValues) : 0,
      // First-two-founders credit share (the farmers in farming modes).
      firstTwoCredits: (timberRes.creditCounts.r0 || 0) + (timberRes.creditCounts.r1 || 0),
      monument, levels: residents.map((r) => E.levelForRenown(r.lifetime).level),
      renown: residents.map((r) => r.lifetime),
    });
  }

  return {
    mode, weeks, residents, weekly, timber, timberEarnedTotal, timberSpentTotal,
    purchases, monument, monumentHoldWeeks, bundlesAttempted, bundlesComplete,
    bundleFailures, contributionsTotal, cumEarnedAt,
    catalogue: {
      enabled: catalogueDepth,
      builtIds: [...builtIds],
      builtCount: builtIds.size,
      // Enabled-catalogue scope: era 1 only when era 2 is off
      // (identical to pre-variant), era 1 + era 2 when it is on.
      remainingCount: enabledCatalogue().length - builtIds.size,
      remainingCost: enabledCatalogue().filter((b) => !builtIds.has(b.id))
        .reduce((a, b) => a + b.cost, 0),
      builtByBranch: Object.fromEntries(['Hearth', 'Making', 'Memory'].map((br) => [
        br, enabledCatalogue().filter((b) => b.branch === br && builtIds.has(b.id)).length])),
      // Era-2 summary (iteration 23; inert zeroes/null when off).
      era2: {
        enabled: era2Enabled,
        unlock: era2Unlock,
        premium: era2Premium,
        premiumLandmarkOnly: era2PremiumLandmarkOnly,
        unlockedWeek: era2UnlockedWeek,
        builtCount: catalogueLog.filter((x) => x.era === 2).length,
        spend: catalogueLog.filter((x) => x.era === 2)
          .reduce((a, x) => a + x.cost, 0),
        builtByTier: Object.fromEntries(
          ['decor', 'medium', 'major', 'landmark'].map((t) => [
            t, catalogueLog.filter((x) => x.era === 2 && x.tier === t).length])),
        era1BuiltCount: catalogueLog
          .filter((x) => x.tier !== 'seasonal' && !x.repeatable && !x.era).length,
        era1LandmarksBuilt: catalogueLog
          .filter((x) => x.tier === 'landmark' && !x.era).length,
      },
      // Era-3 summary (iteration 27; inert zeroes/null when off).
      era3: {
        enabled: era3Enabled,
        unlock: era3Unlock,
        unlockedWeek: era3UnlockedWeek,
        scheduledWeek: era3ScheduledWeek,
        builtCount: catalogueLog.filter((x) => x.era === 3).length,
        spend: catalogueLog.filter((x) => x.era === 3)
          .reduce((a, x) => a + x.cost, 0),
        builtByTier: Object.fromEntries(
          ['decor', 'medium', 'major', 'landmark'].map((t) => [
            t, catalogueLog.filter((x) => x.era === 3 && x.tier === t).length])),
        era2BuiltCount: catalogueLog.filter((x) => x.era === 2).length,
        era2LandmarksBuilt: catalogueLog
          .filter((x) => x.tier === 'landmark' && x.era === 2).length,
      },
      // Repeatable next-landmark summary (iteration 28; inert
      // zeroes/null when off). bought/spend are outside builtCount.
      repeatableLandmark: {
        enabled: repeatableLandmarkEnabled,
        unlock: repeatableLandmarkUnlock,
        cost: repeatableLandmarkCost,
        // Iteration 30 variants (0 / null / null at the flat
        // default); spend sums the logged cycle costs, which at a
        // flat price is bought x cost exactly as before.
        // Iteration 35 ceiling (null at the default).
        escalation: repeatableLandmarkEscalation,
        escalationCeiling: repeatableLandmarkEscalationCeiling,
        cheapCapPerYear: repeatableLandmarkCheapCapPerYear,
        overflowCost: repeatableLandmarkOverflowCost,
        nextCycleCost: repeatableLandmarkEnabled
          ? repeatableLandmarkNextCost() : null,
        boughtByYear: { ...repeatableLandmarkBoughtByYear },
        unlockedWeek: repeatableLandmarkUnlockedWeek,
        bought: repeatableLandmarksBought,
        spend: catalogueLog.filter((x) => x.repeatableLandmark)
          .reduce((a, x) => a + x.cost, 0),
        boughtByBranch: Object.fromEntries(
          REPEATABLE_LANDMARK_BRANCHES.map((br) => [br,
            catalogueLog.filter((x) => x.repeatableLandmark
              && x.branch === br).length])),
      },
      seasonalProjectsBought: catalogueLog.filter((x) => x.tier === 'seasonal').length,
      seasonalSpend: catalogueLog.filter((x) => x.tier === 'seasonal')
        .reduce((a, x) => a + x.cost, 0),
      // Repeatable-medium summary (inert zeroes when the variant is
      // off). purchases.medium counts unique + repeatable mediums;
      // these fields split the repeatable share back out.
      repeatableMedium: {
        enabled: repeatableMedium && catalogueDepth,
        perYearPerLine: repeatableMediumPerYear,
        cost: repeatableMediumCost,
        bought: catalogueLog.filter((x) => x.repeatable).length,
        spend: catalogueLog.filter((x) => x.repeatable)
          .reduce((a, x) => a + x.cost, 0),
        boughtByBranch: Object.fromEntries(['Hearth', 'Making', 'Memory'].map((br) => [
          br, catalogueLog.filter((x) => x.repeatable && x.branch === br).length])),
        uniqueMediumsBuilt: catalogueLog
          .filter((x) => x.tier === 'medium' && !x.repeatable).length,
      },
      // Same-gathering décor/seasonal summary (inert zeroes when the
      // variant is off). purchases.decor / purchases.seasonal count
      // main + extra; these fields split the extra share back out.
      sameGathering: {
        enabled: sameGatheringDecorSeasonal && catalogueDepth,
        extras: sameGatheringExtras,
        reserve: sameGatheringReserve,
        annualCap: sameGatheringAnnualCap,
        buyP: sameGatheringBuyP,
        bought: catalogueLog.filter((x) => x.extra).length,
        decorBought: catalogueLog.filter((x) => x.extra && x.tier === 'decor').length,
        seasonalBought: catalogueLog.filter((x) => x.extra && x.tier === 'seasonal').length,
        spend: catalogueLog.filter((x) => x.extra)
          .reduce((a, x) => a + x.cost, 0),
        gatheringsWithExtra: new Set(
          catalogueLog.filter((x) => x.extra).map((x) => x.week)).size,
      },
      tierExhaustedWeek, catalogueExhaustedWeek,
      log: catalogueLog,
    },
    landmarkFund: {
      enabled: landmarkFund,
      every: landmarkFundEvery,
      currentEvery: fundCurrentEvery,
      balance: fundBalance,
      freeBalance: timber - fundBalance,
      targetId: fundTarget ? fundTarget.id : null,
      targetName: fundTarget ? fundTarget.name : null,
      targetCost: fundTarget ? fundTarget.cost : null,
      targetEra: fundTarget ? (fundTarget.era || (fundTarget.repeatableLandmark ? 'repeatable' : 1)) : null,
      targetPreference: landmarkFundTargetPreference,
      // Mid-cycle rename summary (iteration 26; inert null/false/
      // empty when off).
      rename: {
        week: landmarkFundRenameToPremiumWeek,
        resetsGuard: landmarkFundRenameResetsGuard,
        applied: fundRenameLog.some((x) => x.applied),
        log: fundRenameLog,
      },
      totalEarmarked: fundTotalEarmarked,
      earmarkEvents: fundEarmarkEvents,
      maxBalance: fundMaxBalance,
      landmarkPurchases: fundLandmarkPurchases,
      firstLandmarkWeek: fundFirstLandmarkWeek,
      // Release-valve summary (inert zeroes when the refinement is
      // off or the fund itself is off).
      releaseValve: {
        enabled: landmarkFund && landmarkFundReleaseValve,
        reviewWeek: landmarkFundReleaseWeek,
        below: landmarkFundReleaseBelow,
        belowMode: landmarkFundReleaseBelowMode,
        perTargetReviewWeek: landmarkFundPerTargetReviewWeek,
        reviewLog: fundPaceReviewLog,
        pauseToYearEnd: landmarkFundReleasePause,
        events: fundReleaseEvents,
        totalReleased: fundTotalReleased,
        releaseWeeks: [...fundReleaseWeeks],
        // Pace-review response (iteration 20): mode plus firing /
        // rate-re-vote counters (zeroes when the review never fires;
        // 'full-release' with zero re-votes is iteration 18).
        paceReviewMode: landmarkFundPaceReviewMode,
        paceReviewEvents: fundPaceReviewEvents,
        rateRevoteEvents: fundRateRevoteEvents,
        rateRevoteWeeks: [...fundRateRevoteWeeks],
        // Discretionary band (iteration 22): declared vote scenario
        // plus auto / vote / second-check counters (zeroes when the
        // band is off or the review never reaches a zone).
        paceBand: {
          enabled: landmarkFund && landmarkFundReleaseValve
            && landmarkFundPaceBand,
          voteScenario: landmarkFundPaceBandVote,
          autoBelow: LANDMARK_FUND_PACE_BAND_AUTO_BELOW,
          voteUpTo: LANDMARK_FUND_PACE_BAND_VOTE_UP_TO,
          secondCheckWeek: LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK,
          secondCheckBelow: LANDMARK_FUND_PACE_BAND_SECOND_CHECK_BELOW,
          autoEvents: fundBandAutoEvents,
          voteEvents: fundBandVoteEvents,
          voteReleaseEvents: fundBandVoteReleaseEvents,
          voteKeepEvents: fundBandVoteKeepEvents,
          secondCheckEvents: fundBandSecondCheckEvents,
          secondCheckReleaseEvents: fundBandSecondCheckReleaseEvents,
        },
      },
      // Reserve-floor summary (inert zeroes when the refinement is
      // off or the fund itself is off).
      reserveFloor: {
        enabled: landmarkFund && landmarkFundReserveFloor > 0,
        floor: landmarkFundReserveFloor,
        mode: landmarkFundReserveMode,
        skippedEarmarks: fundSkippedEarmarks,
        skippedTimber: fundSkippedTimber,
        deferredAttempts: fundDeferredAttempts,
        earmarkDue: fundEarmarkDue,
      },
    },
  };
}

// ---------------------------------------------------------------- aggregation
function summarise(runs) {
  const horizon = (runs[0] && runs[0].weeks) || WEEKS;
  const founders = runs.flatMap((r) => r.residents.slice(0, 4));
  const allRes = runs.flatMap((r) => r.residents);
  const newcomers = runs.flatMap((r) => r.residents.slice(4));
  const weeklyRenown = founders.flatMap((r) => r.weeklyRenown);
  const activeWeekRenown = founders.flatMap((r) => r.weeklyRenown.filter((x) => x > 0));
  const sourceTotals = { personalQuest: 0, theme: 0, review: 0, presentation: 0 };
  for (const r of founders) for (const k in sourceTotals) sourceTotals[k] += r.sourceTotals[k];
  const sourceSum = Object.values(sourceTotals).reduce((a, b) => a + b, 0) || 1;
  const levelAt = (weekIdx) => stats(runs.flatMap((r) => r.weekly[weekIdx].levels.slice(0, 4)));
  const weeksToLevel = {};
  for (const L of [2, 3, 4, 5, 6, 8, 10]) {
    const xs = founders.map((r) => r.levelWeek[L]).filter(Boolean);
    weeksToLevel[`L${L}`] = { ...stats(xs), reachedPct: r2(100 * xs.length / founders.length) };
  }
  const failTotal = {};
  for (const r of runs) for (const [k, v] of Object.entries(r.bundleFailures)) failTotal[k] = (failTotal[k] || 0) + v;
  const attempted = runs.reduce((a, r) => a + r.bundlesAttempted, 0);
  const complete = runs.reduce((a, r) => a + r.bundlesComplete, 0);
  const monDist = {};
  for (const r of runs) monDist[E.MONUMENT_TIERS[r.monument]] = (monDist[E.MONUMENT_TIERS[r.monument]] || 0) + 1;
  for (const k in monDist) monDist[k] = r2(100 * monDist[k] / runs.length);
  return {
    runs: runs.length,
    renown: {
      founderWeeklyAll: stats(weeklyRenown),
      founderWeeklyActive: stats(activeWeekRenown),
      founderLifetime52: stats(founders.map((r) => r.lifetime)),
      capHitPctResidentWeeks: r2(100 * founders.reduce((a, r) => a + r.capHitWeeks, 0) / (founders.length * horizon)),
      sourceSharePct: Object.fromEntries(Object.entries(sourceTotals).map(([k, v]) => [k, r2(100 * v / sourceSum)])),
      levelAtW13: levelAt(12), levelAtW26: levelAt(25), levelAtW52: levelAt(51),
      weeksToLevel,
      spread52: stats(runs.map((r) => Math.max(...r.residents.map((x) => x.lifetime)) - Math.min(...r.residents.map((x) => x.lifetime)))),
      founderSpread52: stats(runs.map((r) => {
        const f = r.residents.slice(0, 4).map((x) => x.lifetime);
        return Math.max(...f) - Math.min(...f);
      })),
      intermittentLifetime52: stats(runs.map((r) => r.residents[2].lifetime)),
      coreLifetime52: stats(runs.map((r) => r.residents[0].lifetime)),
    },
    timber: {
      earnedPerWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.timberEarned))),
      earnedYear: stats(runs.map((r) => r.timberEarnedTotal)),
      zeroEarnWeeksPct: r2(100 * runs.flatMap((r) => r.weekly).filter((w) => w.timberEarned === 0).length / (runs.length * horizon)),
      maxFaucetWeeksPct: r2(100 * runs.flatMap((r) => r.weekly).filter((w) => w.timberEarned >= 300).length / (runs.length * horizon)),
      bundlesCompletePct: r2(100 * complete / attempted),
      bundleFailuresPer100Attempted: Object.fromEntries(
        Object.entries(failTotal).map(([k, v]) => [k, r2(100 * v / attempted)])),
      contributionsPerWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.pool))),
      civicPerWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.poolCivic))),
      distinctContributorsPerWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.poolDistinct))),
      bundleCredit: {
        maxPerResidentWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.maxBundleCredit))),
        distinctCreditedPerWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.distinctCredited))),
        creditsPerWeek: stats(runs.flatMap((r) => r.weekly.map((w) => w.bundleCredits))),
        weeksAnyResidentOver2CreditsPct: r2(100 * runs.flatMap((r) => r.weekly)
          .filter((w) => w.maxBundleCredit > 2).length / (runs.length * horizon)),
        firstTwoCreditSharePct: r2(100 * runs.flatMap((r) => r.weekly)
          .reduce((a, w) => a + w.firstTwoCredits, 0)
          / Math.max(1, runs.flatMap((r) => r.weekly).reduce((a, w) => a + w.bundleCredits, 0))),
      },
      endBalance: stats(runs.map((r) => r.timber)),
      maxBalance: stats(runs.map((r) => Math.max(...r.weekly.map((w) => w.timberBalance)))),
      weeksBalanceOver900: stats(runs.map((r) => r.weekly.filter((w) => w.timberBalance > 900).length)),
      weeksBalanceUnder75: stats(runs.map((r) => r.weekly.filter((w) => w.timberBalance < 75).length)),
      purchasesPerYearMean: Object.fromEntries(Object.keys(COSTS).map((k) => [
        k, r2(runs.reduce((a, r) => a + r.purchases[k], 0) / runs.length)])),
      cumEarnedWeek: Object.fromEntries(Object.keys(COSTS).map((k) => {
        const xs = runs.map((r) => r.cumEarnedAt[k]).filter(Boolean);
        return [k, { ...stats(xs), reachedPct: r2(100 * xs.length / runs.length) }];
      })),
      // Catalogue-variant summary (rec. 3); enabled=false and zeroes
      // for deep-catalogue baseline runs.
      catalogue: {
        enabled: runs.every((r) => r.catalogue.enabled),
        builtCount: stats(runs.map((r) => r.catalogue.builtCount)),
        remainingCount: stats(runs.map((r) => r.catalogue.remainingCount)),
        remainingCost: stats(runs.map((r) => r.catalogue.remainingCost)),
        builtByBranchMean: Object.fromEntries(['Hearth', 'Making', 'Memory'].map((br) => [
          br, r2(runs.reduce((a, r) => a + r.catalogue.builtByBranch[br], 0) / runs.length)])),
        seasonalProjectsBought: stats(runs.map((r) => r.catalogue.seasonalProjectsBought)),
        seasonalSpend: stats(runs.map((r) => r.catalogue.seasonalSpend)),
        exhaustedPct: r2(100 * runs.filter((r) => r.catalogue.catalogueExhaustedWeek).length / runs.length),
        tierExhausted: Object.fromEntries(['decor', 'medium', 'major', 'landmark'].map((t) => {
          const xs = runs.map((r) => r.catalogue.tierExhaustedWeek[t]).filter(Boolean);
          return [t, { ...stats(xs), exhaustedPct: r2(100 * xs.length / runs.length) }];
        })),
        // Repeatable-medium summary (iteration 14 fix #2); enabled=false
        // and zeroes for variant-off baseline runs.
        repeatableMedium: {
          enabled: runs.every((r) => r.catalogue.repeatableMedium.enabled),
          bought: stats(runs.map((r) => r.catalogue.repeatableMedium.bought)),
          spend: stats(runs.map((r) => r.catalogue.repeatableMedium.spend)),
          uniqueMediumsBuilt: stats(runs.map((r) => r.catalogue.repeatableMedium.uniqueMediumsBuilt)),
          boughtByBranchMean: Object.fromEntries(['Hearth', 'Making', 'Memory'].map((br) => [
            br, r2(runs.reduce((a, r) => a + r.catalogue.repeatableMedium.boughtByBranch[br], 0) / runs.length)])),
        },
        // Same-gathering décor/seasonal summary (iteration 14 fix #3);
        // enabled=false and zeroes for variant-off baseline runs.
        sameGathering: {
          enabled: runs.every((r) => r.catalogue.sameGathering.enabled),
          bought: stats(runs.map((r) => r.catalogue.sameGathering.bought)),
          decorBought: stats(runs.map((r) => r.catalogue.sameGathering.decorBought)),
          seasonalBought: stats(runs.map((r) => r.catalogue.sameGathering.seasonalBought)),
          spend: stats(runs.map((r) => r.catalogue.sameGathering.spend)),
          gatheringsWithExtra: stats(runs.map((r) => r.catalogue.sameGathering.gatheringsWithExtra)),
        },
      },
      // Era-2 summary (iteration 23); enabled=false and zeroes for
      // era-2-off baseline runs.
      era2: (() => {
        const xs = runs.map((r) => r.catalogue.era2.unlockedWeek)
          .filter((w) => w !== null);
        return {
          enabled: runs.every((r) => r.catalogue.era2.enabled),
          builtCount: stats(runs.map((r) => r.catalogue.era2.builtCount)),
          spend: stats(runs.map((r) => r.catalogue.era2.spend)),
          era1BuiltCount: stats(runs.map((r) => r.catalogue.era2.era1BuiltCount)),
          unlockedPct: r2(100 * xs.length / runs.length),
          unlockedWeek: stats(xs),
        };
      })(),
      // Era-3 summary (iteration 27); enabled=false and zeroes for
      // era-3-off baseline runs.
      era3: (() => {
        const xs = runs.map((r) => r.catalogue.era3.unlockedWeek)
          .filter((w) => w !== null);
        return {
          enabled: runs.every((r) => r.catalogue.era3.enabled),
          builtCount: stats(runs.map((r) => r.catalogue.era3.builtCount)),
          spend: stats(runs.map((r) => r.catalogue.era3.spend)),
          unlockedPct: r2(100 * xs.length / runs.length),
          unlockedWeek: stats(xs),
          scheduledPct: r2(100 * runs
            .filter((r) => r.catalogue.era3.scheduledWeek !== null).length
            / runs.length),
        };
      })(),
      // Repeatable next-landmark summary (iteration 28);
      // enabled=false and zeroes for sink-off baseline runs.
      repeatableLandmark: (() => {
        const xs = runs.map((r) => r.catalogue.repeatableLandmark.unlockedWeek)
          .filter((w) => w !== null);
        return {
          enabled: runs.every((r) => r.catalogue.repeatableLandmark.enabled),
          cost: stats(runs.map((r) => r.catalogue.repeatableLandmark.cost)),
          escalation: stats(runs.map(
            (r) => r.catalogue.repeatableLandmark.escalation)),
          escalationCeiling: stats(runs.map(
            (r) => r.catalogue.repeatableLandmark.escalationCeiling || 0)),
          cheapCapPerYear: stats(runs.map(
            (r) => r.catalogue.repeatableLandmark.cheapCapPerYear || 0)),
          overflowCost: stats(runs.map(
            (r) => r.catalogue.repeatableLandmark.overflowCost || 0)),
          bought: stats(runs.map((r) => r.catalogue.repeatableLandmark.bought)),
          spend: stats(runs.map((r) => r.catalogue.repeatableLandmark.spend)),
          unlockedPct: r2(100 * xs.length / runs.length),
          unlockedWeek: stats(xs),
        };
      })(),
      // Landmark-fund summary (rec. 2/8); enabled=false and zeroes
      // for fund-off baseline runs. endBalance above stays the total
      // (fund + free) so on/off balances remain comparable.
      landmarkFund: {
        enabled: runs.every((r) => r.landmarkFund.enabled),
        endFundBalance: stats(runs.map((r) => r.landmarkFund.balance)),
        endFreeBalance: stats(runs.map((r) => r.landmarkFund.freeBalance)),
        endFundShareOfBalancePct: stats(runs.map((r) => r.timber > 0
          ? 100 * r.landmarkFund.balance / r.timber : 0)),
        totalEarmarked: stats(runs.map((r) => r.landmarkFund.totalEarmarked)),
        maxFundBalance: stats(runs.map((r) => r.landmarkFund.maxBalance)),
        weeksFundOver900: stats(runs.map((r) => r.weekly
          .filter((w) => w.fundBalance > 900).length)),
        weeksFreeOver900: stats(runs.map((r) => r.weekly
          .filter((w) => w.freeBalance > 900).length)),
        landmarkPurchases: stats(runs.map((r) => r.landmarkFund.landmarkPurchases)),
        releaseEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.events)),
        totalReleased: stats(runs.map((r) => r.landmarkFund.releaseValve.totalReleased)),
        paceReviewEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.paceReviewEvents)),
        // Iteration 24 review-log aggregates: eligible reviews, and
        // eligible/triggered reviews whose target costs more than
        // the 2,400 baseline (a premium era-2 landmark).
        paceReviewEligibleEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.reviewLog.filter((x) => x.eligible).length)),
        paceReviewPremiumTargetEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.reviewLog.filter((x) => x.eligible && x.targetCost > COSTS.landmark).length)),
        paceReviewPremiumTargetTriggered: stats(runs.map((r) => r.landmarkFund.releaseValve.reviewLog.filter((x) => x.triggered && x.targetCost > COSTS.landmark).length)),
        // Iteration 26 rename aggregates: how often the declared
        // rename applied, and the fund balance carried over.
        renameAppliedPct: r2(100 * runs.filter((r) => r.landmarkFund.rename.applied).length / runs.length),
        renameFundBalance: stats(runs.flatMap((r) => r.landmarkFund.rename.log.filter((x) => x.applied).map((x) => x.fundBalance))),
        rateRevoteEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.rateRevoteEvents)),
        paceReviewPct: r2(100 * runs.filter((r) => r.landmarkFund.releaseValve.paceReviewEvents > 0).length / runs.length),
        paceBandAutoEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.paceBand.autoEvents)),
        paceBandVoteEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.paceBand.voteEvents)),
        paceBandVoteReleaseEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.paceBand.voteReleaseEvents)),
        paceBandSecondCheckReleaseEvents: stats(runs.map((r) => r.landmarkFund.releaseValve.paceBand.secondCheckReleaseEvents)),
        paceBandAutoPct: r2(100 * runs.filter((r) => r.landmarkFund.releaseValve.paceBand.autoEvents > 0).length / runs.length),
        paceBandVotePct: r2(100 * runs.filter((r) => r.landmarkFund.releaseValve.paceBand.voteEvents > 0).length / runs.length),
        paceBandVoteReleasePct: r2(100 * runs.filter((r) => r.landmarkFund.releaseValve.paceBand.voteReleaseEvents > 0).length / runs.length),
        reserveSkippedEarmarks: stats(runs.map((r) => r.landmarkFund.reserveFloor.skippedEarmarks)),
        reserveSkippedTimber: stats(runs.map((r) => r.landmarkFund.reserveFloor.skippedTimber)),
        releasedPct: r2(100 * runs.filter((r) => r.landmarkFund.releaseValve.events > 0).length / runs.length),
        firstLandmarkWeek: (() => {
          const xs = runs.map((r) => r.landmarkFund.firstLandmarkWeek).filter(Boolean);
          return { ...stats(xs), boughtPct: r2(100 * xs.length / runs.length) };
        })(),
      },
    },
    quorum: {
      activeCount: stats(runs.flatMap((r) => r.weekly.map((w) => w.active))),
      quorum: stats(runs.flatMap((r) => r.weekly.map((w) => w.quorum))),
      activeByResidents: Object.fromEntries([4, 5, 6, 7].map((n) => {
        const ws = runs.flatMap((r) => r.weekly.filter((w) => w.residents === n));
        return [n, {
          weeks: ws.length,
          activeMean: r2(ws.reduce((a, w) => a + w.active, 0) / (ws.length || 1)),
          quorumMean: r2(ws.reduce((a, w) => a + w.quorum, 0) / (ws.length || 1)),
          timberEarnedMean: r2(ws.reduce((a, w) => a + w.timberEarned, 0) / (ws.length || 1)),
        }];
      })),
    },
    newcomers: {
      byJoinWeek: Object.fromEntries(JOIN_WEEKS.map((jw, i) => {
        const ns = runs.map((r) => r.residents[4 + i]);
        return [jw, {
          startLevel: stats(ns.map((x) => x.startLevel)),
          startRenown: stats(ns.map((x) => x.startRenown)),
          joinMedianLevel: stats(ns.map((x) => x.joinMedianLevel)),
          leapfroggedIncumbents: stats(ns.map((x) => x.leapfrogged)),
          leapfrogAnyPct: r2(100 * ns.filter((x) => x.leapfrogged > 0).length / ns.length),
          endLifetime: stats(ns.map((x) => x.lifetime)),
          weeksToReachJoinMedianLevel: (() => {
            const xs = ns.map((x) => x.levelWeek[x.joinMedianLevel]
              ? x.levelWeek[x.joinMedianLevel] - x.joinedWeek : null).filter((v) => v !== null);
            return { ...stats(xs), reachedPct: r2(100 * xs.length / ns.length) };
          })(),
          endGapToJoinMedianRenown: stats(ns.map((x, j) => {
            const med = [...runs[j].residents.map((y) => y.lifetime)].sort((a, b) => a - b);
            return med[Math.floor((med.length - 1) / 2)] - x.lifetime;
          })),
        }];
      })),
      allStartRenown: stats(newcomers.map((x) => x.startRenown)),
    },
    monument: {
      tierAt52Pct: monDist,
      tierIndex52: stats(runs.map((r) => r.monument)),
      sanctuaryCheckpoints: stats(runs.map((r) => r.monumentHoldWeeks)),
    },
    // NB: 'farmer' = first two founders; only meaningful in farming modes,
    // where residents 0-1 are the farmers (elsewhere they are core residents).
    farming: {
      farmerWeeklyRenown: stats(runs.flatMap((r) => r.residents.slice(0, 2).flatMap((x) => x.weeklyRenown))),
      nonFarmerWeeklyRenown: stats(runs.flatMap((r) => r.residents.slice(2, 4).flatMap((x) => x.weeklyRenown))),
      farmerZeroAttemptPct: r2(100 * runs.flatMap((r) => r.residents.slice(0, 2)).reduce((a, x) => a + x.zeroAttempts, 0)
        / Math.max(1, runs.flatMap((r) => r.residents.slice(0, 2)).reduce((a, x) => a + x.attempts, 0))),
      farmerAttemptsPerWeek: r2(runs.flatMap((r) => r.residents.slice(0, 2)).reduce((a, x) => a + x.attempts, 0)
        / (runs.length * 2 * horizon)),
      farmerCapHitPct: r2(100 * runs.flatMap((r) => r.residents.slice(0, 2)).reduce((a, x) => a + x.capHitWeeks, 0)
        / (runs.length * 2 * horizon)),
    },
    residentsEnd: stats(allRes.map((r) => r.lifetime)),
  };
}

// ------------------------------------------------------- deterministic edges
function deterministic() {
  const paceTable = {};
  for (const perWeek of [100, 75, 60, 50, 40, 35, 25]) {
    paceTable[perWeek] = Object.fromEntries([2, 3, 4, 5, 6, 8, 10, 12].map((L) => [
      `L${L}`, Math.ceil(E.renownForLevel(L) / perWeek)]));
    paceTable[perWeek].levelAt52 = E.levelForRenown(perWeek * 52).level;
    paceTable[perWeek].renownAt52 = perWeek * 52;
  }
  // Minimal compliant Timber: 4 bundles (2 medium + 2 small), each needs
  // max(2, quorum) distinct residents, >=2 types, civic 2+2+1+1 = 6 total.
  // Nothing in the charter stops the SAME residents filling every bundle,
  // and diminishing returns apply to Renown, not Timber eligibility.
  // With the proposal defences: credit cap 2 means the 4 bundles' resident
  // slots (4 x perBundle) need >= ceil(slots/2) distinct people, and the
  // distinct-Civic rule raises the minimum distinct Civic contributors
  // overall from 1 to 2 (the same pair can serve both mediums). Note the
  // cap interacts with quorum: at 5 or 7 active, slots exceed 2 x active,
  // so 300/week is arithmetically unreachable however busy the village is.
  const minimalTimber = {};
  for (let active = 2; active <= 9; active++) {
    const q = E.quorumFor(active);
    const perBundle = Math.max(2, q);
    const slots = 4 * perBundle;
    minimalTimber[active] = {
      quorum: q, minContributionsPerBundle: perBundle,
      minContributionsFor300: slots, minDistinctPeopleOverall: perBundle,
      minCivicContributionsFor300: 6,
      // Rec. 6 variant: 1 medium + 3 small needs 2+1+1+1 = 5 Civic.
      withOneMediumBundle: { minCivicContributionsFor300: 5 },
      minDistinctCivicContributors: 1,
      withDefences: {
        minDistinctPeopleFor300: Math.ceil(slots / E.PROPOSED_BUNDLE_CREDIT_CAP),
        minDistinctCivicContributors: 2,
        maxBundlesAtActiveCount: Math.min(4,
          Math.floor(active * E.PROPOSED_BUNDLE_CREDIT_CAP / perBundle)),
        maxTimberAtActiveCount: E.TIMBER_PER_BUNDLE * Math.min(4,
          Math.floor(active * E.PROPOSED_BUNDLE_CREDIT_CAP / perBundle)),
        faucet300Reachable: Math.ceil(slots / E.PROPOSED_BUNDLE_CREDIT_CAP) <= active,
      },
    };
  }
  // Newcomer grant by village median level.
  const newcomerGrant = {};
  for (let med = 1; med <= 12; med++) {
    const start = E.newcomerStartLevel([med, med, med]);
    newcomerGrant[med] = {
      startLevel: start, startRenown: E.renownForLevel(start),
      gapToMedianThreshold: E.renownForLevel(med) - E.renownForLevel(start),
      weeksAtCapToGrant: r2(E.renownForLevel(start) / 100),
    };
  }
  // N^0.75 scaling ambiguity: B is unspecified. Two natural calibrations.
  const scaling = {};
  for (const N of [4, 5, 6, 7, 9]) {
    scaling[N] = {
      targetIfB75: r2(75 * Math.pow(N, 0.75)),
      targetIf300AtN4: r2((300 / Math.pow(4, 0.75)) * Math.pow(N, 0.75)),
      bundlesOf75If300AtN4: r2(((300 / Math.pow(4, 0.75)) * Math.pow(N, 0.75)) / 75),
    };
  }
  // Monument: 7 checkpoints/year (7-week cadence), need 6 advances for Crown.
  // Binomial tail for advance prob p per checkpoint (holding/regression = no advance).
  const binomTail = (n, p, k) => {
    let s = 0;
    for (let i = k; i <= n; i++) {
      let c = 1; for (let j = 0; j < i; j++) c = c * (n - j) / (j + 1);
      s += c * Math.pow(p, i) * Math.pow(1 - p, n - i);
    }
    return r2(100 * s);
  };
  const monumentOdds = {};
  for (const p of [0.5, 0.65, 0.75, 0.85, 1.0]) {
    monumentOdds[p] = {
      crownByWk52Pct_7checkpoints: binomTail(7, p, 6),
      beaconOrBetterPct: binomTail(7, p, 5),
      expectedAdvances: r2(7 * p),
      crownByWk104Pct_14checkpoints: binomTail(14, p, 6),
    };
  }
  // Rec. 2/5 variant: review base 10 vs 15 under diminishing + rounding
  // (as runYear pays it) and the 20/week review-source cap. A smart
  // farmer reviews twice a week (rotation of 8 over 4 types), so the
  // two-review total is the farming-relevant number: 15 vs the capped 20.
  const reviewSequence = (base) => {
    let week = {}, paid = [];
    for (let prior = 0; prior < 4; prior++) {
      const amount = Math.round(E.applyDiminishing(base, prior));
      const res = E.awardRenown(week, 'review', amount);
      week = res.week; paid.push(res.awarded);
    }
    return paid;
  };
  const reviewBase = {
    capPerWeek: E.RENOWN_CAPS.review,
    paidSequenceBase10: reviewSequence(10),
    paidSequenceBase15: reviewSequence(15),
    twoReviewTotalBase10: reviewSequence(10).slice(0, 2).reduce((a, b) => a + b, 0),
    twoReviewTotalBase15: reviewSequence(15).slice(0, 2).reduce((a, b) => a + b, 0),
  };
  // Rec. 3 catalogue depth: 24 builds, 8/branch, tier mix 9/9/3/3.
  // Cost depth is not count depth: the 3 landmarks are 54% of the
  // total cost but the gathering's demand mix (balanced policy) is
  // medium-heavy, so tiers exhaust at very different rates in-run.
  const catalogue = {
    builds: CATALOGUE.length,
    totalCost: CATALOGUE.reduce((a, b) => a + b.cost, 0),
    byBranch: Object.fromEntries(['Hearth', 'Making', 'Memory'].map((br) => [br, {
      builds: CATALOGUE.filter((b) => b.branch === br).length,
      cost: CATALOGUE.filter((b) => b.branch === br).reduce((a, b) => a + b.cost, 0),
    }])),
    byTier: Object.fromEntries(['decor', 'medium', 'major', 'landmark'].map((t) => [t, {
      builds: CATALOGUE.filter((b) => b.tier === t).length,
      cost: CATALOGUE.filter((b) => b.tier === t).reduce((a, b) => a + b.cost, 0),
    }])),
    byAction: Object.fromEntries(['replace', 'toggle', 'expand-canvas'].map((a) => [
      a, CATALOGUE.filter((b) => b.action === a).length])),
    seasonalProjectsPerYear: SEASONAL_PROJECTS.length,
    seasonalCostEach: SEASONAL_PROJECTS[0].cost,
    seasonalMaxPerYear: SEASONAL_PROJECTS.reduce((a, p) => a + p.cost, 0),
    seasonalTokenPerYear: COSTS.seasonal * Math.floor(WEEKS / 7),
  };
  // Rec. 2/8 earmarked landmark fund: every 4th bundle's 75 = 25% of
  // the faucet. The fund alone therefore needs 128 completed bundles
  // to cover a 2,400 landmark; in practice free Timber tops it up, so
  // the purchase lands when fund + free reaches 2,400. Fund accrued
  // over 52 weeks at a steady earned rate (before any purchase, cap
  // applied) shows which villages the earmark can carry on its own.
  const landmarkFund = {
    everyNthBundle: LANDMARK_FUND_EVERY,
    earmarkPerBundle: 75,
    shareOfFaucetPct: r2(100 / LANDMARK_FUND_EVERY),
    bundlesToFullyFund: (COSTS.landmark / 75) * LANDMARK_FUND_EVERY,
    fundAfter52WeeksAtEarnedPerWeek: Object.fromEntries(
      [70.5, 89.7, 133.2, 211.5, 223.6].map((earned) => [
        earned, Math.min(COSTS.landmark, Math.round(earned * WEEKS / LANDMARK_FUND_EVERY))])),
    // Gathering-set rate choices (iteration 18): share of faucet and
    // completed bundles for the fund alone to cover a landmark.
    gatheringRates: LANDMARK_FUND_RATES.map((every) => ({
      everyNthBundle: every,
      shareOfFaucetPct: r2(100 / every),
      bundlesToFullyFund: (COSTS.landmark / 75) * every,
    })),
    // Release valve (iteration 18): below a quarter of target after
    // half a year, the earmark pace alone (<600/26 per week) needs
    // >78 further weeks for the remaining >1,800 — a >2-year total
    // horizon before any free-Timber top-up.
    releaseValve: {
      reviewWeek: LANDMARK_FUND_RELEASE_WEEK,
      below: LANDMARK_FUND_RELEASE_BELOW,
      belowShareOfTargetPct: r2(100 * LANDMARK_FUND_RELEASE_BELOW / COSTS.landmark),
      maxPacePerWeekAtThreshold: r2(LANDMARK_FUND_RELEASE_BELOW / LANDMARK_FUND_RELEASE_WEEK),
      minFurtherWeeksAtThresholdPace: Math.ceil(
        (COSTS.landmark - LANDMARK_FUND_RELEASE_BELOW)
        / (LANDMARK_FUND_RELEASE_BELOW / LANDMARK_FUND_RELEASE_WEEK)),
      // Trigger sensitivities (iteration 21; sensitivity knobs only,
      // defaults above unchanged): the trigger is a pace cutoff —
      // fund < below at review week w fires iff the earmark pace is
      // under below/w per week — so the pace-equivalent threshold
      // scales linearly with the review week (300 at week 13 and
      // 900 at week 39 are the same 23.08/week rule as 600 at week
      // 26), while moving the week at a fixed threshold moves the
      // cutoff pace. The pause after a release runs to year-end, so
      // an earlier review also pauses earmarking for longer. Fund
      // balances are whole 75-Timber bundle units (until the cap
      // near the target cost), so a threshold's largest firing fund
      // is the largest multiple of 75 strictly below it: thresholds
      // between multiples are equivalent.
      triggerGrid: [13, 20, 26, 33, 39].map((reviewWeek) => ({
        reviewWeek,
        paceEquivalentBelow: Math.round(
          LANDMARK_FUND_RELEASE_BELOW * reviewWeek
          / LANDMARK_FUND_RELEASE_WEEK),
        pauseWeeksAfterReview: WEEKS - reviewWeek,
      })),
      thresholdGrid: [300, 450, 600, 900, 1200].map((below) => ({
        below,
        shareOfTargetPct: r2(100 * below / COSTS.landmark),
        maxFiringFund: (Math.ceil(below / 75) - 1) * 75,
        maxPacePerWeekAtWeek26: r2(below / LANDMARK_FUND_RELEASE_WEEK),
      })),
      // Threshold scaling (iteration 24): 'target-quarter' keeps
      // the below-a-quarter-at-half-a-year reading for any target
      // price, which at a 3,600 premium landmark raises the pace
      // cutoff from 23.08 to 34.62/week; the fixed 600 is a sixth
      // of that target, so a fund of 600-825 (pace 23.08-31.73/week,
      // share 16.7-22.9%) is below a quarter yet never triggers.
      belowModes: [...LANDMARK_FUND_RELEASE_BELOW_MODES],
      targetQuarter: [COSTS.landmark, ERA2_PREMIUM_COSTS.landmark]
        .map((targetCost) => {
          const below = paceReviewThreshold('target-quarter',
            LANDMARK_FUND_RELEASE_BELOW, targetCost);
          return {
            targetCost,
            below,
            maxFiringFund: (Math.ceil(below / 75) - 1) * 75,
            maxPacePerWeekAtWeek26: r2(below / LANDMARK_FUND_RELEASE_WEEK),
            fixedBelowShareOfTargetPct: r2(
              100 * LANDMARK_FUND_RELEASE_BELOW / targetCost),
            // Earmark-alone weeks to cover the target at exactly
            // the cutoff pace (before any free-Timber top-up).
            earmarkWeeksAtCutoffPace: Math.round(
              targetCost / (below / LANDMARK_FUND_RELEASE_WEEK)),
          };
        }),
      // Per-target review week (iteration 25): week and threshold
      // both scale with target price, so the pace cutoff and the
      // quarter-of-target reading hold at any price; the guard age
      // scales with the week, and a later review pauses earmarking
      // for fewer weeks after a release.
      perTargetReviewWeek: [COSTS.landmark, ERA2_PREMIUM_COSTS.landmark]
        .map((targetCost) => {
          const s = paceReviewSchedule({ perTargetReviewWeek: true,
            targetCost });
          return {
            targetCost,
            reviewWeek: s.reviewWeek,
            below: s.threshold,
            maxFiringFund: (Math.ceil(s.threshold / 75) - 1) * 75,
            maxPacePerWeek: r2(s.threshold / s.reviewWeek),
            guardAgeWeeks: s.reviewWeek - 1,
            pauseWeeksAfterReview: WEEKS - s.reviewWeek,
          };
        }),
      // Mid-cycle rename to a premium target (iteration 26): under
      // the literal named-target guard, any rename after week 1 of
      // a review year is guard-blocked at that year's review under
      // both schedules (the naming deadline is week 1 either way);
      // a week-27 rename is judged first by the cheaper target's
      // week-26 review, then guard-blocked at week 39 per-target.
      renameToPremium: {
        fromCost: COSTS.landmark,
        toCost: ERA2_PREMIUM_COSTS.landmark,
        guardAgesByRenameWeek: [1, 14, 27, 40].map(renameGuardAges),
      },
    },
    // Reserve floor (iteration 19): a whole-bundle earmark needs
    // free Timber of at least floor + 75 before diversion to leave
    // the floor intact after it. The menu is anchored to catalogue
    // costs — what one protected purchase the floor keeps affordable
    // from free Timber. Deterministically the floor can starve the
    // fund entirely: a village whose free Timber never reaches
    // floor + 75 at an earmark settlement earmarks nothing, however
    // long it saves (spending free Timber below the floor is always
    // allowed, so the floor protects breadth, not the fund).
    // Pace-review responses (iteration 20): partial-half releases
    // half the fund rounded up to a whole 75 bundle unit (the kept
    // remainder is the seed the full valve gives up); a rate
    // re-vote steps one menu notch, bounded at both ends.
    paceReview: {
      modes: [...LANDMARK_FUND_PACE_REVIEW_MODES],
      partialHalfExamples: [75, 150, 225, 300, 375, 450, 525].map((fund) => ({
        fund, released: partialHalfRelease(fund),
        kept: fund - partialHalfRelease(fund),
      })),
      rateDown: Object.fromEntries(LANDMARK_FUND_RATES.map((r) => [r, revotedRate(r, 'down')])),
      rateUp: Object.fromEntries(LANDMARK_FUND_RATES.map((r) => [r, revotedRate(r, 'up')])),
    },
    // Discretionary band (iteration 22): auto below 450 (pace under
    // 17.31/week), vote 450-900 (17.31-34.62/week), untouched above
    // 900; whole-75 funds make the effective zones <=375 / 450-900 /
    // >=975. The second check re-applies the declared 23.08/week
    // pace cutoff at week 39 (below 900). 'never' votes reproduce a
    // 450 trigger and 'always' votes a 901 trigger exactly.
    paceBand: {
      autoBelow: LANDMARK_FUND_PACE_BAND_AUTO_BELOW,
      voteUpTo: LANDMARK_FUND_PACE_BAND_VOTE_UP_TO,
      voteScenarios: [...LANDMARK_FUND_PACE_BAND_VOTES],
      maxAutoPacePerWeek: r2(LANDMARK_FUND_PACE_BAND_AUTO_BELOW
        / LANDMARK_FUND_RELEASE_WEEK),
      maxVotePacePerWeek: r2(LANDMARK_FUND_PACE_BAND_VOTE_UP_TO
        / LANDMARK_FUND_RELEASE_WEEK),
      zoneExamples: [0, 449, 450, 600, 900, 901].map((fund) => ({
        fund, zone: paceBandZone(fund),
      })),
      secondCheck: {
        week: LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK,
        below: LANDMARK_FUND_PACE_BAND_SECOND_CHECK_BELOW,
        maxPacePerWeek: r2(LANDMARK_FUND_PACE_BAND_SECOND_CHECK_BELOW
          / LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK),
        pauseWeeksAfterCheck: WEEKS
          - LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK,
      },
    },
    reserveFloors: LANDMARK_FUND_RESERVE_FLOORS.map((floor) => ({
      floor,
      minFreeBeforeEarmark: floor + 75,
      protects: floor === 150 ? 'one seasonal project (150)'
        : floor === 300 ? 'one medium build (300)'
        : 'one medium + one seasonal (450, half a major)',
    })),
  };
  // Iteration 14 fix #2 repeatable medium lines: bounded tier depth.
  // Year-1 medium supply rises 9 -> 12 (9 unique + <=3 repeatable),
  // against deep-catalogue steady medium demand of ~10.5/year
  // (iteration 14); the annual cap bounds the sink at 900/year, so the
  // line cannot by itself discharge a post-exhaustion hoard the way an
  // uncapped line (or an era-2 catalogue) could.
  const repeatableMedium = {
    lines: REPEATABLE_MEDIUM_PROJECTS.length,
    branches: REPEATABLE_MEDIUM_PROJECTS.map((p) => p.branch),
    costEach: REPEATABLE_MEDIUM_COST,
    capPerLinePerYear: REPEATABLE_MEDIUM_PER_YEAR,
    maxPerYear: REPEATABLE_MEDIUM_PROJECTS.length * REPEATABLE_MEDIUM_PER_YEAR,
    maxSpendPerYear: REPEATABLE_MEDIUM_PROJECTS.length
      * REPEATABLE_MEDIUM_PER_YEAR * REPEATABLE_MEDIUM_COST,
    uniqueMediumSupply: CATALOGUE.filter((b) => b.tier === 'medium').length,
    year1MediumSupply: CATALOGUE.filter((b) => b.tier === 'medium').length
      + REPEATABLE_MEDIUM_PROJECTS.length * REPEATABLE_MEDIUM_PER_YEAR,
  };
  // Iteration 14 fix #3 same-gathering décor/seasonal: at most one
  // 75 décor + one 150 seasonal extra per gathering (max extra spend
  // 225/gathering, each at 30%), and supply bounds the year: 9 décor
  // and 4 seasonal projects exist, so extras can never exceed
  // 13 purchases / 1,275 Timber in year 1 however rich the village —
  // and in practice the main choice consumes part of that supply.
  const sameGathering = {
    extraBuyProbability: SAME_GATHERING_EXTRA_BUY_P,
    maxExtrasPerGathering: 2,
    maxExtraSpendPerGathering:
      CATALOGUE.find((b) => b.tier === 'decor').cost + SEASONAL_PROJECTS[0].cost,
    decorSupply: CATALOGUE.filter((b) => b.tier === 'decor').length,
    seasonalSupplyPerYear: SEASONAL_PROJECTS.length,
    maxExtraPurchasesYear1: CATALOGUE.filter((b) => b.tier === 'decor').length
      + SEASONAL_PROJECTS.length,
    maxExtraSpendYear1: CATALOGUE.filter((b) => b.tier === 'decor')
      .reduce((a, b) => a + b.cost, 0)
      + SEASONAL_PROJECTS.reduce((a, p) => a + p.cost, 0),
  };
  // Iteration 23 era-2 catalogue: 12 builds (4/branch, one per
  // tier). Mirror prices total 11,025 — combined enabled depth
  // 24,300, of which landmarks are 6 x 2,400 = 14,400 (59%).
  // Premium prices total 16,650 (combined 29,925); a premium
  // landmark needs 192 completed bundles of earmark alone at
  // every-4th (vs 128 mirror), and the declared 600 trigger is a
  // sixth of its cost, not a quarter — the pace cutoff is unchanged
  // (23.08/week) but the horizon it implies lengthens.
  const era2 = {
    builds: ERA2_CATALOGUE.length,
    totalCost: ERA2_CATALOGUE.reduce((a, b) => a + b.cost, 0),
    premiumTotalCost: ERA2_CATALOGUE
      .reduce((a, b) => a + ERA2_PREMIUM_COSTS[b.tier], 0),
    combinedBuilds: CATALOGUE.length + ERA2_CATALOGUE.length,
    combinedTotalCost: CATALOGUE.reduce((a, b) => a + b.cost, 0)
      + ERA2_CATALOGUE.reduce((a, b) => a + b.cost, 0),
    combinedPremiumTotalCost: CATALOGUE.reduce((a, b) => a + b.cost, 0)
      + ERA2_CATALOGUE.reduce((a, b) => a + ERA2_PREMIUM_COSTS[b.tier], 0),
    byTier: Object.fromEntries(['decor', 'medium', 'major', 'landmark'].map((t) => [t, {
      builds: ERA2_CATALOGUE.filter((b) => b.tier === t).length,
      cost: ERA2_CATALOGUE.filter((b) => b.tier === t).reduce((a, b) => a + b.cost, 0),
      premiumCostEach: ERA2_PREMIUM_COSTS[t],
    }])),
    unlocks: [...ERA2_UNLOCKS],
    premiumLandmarkOnlyTotalCost: ERA2_CATALOGUE.reduce((a, b) => a
      + (b.tier === 'landmark' ? ERA2_PREMIUM_COSTS.landmark : b.cost), 0),
    premiumLandmarkBundlesToFullyFund:
      (ERA2_PREMIUM_COSTS.landmark / 75) * LANDMARK_FUND_EVERY,
    triggerShareOfPremiumLandmarkPct:
      r2(100 * LANDMARK_FUND_RELEASE_BELOW / ERA2_PREMIUM_COSTS.landmark),
  };
  // Iteration 27 era-3 catalogue: another 12 mirror-price builds
  // (11,025) — combined enabled depth 48 builds / 35,325, of which
  // landmarks are 9 x 2,400 = 21,600 (61%). The delayed-unlock
  // sensitivity holds the sink back ERA3_DELAY_WEEKS past era-2
  // exhaustion, leaving only the seasonal line (<=600/year).
  const era3 = {
    builds: ERA3_CATALOGUE.length,
    totalCost: ERA3_CATALOGUE.reduce((a, b) => a + b.cost, 0),
    combinedBuilds: CATALOGUE.length + ERA2_CATALOGUE.length
      + ERA3_CATALOGUE.length,
    combinedTotalCost: CATALOGUE.reduce((a, b) => a + b.cost, 0)
      + ERA2_CATALOGUE.reduce((a, b) => a + b.cost, 0)
      + ERA3_CATALOGUE.reduce((a, b) => a + b.cost, 0),
    byTier: Object.fromEntries(['decor', 'medium', 'major', 'landmark'].map((t) => [t, {
      builds: ERA3_CATALOGUE.filter((b) => b.tier === t).length,
      cost: ERA3_CATALOGUE.filter((b) => b.tier === t).reduce((a, b) => a + b.cost, 0),
    }])),
    unlocks: [...ERA3_UNLOCKS],
    delayWeeks: ERA3_DELAY_WEEKS,
  };
  // Iteration 28 repeatable next-landmark sink: one 2,400 cycle at
  // a time, unbounded in count — absorbing era 3's whole 11,025
  // takes 4.59 cycles, and a fully-earmarked cycle needs the same
  // 128 completed bundles as any mirror landmark at every-4th.
  const repeatableLandmark = {
    cost: REPEATABLE_LANDMARK.cost,
    unlocks: [...REPEATABLE_LANDMARK_UNLOCKS],
    branches: [...REPEATABLE_LANDMARK_BRANCHES],
    bundlesToFullyFund: (REPEATABLE_LANDMARK.cost / 75)
      * LANDMARK_FUND_EVERY,
    cyclesToAbsorbEra3: r2(era3.totalCost / REPEATABLE_LANDMARK.cost),
    // Iteration 29 price menu: at every-4th earmarking a fully
    // earmarked cycle needs cost/75*4 completed bundles; the fixed
    // 600 pace-review threshold is a shrinking fraction of the
    // cycle as price rises (2/3 at 900, 1/8 at 4,800).
    priceSensitivity: REPEATABLE_LANDMARK_PRICES.map((cost) => ({
      cost,
      bundlesToFullyFund: (cost / 75) * LANDMARK_FUND_EVERY,
      cyclesToAbsorbEra3: r2(era3.totalCost / cost),
      paceReviewThresholdShare: r2(LANDMARK_FUND_RELEASE_BELOW / cost),
    })),
    // Iteration 30 capped/premium variants: escalating sequences
    // from the cheap (900) and mirror (2,400) bases at +25%/cycle
    // (nearest 75), and the cheap-cap calendar — at most 2 cycles
    // a year at 900, further cycles that year at the 2,400 overflow
    // (or unnameable under the hard cap). First 10 cycle prices.
    cycleVariants: {
      escalation: REPEATABLE_LANDMARK_ESCALATION,
      escalationCeiling: REPEATABLE_LANDMARK_ESCALATION_CEILING,
      cheapCapPerYear: REPEATABLE_LANDMARK_CHEAP_CAP_PER_YEAR,
      overflowCost: REPEATABLE_LANDMARK_OVERFLOW_COST,
      escalatingFrom900: Array.from({ length: 10 }, (_, cycle) =>
        repeatableLandmarkCycleCost({ baseCost: 900, cycle,
          escalation: REPEATABLE_LANDMARK_ESCALATION })),
      // Iteration 35: +25% from 900 capped at the 2,400 mirror —
      // the cheap ramp is five cycles, then flat at mirror parity.
      ceilingedEscalatingFrom900: Array.from({ length: 10 }, (_, cycle) =>
        repeatableLandmarkCycleCost({ baseCost: 900, cycle,
          escalation: REPEATABLE_LANDMARK_ESCALATION,
          escalationCeiling: REPEATABLE_LANDMARK_ESCALATION_CEILING })),
      escalatingFrom2400: Array.from({ length: 10 }, (_, cycle) =>
        repeatableLandmarkCycleCost({ baseCost: 2400, cycle,
          escalation: REPEATABLE_LANDMARK_ESCALATION })),
      cheapCapYearPrices: Array.from({ length: 6 }, (_, boughtThisYear) =>
        repeatableLandmarkCycleCost({ baseCost: 900,
          cheapCapPerYear: REPEATABLE_LANDMARK_CHEAP_CAP_PER_YEAR,
          boughtThisYear,
          overflowCost: REPEATABLE_LANDMARK_OVERFLOW_COST })),
      hardCapYearPrices: Array.from({ length: 4 }, (_, boughtThisYear) =>
        repeatableLandmarkCycleCost({ baseCost: 900,
          cheapCapPerYear: REPEATABLE_LANDMARK_CHEAP_CAP_PER_YEAR,
          boughtThisYear })),
      // Iteration 36 combination, first year (cycle index =
      // boughtThisYear): two ramp-priced cycles, then flat 2,400
      // overflow — the 1,425 ramp step is burned by the overflow
      // purchase, so the next year's ramp resumes at 1,725.
      ceilingedCheapCapFirstYearPrices: Array.from({ length: 6 },
        (_, cycle) => repeatableLandmarkCycleCost({ baseCost: 900,
          cycle, escalation: REPEATABLE_LANDMARK_ESCALATION,
          escalationCeiling: REPEATABLE_LANDMARK_ESCALATION_CEILING,
          cheapCapPerYear: REPEATABLE_LANDMARK_CHEAP_CAP_PER_YEAR,
          boughtThisYear: cycle,
          overflowCost: REPEATABLE_LANDMARK_OVERFLOW_COST })),
    },
  };
  return { paceTable, minimalTimber, newcomerGrant, scaling, monumentOdds, reviewBase, catalogue, landmarkFund, repeatableMedium, sameGathering, era2, era3, repeatableLandmark };
}


// ------------------------------------------- simulation.html replica (as-is)
// Extracts the sim core exactly as simulation-tests.js does, so the toy
// simulation's own 52-week behaviour is measured, not guessed. Note its
// divergences from the charter: daily acts, 4 fixed residents starting at
// 180/160/140/60 Renown, Timber starting 225, no personalQuest source,
// integrate -> presentation, sequential-chunk bundles, Monument proposed
// tier = bundlesDone/6 at 4-week checkpoints (charter §6 forbids tying
// the Monument to village output).
function simReplica(seedsPerMode) {
  const vm = require('vm');
  const html = fs.readFileSync(path.join(__dirname, 'simulation.html'), 'utf8');
  const js = html.match(/<script>([\s\S]*)<\/script>/)[1];
  const el = () => ({ value: 'koda-1224', checked: false, disabled: false, textContent: '',
    innerHTML: '', children: [], style: {}, appendChild() {}, removeChild() {},
    addEventListener() {}, focus() {}, dataset: {},
    getContext: () => ({ clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {},
      lineTo() {}, stroke() {}, fillRect() {}, fillText() {} }),
    width: 640, height: 300, scrollTop: 0, scrollHeight: 0 });
  const sandbox = { console, module: { exports: {} },
    document: { getElementById: () => el(), createElement: () => el() },
    setInterval: () => 0, clearInterval: () => {}, window: {} };
  vm.createContext(sandbox); vm.runInContext(js, sandbox);
  const S = sandbox.module.exports;
  const out = {};
  for (const mode of ['random', 'steady', 'quiet', 'farming']) {
    const balances = [], earnedPerWeek = [], monuments = [], renowns = [], bundles = [];
    for (let seed = 0; seed < seedsPerMode; seed++) {
      const sim = S.runWeeks(S.createSim({ seed: `s${seed}`, mode }), WEEKS);
      balances.push(sim.timber);
      earnedPerWeek.push(sim.timberEarned / WEEKS);
      monuments.push(sim.monument);
      bundles.push(sim.bundlesDone);
      renowns.push(...sim.residents.map((r) => r.lifetime));
    }
    out[mode] = {
      timberBalance52: stats(balances), timberEarnedPerWeek: stats(earnedPerWeek),
      bundlesPerYear: stats(bundles), monumentTier52: stats(monuments),
      crownPct: r2(100 * monuments.filter((x) => x === 6).length / seedsPerMode),
      residentRenown52: stats(renowns),
    };
  }
  return out;
}

// ---------------------------------------------------------------------- main
function main() {
  const args = process.argv.slice(2);
  const seeds = Number((args.find((a) => a.startsWith('--seeds=')) || '--seeds=2000').split('=')[1]);
  const ablSeeds = Math.max(200, Math.floor(seeds / 2));
  const out = { meta: { seedsPerMainMode: seeds, ablSeeds, weeks: WEEKS, joinWeeks: JOIN_WEEKS }, modes: {}, ablations: {}, deterministic: deterministic(), simulationReplica: simReplica(Math.min(500, seeds)) };

  for (const mode of ['random', 'steady', 'quiet', 'farming']) {
    const runs = [];
    for (let s = 0; s < seeds; s++) runs.push(runYear({ mode, seed: s }));
    out.modes[mode] = summarise(runs);
    console.log(`mode ${mode}: done (${seeds} seeds)`);
  }
  const ablations = [
    ['steady_naiveGrouping', { mode: 'steady', grouping: 'naive' }],
    ['random_naiveGrouping', { mode: 'random', grouping: 'naive' }],
    ['farming_smartRotation', { mode: 'farming', smartFarming: true }],
    ['farming_noDiminishing', { mode: 'farming', noDiminishing: true }],
    ['steady_noCivicGate', { mode: 'steady', noCivicGate: true }],
    ['farming_noCivicGate', { mode: 'farming', noCivicGate: true }],
    ['steady_grace0', { mode: 'steady', graceWeeks: 0 }],
    ['steady_grace4', { mode: 'steady', graceWeeks: 4 }],
    ['steady_greedySpend', { mode: 'steady', spendPolicy: 'greedy' }],
    ['steady_saveAll', { mode: 'steady', spendPolicy: 'save' }],
    ['random_saveAll', { mode: 'random', spendPolicy: 'save' }],
    ['steady_saverMajor', { mode: 'steady', spendPolicy: 'saverMajor' }],
    ['steady_awardScale1.5', { mode: 'steady', awardScale: 1.5 }],
    ['steady_awardScale2', { mode: 'steady', awardScale: 2 }],
    ['steady_milestoneAwards', { mode: 'steady', milestoneAwards: true }],
    ['steady_allSmallBundles', { mode: 'steady', bundleSizes: 'small' }],
    ['steady_allMediumBundles', { mode: 'steady', bundleSizes: 'medium' }],
    // Proposal-only 1-medium variant (rec. 6), paired seeds: compare
    // against the same-seed mixed baseline (main modes / smart farming
    // ablation, original allocator both sides), not the all-small /
    // all-medium ablations above, whose seed hash differs.
    ['steady_oneMediumBundle', { mode: 'steady', oneMediumBundle: true }],
    ['random_oneMediumBundle', { mode: 'random', oneMediumBundle: true }],
    ['quiet_oneMediumBundle', { mode: 'quiet', oneMediumBundle: true }],
    ['farming_smart_oneMediumBundle', { mode: 'farming', smartFarming: true, oneMediumBundle: true }],
    // Proposal-only review-base variant (rec. 2/5), paired seeds: compare
    // against the same-seed baseline (main modes / smart farming
    // ablation); reviewBase15 is excluded from the seed hash.
    ['steady_reviewBase15', { mode: 'steady', reviewBase15: true }],
    ['random_reviewBase15', { mode: 'random', reviewBase15: true }],
    ['quiet_reviewBase15', { mode: 'quiet', reviewBase15: true }],
    ['farming_reviewBase15', { mode: 'farming', reviewBase15: true }],
    ['farming_smart_reviewBase15', { mode: 'farming', smartFarming: true, reviewBase15: true }],
    // Proposal-only catalogue-depth variant (rec. 3), paired seeds:
    // compare against the same-seed deep-catalogue baseline (main
    // modes / smart farming ablation); catalogueDepth is excluded
    // from the seed hash. Spend RNG draws can diverge once balances
    // and affordable tiers differ, as with the defences.
    ['steady_catalogueDepth', { mode: 'steady', catalogueDepth: true }],
    ['random_catalogueDepth', { mode: 'random', catalogueDepth: true }],
    ['quiet_catalogueDepth', { mode: 'quiet', catalogueDepth: true }],
    ['farming_smart_catalogueDepth', { mode: 'farming', smartFarming: true, catalogueDepth: true }],
    // Proposal-only earmarked landmark fund (rec. 2/8), paired seeds:
    // fund alone vs the deep-catalogue baseline, and catalogue + fund
    // vs the catalogue-only ablations above; landmarkFund is excluded
    // from the seed hash. Spend RNG draws can diverge once free
    // balances differ, as with the other variants.
    ['steady_landmarkFund', { mode: 'steady', landmarkFund: true }],
    ['random_landmarkFund', { mode: 'random', landmarkFund: true }],
    ['quiet_landmarkFund', { mode: 'quiet', landmarkFund: true }],
    ['farming_smart_landmarkFund', { mode: 'farming', smartFarming: true, landmarkFund: true }],
    ['steady_catalogueDepth_landmarkFund', { mode: 'steady', catalogueDepth: true, landmarkFund: true }],
    ['random_catalogueDepth_landmarkFund', { mode: 'random', catalogueDepth: true, landmarkFund: true }],
    ['quiet_catalogueDepth_landmarkFund', { mode: 'quiet', catalogueDepth: true, landmarkFund: true }],
    ['farming_smart_catalogueDepth_landmarkFund', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true }],
    // Proposal-only repeatable medium lines (iteration 14 fix #2),
    // paired seeds: catalogue + repeatable vs the catalogue-only
    // ablations above, and catalogue + fund + repeatable vs catalogue
    // + fund (does the line restore breadth/majors or cannibalise the
    // fund's landmark?); repeatableMedium is excluded from the seed
    // hash. Spend RNG draws can diverge once affordable options
    // differ, as with the other variants.
    ['steady_catalogueDepth_repeatableMedium', { mode: 'steady', catalogueDepth: true, repeatableMedium: true }],
    ['random_catalogueDepth_repeatableMedium', { mode: 'random', catalogueDepth: true, repeatableMedium: true }],
    ['quiet_catalogueDepth_repeatableMedium', { mode: 'quiet', catalogueDepth: true, repeatableMedium: true }],
    ['farming_smart_catalogueDepth_repeatableMedium', { mode: 'farming', smartFarming: true, catalogueDepth: true, repeatableMedium: true }],
    ['steady_catalogueDepth_landmarkFund_repeatableMedium', { mode: 'steady', catalogueDepth: true, landmarkFund: true, repeatableMedium: true }],
    ['random_catalogueDepth_landmarkFund_repeatableMedium', { mode: 'random', catalogueDepth: true, landmarkFund: true, repeatableMedium: true }],
    ['quiet_catalogueDepth_landmarkFund_repeatableMedium', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, repeatableMedium: true }],
    ['farming_smart_catalogueDepth_landmarkFund_repeatableMedium', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, repeatableMedium: true }],
    // Proposal-only same-gathering décor/seasonal (iteration 14 fix
    // #3), paired seeds: catalogue + same-gathering vs the
    // catalogue-only ablations above, and catalogue + fund +
    // same-gathering vs catalogue + fund (do extras restore the
    // décor/seasonal the one-choice gathering cannibalises, or drain
    // the free Timber that tops the fund up?);
    // sameGatheringDecorSeasonal is excluded from the seed hash.
    // Spend RNG draws can diverge once balances differ, as with the
    // other variants. Gated-repeatable combinations were measured
    // paired in iteration 17 (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_sameGathering', { mode: 'steady', catalogueDepth: true, sameGatheringDecorSeasonal: true }],
    ['random_catalogueDepth_sameGathering', { mode: 'random', catalogueDepth: true, sameGatheringDecorSeasonal: true }],
    ['quiet_catalogueDepth_sameGathering', { mode: 'quiet', catalogueDepth: true, sameGatheringDecorSeasonal: true }],
    ['farming_smart_catalogueDepth_sameGathering', { mode: 'farming', smartFarming: true, catalogueDepth: true, sameGatheringDecorSeasonal: true }],
    ['steady_catalogueDepth_landmarkFund_sameGathering', { mode: 'steady', catalogueDepth: true, landmarkFund: true, sameGatheringDecorSeasonal: true }],
    ['random_catalogueDepth_landmarkFund_sameGathering', { mode: 'random', catalogueDepth: true, landmarkFund: true, sameGatheringDecorSeasonal: true }],
    ['quiet_catalogueDepth_landmarkFund_sameGathering', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, sameGatheringDecorSeasonal: true }],
    ['farming_smart_catalogueDepth_landmarkFund_sameGathering', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, sameGatheringDecorSeasonal: true }],
    // Proposal-only fund refinements (iteration 18), paired seeds:
    // catalogue + fund + release valve, and catalogue + fund at the
    // gathering-set every-6th rate, vs the catalogue + fund
    // ablations above; both refinements are excluded from the seed
    // hash. The every-3rd rate and sensitivities were measured
    // paired in iteration 18 (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true }],
    ['random_catalogueDepth_landmarkFund_releaseValve', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true }],
    ['steady_catalogueDepth_landmarkFundRate6', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundEvery: 6 }],
    ['random_catalogueDepth_landmarkFundRate6', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundEvery: 6 }],
    ['quiet_catalogueDepth_landmarkFundRate6', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundEvery: 6 }],
    ['farming_smart_catalogueDepth_landmarkFundRate6', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundEvery: 6 }],
    // Proposal-only fund refinement (iteration 19), paired seeds:
    // catalogue + fund + free-Timber reserve floor 300 (the declared
    // menu's middle, one medium build protected), and the same floor
    // composed with the release valve, vs the catalogue + fund /
    // catalogue + fund + release ablations above;
    // landmarkFundReserveFloor is excluded from the seed hash. The
    // 150/450 floors and the defer sensitivity were measured paired
    // in iteration 19 (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_landmarkFund_reserveFloor300', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300 }],
    ['random_catalogueDepth_landmarkFund_reserveFloor300', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300 }],
    ['quiet_catalogueDepth_landmarkFund_reserveFloor300', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300 }],
    ['farming_smart_catalogueDepth_landmarkFund_reserveFloor300', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300 }],
    ['steady_catalogueDepth_landmarkFund_reserveFloor300_releaseValve', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300, landmarkFundReleaseValve: true }],
    ['random_catalogueDepth_landmarkFund_reserveFloor300_releaseValve', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300, landmarkFundReleaseValve: true }],
    ['quiet_catalogueDepth_landmarkFund_reserveFloor300_releaseValve', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300, landmarkFundReleaseValve: true }],
    ['farming_smart_catalogueDepth_landmarkFund_reserveFloor300_releaseValve', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReserveFloor: 300, landmarkFundReleaseValve: true }],
    // Proposal-only pace-review responses (iteration 20), paired
    // seeds: catalogue + fund + pace review answering partial-half
    // or rate-down instead of the full release, vs the catalogue +
    // fund / catalogue + fund + release ablations above;
    // landmarkFundPaceReviewMode is excluded from the seed hash.
    // Rate-up, partial-no-pause and partial+rate-down sensitivities
    // were measured paired in iteration 20 (LEARNINGS.md), not as
    // ablations.
    ['steady_catalogueDepth_landmarkFund_pacePartialHalf', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'partial-half' }],
    ['random_catalogueDepth_landmarkFund_pacePartialHalf', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'partial-half' }],
    ['quiet_catalogueDepth_landmarkFund_pacePartialHalf', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'partial-half' }],
    ['farming_smart_catalogueDepth_landmarkFund_pacePartialHalf', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'partial-half' }],
    ['steady_catalogueDepth_landmarkFund_paceRateDown', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'rate-down' }],
    ['random_catalogueDepth_landmarkFund_paceRateDown', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'rate-down' }],
    ['quiet_catalogueDepth_landmarkFund_paceRateDown', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'rate-down' }],
    ['farming_smart_catalogueDepth_landmarkFund_paceRateDown', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, landmarkFundPaceReviewMode: 'rate-down' }],
    // Proposal-only era-2 catalogue (iteration 23), paired seeds:
    // catalogue + fund + release valve + era 2 (unlock at first
    // landmark, mirror prices) vs the releaseValve ablations above;
    // era2Catalogue is excluded from the seed hash. Unlock-timing
    // and premium-price sensitivities were measured paired in
    // iteration 23 (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true }],
    // Proposal-only premium-target pace review (iteration 24),
    // paired seeds: catalogue + fund + valve + era 2 at full premium
    // prices with the threshold rescaled to a quarter of the current
    // target (900 only while the target is a premium landmark, 600
    // otherwise) vs the era-2 mirror ablation above;
    // landmarkFundReleaseBelowMode is excluded from the seed hash.
    // The declared-target (era2-first/immediate) sensitivities were
    // measured paired in iteration 24 (LEARNINGS.md), not as
    // ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2Premium_targetQuarter', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundReleaseBelowMode: 'target-quarter' }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2Premium_targetQuarter', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundReleaseBelowMode: 'target-quarter' }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2Premium_targetQuarter', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundReleaseBelowMode: 'target-quarter' }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2Premium_targetQuarter', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundReleaseBelowMode: 'target-quarter' }],
    // Proposal-only per-target review week (iteration 25), paired
    // seeds: as the target-quarter ablations above, but the review
    // week scales with the target's price too (39wk/900 while the
    // target is a premium landmark, 26wk/600 otherwise) vs the
    // era-2 mirror ablation above; landmarkFundPerTargetReviewWeek
    // is excluded from the seed hash. Declared-target sensitivities
    // were measured paired in iteration 25 (LEARNINGS.md), not as
    // ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2Premium_perTargetReviewWeek', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundPerTargetReviewWeek: true }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2Premium_perTargetReviewWeek', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundPerTargetReviewWeek: true }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2Premium_perTargetReviewWeek', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundPerTargetReviewWeek: true }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2Premium_perTargetReviewWeek', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Premium: true, landmarkFundPerTargetReviewWeek: true }],
    // Sensitivity-only mid-cycle rename to a premium target
    // (iteration 26), paired seeds: catalogue + fund + era 2
    // immediate at landmark-only premium, era1-first naming, the
    // fund renamed at week 14 to a 3,600 premium landmark (guard
    // resets, literal reading), valve fixed vs per-target review
    // week; the rename knobs are excluded from the seed hash.
    // Strict / rate-down / no-rename controls and the
    // guard-preserved sensitivity were measured paired in
    // iteration 26 (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14 }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14 }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14 }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14 }],
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14_perTargetReviewWeek', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14, landmarkFundPerTargetReviewWeek: true }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14_perTargetReviewWeek', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14, landmarkFundPerTargetReviewWeek: true }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14_perTargetReviewWeek', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14, landmarkFundPerTargetReviewWeek: true }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2PremiumLandmarkOnly_renamePremiumWk14_perTargetReviewWeek', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, landmarkFundTargetPreference: 'era1-first', landmarkFundRenameToPremiumWeek: 14, landmarkFundPerTargetReviewWeek: true }],
    // Proposal-only era-3 catalogue (iteration 27), paired seeds:
    // catalogue + fund + release valve + era 2 + era 3 (unlock at
    // the first era-2 landmark, mirror prices) vs the era-2
    // ablations above; era3Catalogue is excluded from the seed
    // hash. Unlock-timing sensitivities were measured paired in
    // iteration 27 (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2_era3', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era3Catalogue: true }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2_era3', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era3Catalogue: true }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2_era3', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era3Catalogue: true }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2_era3', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, era3Catalogue: true }],
    // Proposal-only repeatable next-landmark sink (iteration 28),
    // paired seeds: catalogue + fund + release valve + era 2 +
    // repeatable sink (unlock at the last available finite
    // landmark, mirror price) vs the era-2 / era-3 ablations
    // above; repeatableLandmark is excluded from the seed hash.
    // The catalogue-exhausted sensitivity and the era-3+repeatable
    // composition were measured paired in iteration 28
    // (LEARNINGS.md), not as ablations.
    ['steady_catalogueDepth_landmarkFund_releaseValve_era2_repeatableLandmark', { mode: 'steady', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, repeatableLandmark: true }],
    ['random_catalogueDepth_landmarkFund_releaseValve_era2_repeatableLandmark', { mode: 'random', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, repeatableLandmark: true }],
    ['quiet_catalogueDepth_landmarkFund_releaseValve_era2_repeatableLandmark', { mode: 'quiet', catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, repeatableLandmark: true }],
    ['farming_smart_catalogueDepth_landmarkFund_releaseValve_era2_repeatableLandmark', { mode: 'farming', smartFarming: true, catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true, era2Catalogue: true, repeatableLandmark: true }],
    ['steady_civicBoost', { mode: 'steady', civicBoost: 0.25 }],
    ['steady_contribBoost', { mode: 'steady', contribBoost: true }],
    ['random_contribBoost', { mode: 'random', contribBoost: true }],
    // Proposal-only defences (rec. 7), paired seeds AND paired allocator
    // (plannedAllocation on both sides — see formCuratedOrder comment).
    // Decomposition on steady (honest cost) and smart farming (exploit
    // benefit); combined only on random/quiet.
    ['steady_pairedBaseline', { mode: 'steady', plannedAllocation: true }],
    ['random_pairedBaseline', { mode: 'random', plannedAllocation: true }],
    ['quiet_pairedBaseline', { mode: 'quiet', plannedAllocation: true }],
    ['farming_smart_pairedBaseline', { mode: 'farming', smartFarming: true, plannedAllocation: true }],
    ['steady_defenceCreditCap', { mode: 'steady', bundleCreditCap: true }],
    ['steady_defenceDistinctCivic', { mode: 'steady', distinctMediumCivic: true }],
    ['steady_defencesBoth', { mode: 'steady', bundleCreditCap: true, distinctMediumCivic: true }],
    ['random_defencesBoth', { mode: 'random', bundleCreditCap: true, distinctMediumCivic: true }],
    ['quiet_defencesBoth', { mode: 'quiet', bundleCreditCap: true, distinctMediumCivic: true }],
    ['farming_smart_defenceCreditCap', { mode: 'farming', smartFarming: true, bundleCreditCap: true }],
    ['farming_smart_defenceDistinctCivic', { mode: 'farming', smartFarming: true, distinctMediumCivic: true }],
    ['farming_smart_defencesBoth', { mode: 'farming', smartFarming: true, bundleCreditCap: true, distinctMediumCivic: true }],
  ];
  for (const [name, opts] of ablations) {
    const runs = [];
    for (let s = 0; s < ablSeeds; s++) runs.push(runYear({ seed: s, ...opts }));
    out.ablations[name] = summarise(runs);
    console.log(`ablation ${name}: done (${ablSeeds} seeds)`);
  }

  const file = path.join(__dirname, 'balance-results.json');
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`wrote ${file}`);

  // Compact human summary
  for (const [mode, m] of Object.entries(out.modes)) {
    console.log(`\n== ${mode} ==`);
    console.log(`Renown founder/wk mean ${m.renown.founderWeeklyAll.mean} (active wks ${m.renown.founderWeeklyActive.mean}), lifetime52 p50 ${m.renown.founderLifetime52.p50}, level52 p50 ${m.renown.levelAtW52.p50}, cap-hit ${m.renown.capHitPctResidentWeeks}%`);
    console.log(`Timber/wk mean ${m.timber.earnedPerWeek.mean}, zero weeks ${m.timber.zeroEarnWeeksPct}%, max-faucet weeks ${m.timber.maxFaucetWeeksPct}%, bundles complete ${m.timber.bundlesCompletePct}%, end balance p50 ${m.timber.endBalance.p50}`);
    console.log(`Monument tier52 mean ${m.monument.tierIndex52.mean} dist ${JSON.stringify(m.monument.tierAt52Pct)}`);
    console.log(`Newcomer wk40 start p50 L${m.newcomers.byJoinWeek[40].startLevel.p50} / ${m.newcomers.byJoinWeek[40].startRenown.p50} Renown, leapfrog-any ${m.newcomers.byJoinWeek[40].leapfrogAnyPct}%`);
  }
  for (const [mode, m] of Object.entries(out.simulationReplica)) {
    console.log(`simReplica ${mode}: timber/wk ${m.timberEarnedPerWeek.mean}, balance52 mean ${m.timberBalance52.mean}, bundles/yr ${m.bundlesPerYear.mean}, crown ${m.crownPct}%, renown p50 ${m.residentRenown52.p50}`);
  }
  for (const [name, m] of Object.entries(out.ablations)) {
    console.log(`abl ${name}: timber/wk ${m.timber.earnedPerWeek.mean}, bundles ${m.timber.bundlesCompletePct}%, zero-wks ${m.timber.zeroEarnWeeksPct}%, endBal p50 ${m.timber.endBalance.p50}, farmer/wk ${m.farming.farmerWeeklyRenown.mean}, farmer cap-hit ${m.farming.farmerCapHitPct}%, maxCredit/wk ${m.timber.bundleCredit.maxPerResidentWeek.mean}, firstTwoCreditShare ${m.timber.bundleCredit.firstTwoCreditSharePct}%`);
  }
}
if (require.main === module) main();
module.exports = { runYear, summarise, deterministic, simReplica, formCurated, CATALOGUE, SEASONAL_PROJECTS, LANDMARK_FUND_EVERY, LANDMARK_FUND_RATES, LANDMARK_FUND_RELEASE_WEEK, LANDMARK_FUND_RELEASE_BELOW, LANDMARK_FUND_RELEASE_BELOW_MODES, paceReviewThreshold, paceReviewSchedule, LANDMARK_FUND_TARGET_PREFERENCES, renameGuardAges, LANDMARK_FUND_RESERVE_FLOORS, LANDMARK_FUND_PACE_REVIEW_MODES, partialHalfRelease, revotedRate, LANDMARK_FUND_PACE_BAND_AUTO_BELOW, LANDMARK_FUND_PACE_BAND_VOTE_UP_TO, LANDMARK_FUND_PACE_BAND_SECOND_CHECK_WEEK, LANDMARK_FUND_PACE_BAND_SECOND_CHECK_BELOW, LANDMARK_FUND_PACE_BAND_VOTES, paceBandZone, paceBandVoteCoin, REPEATABLE_MEDIUM_PROJECTS, REPEATABLE_MEDIUM_PER_YEAR, REPEATABLE_MEDIUM_COST, SAME_GATHERING_EXTRA_BUY_P, ERA2_CATALOGUE, ERA2_UNLOCKS, ERA2_PREMIUM_COSTS, ERA3_CATALOGUE, ERA3_UNLOCKS, ERA3_DELAY_WEEKS, REPEATABLE_LANDMARK, REPEATABLE_LANDMARK_BRANCHES, REPEATABLE_LANDMARK_UNLOCKS, REPEATABLE_LANDMARK_PRICES, REPEATABLE_LANDMARK_ESCALATION, REPEATABLE_LANDMARK_ESCALATION_CEILING, REPEATABLE_LANDMARK_CHEAP_CAP_PER_YEAR, REPEATABLE_LANDMARK_OVERFLOW_COST, repeatableLandmarkCycleCost };
