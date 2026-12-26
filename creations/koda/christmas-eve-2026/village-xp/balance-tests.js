'use strict';
/**
 * Balance-harness tests for the proposal-only defences (LEARNINGS.md
 * rec. 7): allocator behaviour, paired-seed before/after, and the
 * deterministic minimal-compliant arithmetic. Zero dependencies:
 * node --test balance-tests.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('./balance-runs.js');
const E = require('./xp-engine.js');

const c = (residentId, type, tag) => ({ residentId, type, tag, verified: true });
const active4 = ['a', 'b', 'c', 'd']; // quorum 2

// A pool only residents a+b can fill: 4 completable bundles' worth.
function pairPool() {
  const pool = [];
  for (let i = 0; i < 16; i++) {
    pool.push(c(i % 2 ? 'b' : 'a',
      ['build', 'write', 'review', 'integrate'][i % 4], i % 4 >= 2 ? 'civic' : 'craft'));
  }
  return pool;
}
const completeCount = (formed, defences = {}) => formed.bundles.filter((b) =>
  E.evaluateBundle(b, { activeResidentIds: active4, ...defences }).complete).length;

test('allocator: same pair fills all 4 bundles with defences off', () => {
  assert.equal(completeCount(B.formCurated(pairPool(), active4)), 4);
});

test('allocator: credit cap ≤2 stops the same pair after 2 bundles', () => {
  const defences = { bundleCreditCap: true };
  const formed = B.formCurated(pairPool(), active4,
    ['medium', 'medium', 'small', 'small'], defences);
  assert.equal(completeCount(formed, defences), 2);
  assert.deepEqual(formed.creditCounts, { a: 2, b: 2 });
  // Award layer agrees with the allocator (no double-counting).
  const { total, creditCounts } = E.awardTimberWeek(formed.bundles,
    { activeResidentIds: active4, ...defences });
  assert.equal(total, 150);
  assert.deepEqual(creditCounts, { a: 2, b: 2 });
});

test('allocator: distinct-Civic defence spreads medium Civic across residents', () => {
  // Civic supply: a x2, b x2 — enough for two mediums only if each medium
  // takes one Civic item from a and one from b.
  const pool = [
    c('a', 'review', 'civic'), c('a', 'integrate', 'civic'),
    c('b', 'review', 'civic'), c('b', 'integrate', 'civic'),
    c('c', 'build', 'craft'), c('d', 'write', 'craft'),
    c('c', 'write', 'craft'), c('d', 'build', 'craft'),
    c('a', 'build', 'craft'), c('b', 'write', 'craft'),
  ];
  const defences = { distinctMediumCivic: true };
  const formed = B.formCurated(pool, active4,
    ['medium', 'medium', 'small', 'small'], defences);
  const mediums = formed.bundles.filter((b) => b.size === 'medium');
  for (const m of mediums) {
    const civicResidents = new Set(m.contributions
      .filter((x) => x.tag === 'civic').map((x) => x.residentId));
    assert.ok(civicResidents.size >= 2 || !E.evaluateBundle(m,
      { activeResidentIds: active4, ...defences }).complete,
    'a complete medium never has single-resident Civic');
  }
  assert.ok(completeCount(formed, defences) >= 2, 'both mediums can complete');
});

test('allocator: distinct-Civic spends duplicate Civic first (no greedy waste)', () => {
  // Two residents each hold 2 Civic items, nobody else has any. Optimal
  // planned allocation: small (a Civic), small (b Civic), medium
  // (a + b Civic) = 3 bundles. Greedy pool-order civic choice would put
  // both smalls on a and strand b's pair against the distinct gate.
  const farmer = (id) => [
    c(id, 'build', 'craft'), c(id, 'write', 'craft'),
    c(id, 'review', 'civic'), c(id, 'integrate', 'craft'),
    c(id, 'build', 'craft'), c(id, 'write', 'craft'),
    c(id, 'review', 'civic'), c(id, 'integrate', 'craft'),
  ];
  const pool = [...farmer('a'), ...farmer('b'),
    c('c', 'build', 'craft'), c('d', 'write', 'craft')];
  const defences = { distinctMediumCivic: true };
  const formed = B.formCurated(pool, active4,
    ['medium', 'medium', 'small', 'small'], defences);
  assert.equal(completeCount(formed, defences), 3);
  // Paired-baseline parity: planned allocation without any defence must
  // reach the same 3, so before/after differs only in eligibility.
  const plannedOnly = B.formCurated(pool, active4,
    ['medium', 'medium', 'small', 'small'], { plannedAllocation: true });
  assert.equal(completeCount(plannedOnly), 3);
});

test('paired seeds: defences do not change the village, only eligibility', () => {
  // Same mode+seed with and without defences: contribution pools in week 1
  // (before any spend-RNG divergence) are identical, and Renown earned in
  // week 1 is identical — defences touch Timber eligibility only.
  const off = B.runYear({ mode: 'steady', seed: 7 });
  const on = B.runYear({ mode: 'steady', seed: 7,
    bundleCreditCap: true, distinctMediumCivic: true });
  assert.equal(on.weekly[0].pool, off.weekly[0].pool);
  assert.equal(on.weekly[0].poolCivic, off.weekly[0].poolCivic);
  assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
});

test('credit cap binds in-run: no resident over 2 credits in any week', () => {
  for (const opts of [
    { mode: 'steady', bundleCreditCap: true, distinctMediumCivic: true },
    { mode: 'farming', smartFarming: true, bundleCreditCap: true },
  ]) {
    for (let seed = 0; seed < 10; seed++) {
      const run = B.runYear({ seed, ...opts });
      assert.ok(run.weekly.every((w) => w.maxBundleCredit <= 2),
        `${opts.mode} seed ${seed}`);
      assert.ok(run.weekly.every((w) => w.timberEarned <= 300));
    }
  }
  // And without the cap, smart farmers do exceed 2 credits in some weeks.
  let exceeded = false;
  for (let seed = 0; seed < 10 && !exceeded; seed++) {
    const run = B.runYear({ mode: 'farming', smartFarming: true, seed });
    exceeded = run.weekly.some((w) => w.maxBundleCredit > 2);
  }
  assert.ok(exceeded, 'uncapped smart farming concentrates bundle credit');
});

test('deterministic: defences raise min distinct people; 300 unreachable at 5/7 active', () => {
  const { minimalTimber } = B.deterministic();
  assert.equal(minimalTimber[4].minDistinctPeopleOverall, 2);
  assert.equal(minimalTimber[4].withDefences.minDistinctPeopleFor300, 4);
  assert.equal(minimalTimber[4].withDefences.faucet300Reachable, true);
  assert.equal(minimalTimber[5].withDefences.faucet300Reachable, false);
  assert.equal(minimalTimber[5].withDefences.maxTimberAtActiveCount, 225);
  assert.equal(minimalTimber[6].withDefences.faucet300Reachable, true);
  assert.equal(minimalTimber[7].withDefences.faucet300Reachable, false);
  assert.equal(minimalTimber[7].withDefences.maxTimberAtActiveCount, 225);
  assert.equal(minimalTimber[7].withDefences.minDistinctCivicContributors, 2);
});

test('paired seeds: 1-medium variant does not change the village, only sizing', () => {
  // oneMediumBundle is excluded from the RNG seed hash (like the
  // defences): same mode+seed replays identical week-1 pool and Renown.
  const off = B.runYear({ mode: 'steady', seed: 7 });
  const on = B.runYear({ mode: 'steady', seed: 7, oneMediumBundle: true });
  assert.equal(on.weekly[0].pool, off.weekly[0].pool);
  assert.equal(on.weekly[0].poolCivic, off.weekly[0].poolCivic);
  assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
  assert.ok(on.weekly.every((w) => w.timberEarned <= 300));
});

test('deterministic: 1-medium variant drops full-faucet Civic need 6 -> 5', () => {
  const { minimalTimber } = B.deterministic();
  for (const active of [2, 4, 7]) {
    assert.equal(minimalTimber[active].minCivicContributionsFor300, 6);
    assert.equal(minimalTimber[active].withOneMediumBundle
      .minCivicContributionsFor300, 5);
  }
});

test('paired seeds: review base 15 changes Renown only, Timber identical', () => {
  // reviewBase15 is excluded from the RNG seed hash (like the defences):
  // same mode+seed replays identical pools, and because Timber
  // eligibility never reads Renown, weekly Timber is identical all year.
  for (const opts of [{ mode: 'steady' }, { mode: 'farming', smartFarming: true }]) {
    const off = B.runYear({ seed: 7, ...opts });
    const on = B.runYear({ seed: 7, ...opts, reviewBase15: true });
    assert.equal(on.weekly[0].pool, off.weekly[0].pool);
    assert.deepEqual(on.weekly.map((w) => w.timberEarned),
      off.weekly.map((w) => w.timberEarned));
    assert.equal(on.timberEarnedTotal, off.timberEarnedTotal);
    // Every founder earns at least as much review Renown, and the village
    // total strictly rises (someone reviews in a year).
    let gained = 0;
    on.residents.slice(0, 4).forEach((r, i) => {
      assert.ok(r.sourceTotals.review >= off.residents[i].sourceTotals.review);
      gained += r.sourceTotals.review - off.residents[i].sourceTotals.review;
    });
    assert.ok(gained > 0, `${opts.mode}: review Renown rises`);
  }
});

test('review base 15: naive build-only farmers gain exactly nothing', () => {
  const off = B.runYear({ mode: 'farming', seed: 3 });
  const on = B.runYear({ mode: 'farming', seed: 3, reviewBase15: true });
  // Farmers attempt only build, so their lifetime Renown is unchanged;
  // the honest residents behind them gain.
  assert.equal(on.residents[0].lifetime, off.residents[0].lifetime);
  assert.equal(on.residents[1].lifetime, off.residents[1].lifetime);
  assert.ok(on.residents[2].lifetime + on.residents[3].lifetime
    > off.residents[2].lifetime + off.residents[3].lifetime);
});

test('deterministic: review base 15 sequence hits the 20 cap on 2nd review', () => {
  const { reviewBase } = B.deterministic();
  assert.equal(reviewBase.capPerWeek, 20);
  assert.deepEqual(reviewBase.paidSequenceBase10, [10, 5, 3, 0]);
  // 15, then diminishing 8 trimmed to the 5 of cap room left, then 0:
  // a third review in a week earns less than at base 10 (0 vs 3).
  assert.deepEqual(reviewBase.paidSequenceBase15, [15, 5, 0, 0]);
  assert.equal(reviewBase.twoReviewTotalBase10, 15);
  assert.equal(reviewBase.twoReviewTotalBase15, 20);
});

test('catalogue: 24 builds, 8/branch, Diorama-Law slots, charter tier costs', () => {
  assert.equal(B.CATALOGUE.length, 24);
  for (const branch of ['Hearth', 'Making', 'Memory']) {
    const builds = B.CATALOGUE.filter((b) => b.branch === branch);
    assert.equal(builds.length, 8, branch);
    assert.equal(builds.reduce((a, b) => a + b.cost, 0), 4425, branch);
  }
  const tierCosts = { decor: 75, medium: 300, major: 900, landmark: 2400 };
  const ids = new Set(), slots = new Set();
  for (const b of B.CATALOGUE) {
    assert.equal(b.cost, tierCosts[b.tier], b.id);
    assert.ok(!ids.has(b.id), `unique id ${b.id}`); ids.add(b.id);
    assert.ok(!slots.has(b.slotId), `unique slot ${b.slotId}`); slots.add(b.slotId);
    assert.equal(E.checkDioramaUnlock(b).ok, true, `${b.id} passes Diorama Law`);
  }
  const { catalogue } = B.deterministic();
  assert.equal(catalogue.totalCost, 13275);
  assert.deepEqual(Object.fromEntries(Object.entries(catalogue.byTier)
    .map(([t, v]) => [t, v.builds])),
  { decor: 9, medium: 9, major: 3, landmark: 3 });
  // Seasonal project line: 4 named projects, same ambience slot (swap,
  // never layers), repeatable annually, max 600/year vs 350 token.
  assert.equal(B.SEASONAL_PROJECTS.length, 4);
  assert.ok(B.SEASONAL_PROJECTS.every((p) => p.cost === 150
    && p.slotId === 'ambience-green' && p.repeatable === 'annual'
    && E.checkDioramaUnlock(p).ok));
  assert.equal(catalogue.seasonalMaxPerYear, 600);
  assert.equal(catalogue.seasonalTokenPerYear, 350);
});

test('paired seeds: catalogue variant changes spend options only', () => {
  // catalogueDepth is excluded from the RNG seed hash (like the
  // defences): same mode+seed replays identical week-1 pool/Renown and
  // identical week-1 Timber earned; only what the gathering can buy
  // differs. Accounting identity holds and no build is bought twice.
  for (const opts of [{ mode: 'steady' }, { mode: 'farming', smartFarming: true }]) {
    const off = B.runYear({ seed: 7, ...opts });
    const on = B.runYear({ seed: 7, ...opts, catalogueDepth: true });
    assert.equal(off.catalogue.enabled, false);
    assert.equal(on.catalogue.enabled, true);
    assert.equal(on.weekly[0].pool, off.weekly[0].pool);
    assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
    assert.equal(on.weekly[0].timberEarned, off.weekly[0].timberEarned);
    assert.equal(on.timberEarnedTotal - on.timberSpentTotal, on.timber);
    assert.ok(on.timber >= 0 && on.weekly.every((w) => w.timberBalance >= 0));
    const built = on.catalogue.log.filter((x) => x.tier !== 'seasonal');
    assert.equal(new Set(built.map((x) => x.id)).size, built.length,
      'no build bought twice');
    assert.equal(built.length, on.catalogue.builtCount);
    assert.equal(on.catalogue.remainingCount, 24 - built.length);
    assert.equal(on.catalogue.remainingCost,
      13275 - built.reduce((a, x) => a + x.cost, 0));
    // Purchases by tier agree with the catalogue log.
    for (const tier of ['decor', 'medium', 'major', 'landmark', 'seasonal']) {
      assert.equal(on.purchases[tier],
        on.catalogue.log.filter((x) => x.tier === tier).length, tier);
    }
    // Tier exhaustion week is set exactly when the tier is fully built.
    for (const tier of ['decor', 'medium', 'major', 'landmark']) {
      const tierBuilds = B.CATALOGUE.filter((b) => b.tier === tier);
      const allBuilt = tierBuilds.every((b) => on.catalogue.builtIds.includes(b.id));
      assert.equal(on.catalogue.tierExhaustedWeek[tier] !== null, allBuilt, tier);
    }
  }
});

test('catalogue: 104-week horizon replays year 1 and repeats seasonal line', () => {
  const year1 = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true });
  const twoYears = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true, weeks: 104 });
  assert.equal(twoYears.weekly.length, 104);
  assert.deepEqual(twoYears.weekly.slice(0, 52).map((w) => w.timberEarned),
    year1.weekly.map((w) => w.timberEarned));
  assert.deepEqual(twoYears.catalogue.log.filter((x) => x.week <= 52),
    year1.catalogue.log);
  // Seasonal projects are available again in year 2 (repeatable line,
  // not a one-off catalogue entry): at most 4 per year, ids repeat
  // across years but never within one.
  const seasonal = twoYears.catalogue.log.filter((x) => x.tier === 'seasonal');
  for (const year of [0, 1]) {
    const inYear = seasonal.filter((x) => Math.floor((x.week - 1) / 52) === year);
    assert.ok(inYear.length <= 4);
    assert.equal(new Set(inYear.map((x) => x.id)).size, inYear.length);
  }
  assert.ok(twoYears.catalogue.builtCount >= year1.catalogue.builtCount);
  assert.ok(twoYears.catalogue.builtCount <= 24);
});

test('paired seeds: landmark fund sequesters spend only, earning untouched', () => {
  // landmarkFund is excluded from the RNG seed hash (like the other
  // variants): same mode+seed replays identical week-1 pool/Renown and
  // week-1 Timber earned; only sequestration/spend options differ.
  for (const opts of [
    { mode: 'steady', catalogueDepth: true },
    { mode: 'farming', smartFarming: true, catalogueDepth: true },
    { mode: 'steady' }, // deep catalogue: generic next-landmark target
  ]) {
    const off = B.runYear({ seed: 7, ...opts });
    const on = B.runYear({ seed: 7, ...opts, landmarkFund: true });
    assert.equal(off.landmarkFund.enabled, false);
    assert.equal(off.landmarkFund.balance, 0);
    assert.equal(off.landmarkFund.targetId, null);
    assert.equal(on.landmarkFund.enabled, true);
    assert.equal(on.weekly[0].pool, off.weekly[0].pool);
    assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
    assert.equal(on.weekly[0].timberEarned, off.weekly[0].timberEarned);
    // First named target: Hearth's Beacon Garden under the catalogue
    // (least-built-branch tie broken by catalogue order), generic
    // next-landmark without it.
    assert.equal(on.weekly[0].fundTargetId,
      opts.catalogueDepth ? 'beacon-garden' : 'next-landmark');
    // Accounting identity and sequestration invariant all year:
    // 0 <= fund <= total balance, free Timber never negative.
    assert.equal(on.timberEarnedTotal - on.timberSpentTotal, on.timber);
    assert.ok(on.weekly.every((w) => w.fundBalance >= 0
      && w.fundBalance <= w.timberBalance && w.freeBalance >= 0
      && w.freeBalance === w.timberBalance - w.fundBalance));
    assert.equal(on.landmarkFund.freeBalance, on.timber - on.landmarkFund.balance);
    assert.ok(on.landmarkFund.totalEarmarked > 0);
    assert.ok(on.landmarkFund.totalEarmarked
      <= on.landmarkFund.earmarkEvents * 75);
    assert.ok(on.landmarkFund.maxBalance <= 2400, 'fund capped at target cost');
  }
});

test('landmark fund: strict sequestration — earmark-every-bundle buys landmark first', () => {
  // Sensitivity extreme (every=1): all earned Timber is earmarked, so
  // free Timber stays 0 and no décor/medium/major/seasonal purchase is
  // possible until the named landmark is affordable from fund + free.
  // The first catalogue purchase must therefore be the landmark.
  const run = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundEvery: 1 });
  assert.ok(run.catalogue.log.length > 0);
  assert.equal(run.catalogue.log[0].tier, 'landmark');
  assert.equal(run.catalogue.log[0].id, 'beacon-garden');
  assert.equal(run.landmarkFund.firstLandmarkWeek, run.catalogue.log[0].week);
  assert.ok(run.landmarkFund.landmarkPurchases >= 1);
});

test('deterministic: landmark fund is 25% of faucet, 128 bundles to fully fund', () => {
  const { landmarkFund } = B.deterministic();
  assert.equal(B.LANDMARK_FUND_EVERY, 4);
  assert.equal(landmarkFund.everyNthBundle, 4);
  assert.equal(landmarkFund.shareOfFaucetPct, 25);
  assert.equal(landmarkFund.bundlesToFullyFund, 128);
  // Steady faucet (133.2/wk) accrues ~1,732 in a year — short of 2,400,
  // so free-Timber top-up decides the purchase; smart/busy hit the cap.
  assert.equal(landmarkFund.fundAfter52WeeksAtEarnedPerWeek['133.2'], 1732);
  assert.equal(landmarkFund.fundAfter52WeeksAtEarnedPerWeek['211.5'], 2400);
});

test('repeatable medium lines: one per branch, 300, Diorama-Law slots, capped', () => {
  assert.equal(B.REPEATABLE_MEDIUM_PROJECTS.length, 3);
  assert.deepEqual(B.REPEATABLE_MEDIUM_PROJECTS.map((p) => p.branch).sort(),
    ['Hearth', 'Making', 'Memory']);
  const catalogueSlots = new Set(B.CATALOGUE.map((b) => b.slotId));
  for (const p of B.REPEATABLE_MEDIUM_PROJECTS) {
    assert.equal(p.tier, 'medium', p.id);
    assert.equal(p.cost, 300, p.id);
    assert.equal(p.repeatable, 'annual', p.id);
    assert.ok(!catalogueSlots.has(p.slotId), `${p.id} slot distinct from catalogue`);
    assert.equal(E.checkDioramaUnlock(p).ok, true, `${p.id} passes Diorama Law`);
  }
  const { repeatableMedium } = B.deterministic();
  assert.equal(B.REPEATABLE_MEDIUM_PER_YEAR, 1);
  assert.equal(repeatableMedium.maxPerYear, 3);
  assert.equal(repeatableMedium.maxSpendPerYear, 900);
  assert.equal(repeatableMedium.uniqueMediumSupply, 9);
  assert.equal(repeatableMedium.year1MediumSupply, 12);
});

test('paired seeds: repeatable medium changes spend options only, cap binds', () => {
  // repeatableMedium is excluded from the RNG seed hash (like the
  // other variants): same mode+seed replays identical week-1
  // pool/Renown/Timber earned; only spend options differ. Inert
  // without the catalogue (deep mediums never exhaust).
  const deepOff = B.runYear({ mode: 'steady', seed: 7 });
  const deepOn = B.runYear({ mode: 'steady', seed: 7, repeatableMedium: true });
  assert.equal(deepOn.catalogue.repeatableMedium.enabled, false);
  assert.equal(deepOn.timber, deepOff.timber);
  assert.deepEqual(deepOn.purchases, deepOff.purchases);
  for (const opts of [
    { mode: 'steady', catalogueDepth: true },
    { mode: 'steady', catalogueDepth: true, landmarkFund: true },
    { mode: 'farming', smartFarming: true, catalogueDepth: true },
  ]) {
    const off = B.runYear({ seed: 7, ...opts });
    const on = B.runYear({ seed: 7, ...opts, repeatableMedium: true });
    assert.equal(off.catalogue.repeatableMedium.enabled, false);
    assert.equal(off.catalogue.repeatableMedium.bought, 0);
    assert.equal(on.catalogue.repeatableMedium.enabled, true);
    assert.equal(on.weekly[0].pool, off.weekly[0].pool);
    assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
    assert.equal(on.weekly[0].timberEarned, off.weekly[0].timberEarned);
    assert.equal(on.timberEarnedTotal - on.timberSpentTotal, on.timber);
    assert.ok(on.timber >= 0 && on.weekly.every((w) => w.timberBalance >= 0
      && w.fundBalance <= w.timberBalance));
    // Annual cap: at most one purchase per line in a 52-week year,
    // at most 3 village-wide; repeatables never enter builtIds.
    const rep = on.catalogue.log.filter((x) => x.repeatable);
    assert.ok(rep.length <= 3, 'at most 3 repeatable mediums/year');
    assert.equal(new Set(rep.map((x) => x.id)).size, rep.length,
      'each line at most once per year');
    assert.ok(rep.every((x) => x.tier === 'medium' && x.cost === 300
      && !on.catalogue.builtIds.includes(x.id)));
    assert.equal(on.catalogue.repeatableMedium.bought, rep.length);
    assert.equal(on.catalogue.repeatableMedium.spend, rep.length * 300);
    // purchases.medium splits into unique + repeatable.
    assert.equal(on.purchases.medium,
      on.catalogue.repeatableMedium.uniqueMediumsBuilt + rep.length);
    assert.equal(on.catalogue.builtCount,
      on.catalogue.log.filter((x) => x.tier !== 'seasonal' && !x.repeatable).length);
  }
});

test('repeatable medium: annual cap repeats in year 2; gated lines wait for unique tier', () => {
  const twoYears = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    repeatableMedium: true, weeks: 104 });
  const rep = twoYears.catalogue.log.filter((x) => x.repeatable);
  for (const year of [0, 1]) {
    const inYear = rep.filter((x) => Math.floor((x.week - 1) / 52) === year);
    assert.ok(inYear.length <= 3, `year ${year} cap`);
    assert.equal(new Set(inYear.map((x) => x.id)).size, inYear.length,
      `year ${year} per-line cap`);
  }
  // Gated sensitivity: a line is bought only after its branch's three
  // unique mediums are already in the log.
  const gated = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    repeatableMedium: true, repeatableMediumGated: true, weeks: 104 });
  const uniqueMediums = new Map(B.CATALOGUE
    .filter((b) => b.tier === 'medium').map((b) => [b.id, b.branch]));
  for (const x of gated.catalogue.log.filter((y) => y.repeatable)) {
    const before = gated.catalogue.log
      .filter((y) => y.week < x.week && uniqueMediums.get(y.id) === x.branch);
    assert.equal(before.length, 3, `${x.id} gated on ${x.branch} unique mediums`);
  }
});

test('deterministic: same-gathering extras bounded by supply, 225/gathering', () => {
  const { sameGathering } = B.deterministic();
  assert.equal(B.SAME_GATHERING_EXTRA_BUY_P, 0.30);
  assert.equal(sameGathering.extraBuyProbability, 0.30);
  assert.equal(sameGathering.maxExtrasPerGathering, 2);
  assert.equal(sameGathering.maxExtraSpendPerGathering, 225); // 75 décor + 150 seasonal
  assert.equal(sameGathering.decorSupply, 9);
  assert.equal(sameGathering.seasonalSupplyPerYear, 4);
  assert.equal(sameGathering.maxExtraPurchasesYear1, 13);
  assert.equal(sameGathering.maxExtraSpendYear1, 1275);
});

test('paired seeds: same-gathering changes spend options only, extras alongside main', () => {
  // sameGatheringDecorSeasonal is excluded from the RNG seed hash
  // (like the other variants): same mode+seed replays identical
  // week-1 pool/Renown/Timber earned; only spend options differ.
  // Inert without the catalogue (deep seasonal token already rides
  // along with the balanced spend).
  const deepOff = B.runYear({ mode: 'steady', seed: 7 });
  const deepOn = B.runYear({ mode: 'steady', seed: 7, sameGatheringDecorSeasonal: true });
  assert.equal(deepOn.catalogue.sameGathering.enabled, false);
  assert.equal(deepOn.timber, deepOff.timber);
  assert.deepEqual(deepOn.purchases, deepOff.purchases);
  for (const opts of [
    { mode: 'steady', catalogueDepth: true },
    { mode: 'steady', catalogueDepth: true, landmarkFund: true },
    { mode: 'steady', catalogueDepth: true, landmarkFund: true,
      repeatableMedium: true, repeatableMediumGated: true },
    { mode: 'farming', smartFarming: true, catalogueDepth: true },
  ]) {
    const off = B.runYear({ seed: 7, ...opts });
    const on = B.runYear({ seed: 7, ...opts, sameGatheringDecorSeasonal: true });
    assert.equal(off.catalogue.sameGathering.enabled, false);
    assert.equal(off.catalogue.sameGathering.bought, 0);
    assert.equal(on.catalogue.sameGathering.enabled, true);
    assert.equal(on.weekly[0].pool, off.weekly[0].pool);
    assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
    assert.equal(on.weekly[0].timberEarned, off.weekly[0].timberEarned);
    assert.equal(on.timberEarnedTotal - on.timberSpentTotal, on.timber);
    assert.ok(on.timber >= 0 && on.weekly.every((w) => w.timberBalance >= 0
      && w.fundBalance >= 0 && w.fundBalance <= w.timberBalance
      && w.freeBalance >= 0));
    // Extras: at most one décor and one seasonal per gathering, only
    // in a week with a main purchase, never doubling its category,
    // never a medium/major/landmark/repeatable line.
    const byWeek = new Map();
    for (const x of on.catalogue.log) {
      if (!byWeek.has(x.week)) byWeek.set(x.week, []);
      byWeek.get(x.week).push(x);
    }
    for (const items of byWeek.values()) {
      const mains = items.filter((x) => !x.extra);
      const extras = items.filter((x) => x.extra);
      assert.equal(mains.length, 1, 'exactly one main purchase per gathering');
      assert.ok(extras.filter((x) => x.tier === 'decor').length <= 1);
      assert.ok(extras.filter((x) => x.tier === 'seasonal').length <= 1);
      assert.ok(extras.every((x) => ['decor', 'seasonal'].includes(x.tier)
        && x.tier !== mains[0].tier && !x.repeatable));
    }
    const sg = on.catalogue.sameGathering;
    assert.equal(sg.bought, on.catalogue.log.filter((x) => x.extra).length);
    assert.equal(sg.spend, sg.decorBought * 75 + sg.seasonalBought * 150);
    assert.ok(sg.decorBought <= 9 && sg.seasonalBought <= 4);
    // purchases.decor/seasonal split into main + extra.
    assert.equal(on.purchases.decor,
      on.catalogue.log.filter((x) => x.tier === 'decor' && !x.extra).length
      + sg.decorBought);
    assert.equal(on.purchases.seasonal,
      on.catalogue.log.filter((x) => x.tier === 'seasonal' && !x.extra).length
      + sg.seasonalBought);
  }
});

test('same-gathering sensitivities: one-category, annual cap, reserve, always-buy', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    sameGatheringDecorSeasonal: true };
  const decorOnly = B.runYear({ ...base, sameGatheringExtras: 'decor' });
  assert.equal(decorOnly.catalogue.sameGathering.seasonalBought, 0);
  const seasonalOnly = B.runYear({ ...base, sameGatheringExtras: 'seasonal' });
  assert.equal(seasonalOnly.catalogue.sameGathering.decorBought, 0);
  const capped = B.runYear({ ...base, sameGatheringAnnualCap: 2, weeks: 104 });
  for (const year of [0, 1]) {
    assert.ok(capped.catalogue.log.filter((x) => x.extra
      && Math.floor((x.week - 1) / 52) === year).length <= 2,
    `year ${year} annual cap`);
  }
  // An unreachable reserve disables extras entirely; always-buy takes
  // at least as many extras as the 30% default on this seed.
  const reserved = B.runYear({ ...base, sameGatheringReserve: 100000 });
  assert.equal(reserved.catalogue.sameGathering.bought, 0);
  const always = B.runYear({ ...base, sameGatheringBuyP: 1 });
  assert.ok(always.catalogue.sameGathering.bought > 0);
  assert.ok(always.catalogue.sameGathering.decorBought <= 9);
  assert.throws(() => B.runYear({ ...base, sameGatheringExtras: 'medium' }),
    TypeError);
  assert.throws(() => B.runYear({ ...base, sameGatheringBuyP: 2 }), TypeError);
});

test('same-gathering: seasonal extras repeat annually, décor extras do not', () => {
  const twoYears = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    sameGatheringDecorSeasonal: true, weeks: 104 });
  const seasonalExtras = twoYears.catalogue.log
    .filter((x) => x.extra && x.tier === 'seasonal');
  for (const year of [0, 1]) {
    const inYear = seasonalExtras
      .filter((x) => Math.floor((x.week - 1) / 52) === year);
    assert.ok(inYear.length <= 4, `year ${year} seasonal supply`);
    assert.equal(new Set(inYear.map((x) => x.id)).size, inYear.length);
  }
  const decorExtras = twoYears.catalogue.log
    .filter((x) => x.extra && x.tier === 'decor');
  assert.equal(new Set(decorExtras.map((x) => x.id)).size, decorExtras.length,
    'décor extras are unique catalogue builds');
  assert.ok(twoYears.catalogue.builtCount <= 24);
});

test('paired seeds: fund release valve frees thin villages, earning untouched', () => {
  // landmarkFundReleaseValve is excluded from the RNG seed hash (like
  // the other variants): same mode+seed replays identical week-1
  // pool/Renown/Timber earned; only sequestration/spend differ.
  // Inert without the fund itself.
  const inert = B.runYear({ mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFundReleaseValve: true });
  assert.equal(inert.landmarkFund.releaseValve.enabled, false);
  assert.equal(inert.landmarkFund.releaseValve.events, 0);
  for (const opts of [
    { mode: 'quiet', catalogueDepth: true },
    { mode: 'random', catalogueDepth: true },
    { mode: 'steady', catalogueDepth: true },
  ]) {
    const off = B.runYear({ seed: 7, ...opts, landmarkFund: true });
    const on = B.runYear({ seed: 7, ...opts, landmarkFund: true,
      landmarkFundReleaseValve: true });
    assert.equal(off.landmarkFund.releaseValve.enabled, false);
    assert.equal(off.landmarkFund.releaseValve.events, 0);
    assert.equal(on.landmarkFund.releaseValve.enabled, true);
    assert.equal(on.weekly[0].pool, off.weekly[0].pool);
    assert.deepEqual(on.weekly[0].renown, off.weekly[0].renown);
    assert.equal(on.weekly[0].timberEarned, off.weekly[0].timberEarned);
    // At most one release in year 1, only at the week-26 review, and
    // the accounting / sequestration invariants hold all year.
    assert.ok(on.landmarkFund.releaseValve.events <= 1);
    assert.ok(on.landmarkFund.releaseValve.releaseWeeks
      .every((w) => w === B.LANDMARK_FUND_RELEASE_WEEK));
    assert.equal(on.timberEarnedTotal - on.timberSpentTotal, on.timber);
    assert.ok(on.weekly.every((w) => w.fundBalance >= 0
      && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
    assert.equal(on.weekly.reduce((a, w) => a + w.fundReleased, 0),
      on.landmarkFund.releaseValve.totalReleased);
    // After a release, earmarking pauses to year-end: fund stays 0.
    if (on.landmarkFund.releaseValve.events === 1) {
      assert.ok(on.landmarkFund.releaseValve.totalReleased > 0);
      assert.ok(on.landmarkFund.releaseValve.totalReleased
        < B.LANDMARK_FUND_RELEASE_BELOW);
      assert.equal(on.landmarkFund.balance, 0);
      assert.ok(on.weekly.slice(26).every((w) => w.fundPaused
        && w.fundBalance === 0));
    }
  }
  // Quiet seed 7 is below the threshold at week 26 and releases;
  // steady seed 7 is above it and is untouched.
  const quiet = B.runYear({ mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true });
  assert.equal(quiet.landmarkFund.releaseValve.events, 1);
  const steady = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true });
  assert.equal(steady.landmarkFund.releaseValve.events, 0);
});

test('fund refinements: gathering-set rate ordering, release sensitivities', () => {
  assert.deepEqual(B.LANDMARK_FUND_RATES, [3, 4, 6]);
  // Same seed, first half-year (before any landmark): a faster rate
  // earmarks strictly more than a slower one.
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, weeks: 26 };
  const e3 = B.runYear({ ...base, landmarkFundEvery: 3 });
  const e4 = B.runYear({ ...base, landmarkFundEvery: 4 });
  const e6 = B.runYear({ ...base, landmarkFundEvery: 6 });
  assert.ok(e3.landmarkFund.totalEarmarked
    > e4.landmarkFund.totalEarmarked);
  assert.ok(e4.landmarkFund.totalEarmarked
    > e6.landmarkFund.totalEarmarked);
  // Unconditional-release sensitivity: even a steady fund releases
  // at week 26 and stays paused (fund 0 at year-end).
  const uncond = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundReleaseBelow: 9999 });
  assert.equal(uncond.landmarkFund.releaseValve.events, 1);
  assert.equal(uncond.landmarkFund.balance, 0);
  // No-pause sensitivity: earmarking resumes, so a released quiet
  // fund rebuilds by year-end instead of staying 0.
  const noPause = B.runYear({ mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundReleasePause: false });
  assert.equal(noPause.landmarkFund.releaseValve.events, 1);
  assert.ok(noPause.landmarkFund.balance > 0);
  // Release repeats at most once per year over a 104-week horizon.
  const twoYears = B.runYear({ mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true, weeks: 104 });
  assert.ok(twoYears.landmarkFund.releaseValve.events <= 2);
  assert.ok(twoYears.landmarkFund.releaseValve.releaseWeeks
    .every((w) => w === 26 || w === 78));
  assert.throws(() => B.runYear({ mode: 'steady', landmarkFundEvery: 0 }),
    TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundReleaseWeek: 53 }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundReleaseBelow: 0 }), TypeError);
});

test('deterministic: gathering rates and release-valve pace arithmetic', () => {
  const { landmarkFund } = B.deterministic();
  assert.deepEqual(landmarkFund.gatheringRates.map((r) => r.everyNthBundle),
    [3, 4, 6]);
  assert.deepEqual(landmarkFund.gatheringRates.map((r) => r.shareOfFaucetPct),
    [33.33, 25, 16.67]);
  assert.deepEqual(landmarkFund.gatheringRates.map((r) => r.bundlesToFullyFund),
    [96, 128, 192]);
  assert.equal(B.LANDMARK_FUND_RELEASE_WEEK, 26);
  assert.equal(B.LANDMARK_FUND_RELEASE_BELOW, 600);
  assert.equal(landmarkFund.releaseValve.belowShareOfTargetPct, 25);
  // Below 600 after 26 weeks is a pace under 23.08/week; the
  // remaining 1,800 then needs at least 78 more weeks (>2 years
  // total) from the earmark alone.
  assert.equal(landmarkFund.releaseValve.maxPacePerWeekAtThreshold, 23.08);
  assert.equal(landmarkFund.releaseValve.minFurtherWeeksAtThresholdPace, 78);
});

test('paired seeds: fund reserve floor pauses earmarking, earning untouched', () => {
  // landmarkFundReserveFloor is excluded from the RNG seed hash (like
  // the other variants): same mode+seed replays identical week-1
  // pool/Renown/Timber earned; only sequestration/spend differ.
  // Inert without the fund itself, and floor 0 is the strict fund.
  const inert = B.runYear({ mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFundReserveFloor: 300 });
  assert.equal(inert.landmarkFund.reserveFloor.enabled, false);
  assert.equal(inert.landmarkFund.reserveFloor.skippedEarmarks, 0);
  for (const opts of [
    { mode: 'quiet', catalogueDepth: true },
    { mode: 'random', catalogueDepth: true },
    { mode: 'steady', catalogueDepth: true },
  ]) {
    const strict = B.runYear({ seed: 7, ...opts, landmarkFund: true });
    const floor0 = B.runYear({ seed: 7, ...opts, landmarkFund: true,
      landmarkFundReserveFloor: 0 });
    assert.equal(floor0.landmarkFund.reserveFloor.enabled, false);
    assert.equal(floor0.timber, strict.timber);
    assert.deepEqual(floor0.purchases, strict.purchases);
    assert.equal(floor0.landmarkFund.totalEarmarked,
      strict.landmarkFund.totalEarmarked);
    const on = B.runYear({ seed: 7, ...opts, landmarkFund: true,
      landmarkFundReserveFloor: 300 });
    assert.equal(on.landmarkFund.reserveFloor.enabled, true);
    assert.equal(on.landmarkFund.reserveFloor.floor, 300);
    assert.equal(on.landmarkFund.reserveFloor.mode, 'skip');
    assert.equal(on.weekly[0].pool, strict.weekly[0].pool);
    assert.deepEqual(on.weekly[0].renown, strict.weekly[0].renown);
    assert.equal(on.weekly[0].timberEarned, strict.weekly[0].timberEarned);
    // The floor bites on seed 7 in all three villages: earmarks are
    // skipped (whole 75s, no debt left due) and less is earmarked
    // than under the strict fund, while the accounting and
    // sequestration invariants hold all year.
    assert.ok(on.landmarkFund.reserveFloor.skippedEarmarks > 0);
    assert.equal(on.landmarkFund.reserveFloor.skippedTimber,
      on.landmarkFund.reserveFloor.skippedEarmarks * 75);
    assert.equal(on.landmarkFund.reserveFloor.earmarkDue, 0);
    assert.ok(on.landmarkFund.totalEarmarked
      < strict.landmarkFund.totalEarmarked);
    assert.equal(on.weekly.reduce((a, w) => a + w.fundSkippedEarmarks, 0),
      on.landmarkFund.reserveFloor.skippedEarmarks);
    assert.equal(on.timberEarnedTotal - on.timberSpentTotal, on.timber);
    assert.ok(on.weekly.every((w) => w.fundBalance >= 0
      && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
    // The floor is not a spending lock: free Timber still falls
    // below it through ordinary gathering purchases.
    assert.ok(on.weekly.some((w) => w.freeBalance < 300));
  }
});

test('fund reserve floor: menu ordering, defer sensitivity, valve composition', () => {
  assert.deepEqual(B.LANDMARK_FUND_RESERVE_FLOORS, [150, 300, 450]);
  // Same seed, quiet village: a higher floor skips at least as many
  // earmarks and earmarks no more (seed 7: 675 / 375 / 225 earmarked
  // at 150 / 300 / 450, against 825 strict).
  const base = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true };
  const floors = [150, 300, 450].map((f) =>
    B.runYear({ ...base, landmarkFundReserveFloor: f }));
  assert.ok(floors[0].landmarkFund.totalEarmarked
    > floors[1].landmarkFund.totalEarmarked);
  assert.ok(floors[1].landmarkFund.totalEarmarked
    > floors[2].landmarkFund.totalEarmarked);
  assert.ok(floors[0].landmarkFund.reserveFloor.skippedEarmarks
    < floors[2].landmarkFund.reserveFloor.skippedEarmarks);
  // Defer sensitivity: a floor-blocked earmark carried due is paid
  // from later bundles once the floor allows, so more is earmarked
  // than under skip on the same seed, nothing is counted skipped,
  // and unpaid due can remain at year-end (seed 7 quiet: 525 vs 375).
  const defer = B.runYear({ ...base, landmarkFundReserveFloor: 300,
    landmarkFundReserveMode: 'defer' });
  assert.equal(defer.landmarkFund.reserveFloor.mode, 'defer');
  assert.equal(defer.landmarkFund.reserveFloor.skippedEarmarks, 0);
  assert.ok(defer.landmarkFund.reserveFloor.deferredAttempts > 0);
  assert.ok(defer.landmarkFund.totalEarmarked
    > floors[1].landmarkFund.totalEarmarked);
  // Composition with the release valve: the floor slows accrual, so
  // even steady seed 7 (untouched by the valve under the strict
  // fund) is below the 600 threshold at week 26 and releases.
  const composed = B.runYear({ mode: 'steady', seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReserveFloor: 300, landmarkFundReleaseValve: true });
  assert.equal(composed.landmarkFund.releaseValve.events, 1);
  assert.deepEqual(composed.landmarkFund.releaseValve.releaseWeeks, [26]);
  assert.equal(composed.landmarkFund.balance, 0);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundReserveFloor: -1 }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundReserveMode: 'borrow' }), TypeError);
});

test('deterministic: reserve-floor menu arithmetic', () => {
  const { landmarkFund } = B.deterministic();
  assert.deepEqual(landmarkFund.reserveFloors.map((r) => r.floor),
    [150, 300, 450]);
  // A whole-bundle earmark needs floor + 75 free Timber before the
  // diversion to leave the floor intact after it.
  assert.deepEqual(landmarkFund.reserveFloors.map((r) => r.minFreeBeforeEarmark),
    [225, 375, 525]);
  assert.match(landmarkFund.reserveFloors[1].protects, /medium/);
});

test('paired seeds: pace-review partial-half keeps a seed, earning untouched', () => {
  // landmarkFundPaceReviewMode is excluded from the RNG seed hash;
  // inert without fund + valve, and 'full-release' is iteration 18.
  const inert = B.runYear({ mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFundPaceReviewMode: 'partial-half' });
  assert.equal(inert.landmarkFund.releaseValve.paceReviewEvents, 0);
  assert.equal(inert.landmarkFund.releaseValve.events, 0);
  const base = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true };
  const full = B.runYear(base);
  const fullExplicit = B.runYear({ ...base,
    landmarkFundPaceReviewMode: 'full-release' });
  assert.deepEqual(fullExplicit.purchases, full.purchases);
  assert.equal(fullExplicit.timber, full.timber);
  const partial = B.runYear({ ...base,
    landmarkFundPaceReviewMode: 'partial-half' });
  assert.equal(partial.weekly[0].pool, full.weekly[0].pool);
  assert.deepEqual(partial.weekly[0].renown, full.weekly[0].renown);
  assert.equal(partial.weekly[0].timberEarned, full.weekly[0].timberEarned);
  // Quiet seed 7: fund 375 at week 26, half rounded up to whole
  // 75s releases 225 and keeps 150 earmarked through the pause.
  assert.equal(full.landmarkFund.releaseValve.totalReleased, 375);
  assert.equal(partial.landmarkFund.releaseValve.paceReviewMode,
    'partial-half');
  assert.equal(partial.landmarkFund.releaseValve.paceReviewEvents, 1);
  assert.equal(partial.landmarkFund.releaseValve.totalReleased, 225);
  assert.equal(partial.landmarkFund.releaseValve.rateRevoteEvents, 0);
  assert.equal(partial.weekly[25].fundBalance, 150);
  assert.ok(partial.weekly.slice(26).every((w) => w.fundPaused
    && w.fundBalance === 150), 'kept seed stays earmarked, no new earmarks');
  assert.equal(partial.landmarkFund.balance, 150);
  assert.ok(partial.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
  // No-pause sensitivity: earmarking resumes, so the kept seed grows.
  const noPause = B.runYear({ ...base,
    landmarkFundPaceReviewMode: 'partial-half',
    landmarkFundReleasePause: false });
  assert.equal(noPause.landmarkFund.releaseValve.totalReleased, 225);
  assert.ok(noPause.landmarkFund.balance > 150);
  assert.ok(noPause.weekly.slice(26).every((w) => !w.fundPaused));
});

test('pace review: rate re-vote steps one notch, fund untouched', () => {
  const base = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true };
  const down = B.runYear({ ...base,
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(down.landmarkFund.releaseValve.paceReviewEvents, 1);
  assert.equal(down.landmarkFund.releaseValve.events, 0);
  assert.equal(down.landmarkFund.releaseValve.totalReleased, 0);
  assert.equal(down.landmarkFund.releaseValve.rateRevoteEvents, 1);
  assert.deepEqual(down.landmarkFund.releaseValve.rateRevoteWeeks, [26]);
  assert.equal(down.landmarkFund.every, 4, 'starting rate unchanged');
  assert.equal(down.landmarkFund.currentEvery, 6);
  assert.ok(down.weekly.slice(0, 25).every((w) => w.fundRateEvery === 4));
  assert.ok(down.weekly.slice(25).every((w) => w.fundRateEvery === 6
    && !w.fundPaused), 'stepped rate, no pause');
  assert.equal(down.weekly[25].fundBalance, 375, 'fund untouched at review');
  const up = B.runYear({ ...base, landmarkFundPaceReviewMode: 'rate-up' });
  assert.equal(up.landmarkFund.currentEvery, 3);
  assert.ok(up.landmarkFund.totalEarmarked > down.landmarkFund.totalEarmarked);
  // Composed sensitivity: half released AND rate stepped, no pause.
  const composed = B.runYear({ ...base,
    landmarkFundPaceReviewMode: 'partial-half-rate-down' });
  assert.equal(composed.landmarkFund.releaseValve.totalReleased, 225);
  assert.equal(composed.landmarkFund.releaseValve.rateRevoteEvents, 1);
  assert.equal(composed.landmarkFund.currentEvery, 6);
  assert.ok(composed.weekly.slice(26).every((w) => !w.fundPaused));
  // Boundary: re-voting down from every-6th stays at 6th (event
  // still counted); steady seed 7 never triggers any response.
  const atFloor = B.runYear({ ...base, landmarkFundEvery: 6,
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(atFloor.landmarkFund.currentEvery, 6);
  const steady = B.runYear({ mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(steady.landmarkFund.releaseValve.paceReviewEvents, 0);
  assert.equal(steady.landmarkFund.currentEvery, 4);
  // Stepped rate expires at year-end: week 53 is back to every-4th
  // (until that year's own review, if it fires).
  const twoYears = B.runYear({ ...base, weeks: 104,
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(twoYears.weekly[52].fundRateEvery, 4);
  assert.ok(twoYears.landmarkFund.releaseValve.paceReviewEvents <= 2);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceReviewMode: 'release-some' }), TypeError);
});

test('deterministic: pace-review partial-half and rate-step arithmetic', () => {
  const { landmarkFund } = B.deterministic();
  assert.deepEqual(landmarkFund.paceReview.modes,
    ['full-release', 'partial-half', 'rate-down', 'rate-up',
      'partial-half-rate-down']);
  assert.deepEqual(landmarkFund.paceReview.partialHalfExamples.map(
    (x) => [x.fund, x.released, x.kept]),
  [[75, 75, 0], [150, 75, 75], [225, 150, 75], [300, 150, 150],
    [375, 225, 150], [450, 225, 225], [525, 300, 225]]);
  assert.deepEqual(landmarkFund.paceReview.rateDown,
    { 3: 4, 4: 6, 6: 6 });
  assert.deepEqual(landmarkFund.paceReview.rateUp, { 3: 3, 4: 3, 6: 4 });
  assert.equal(B.partialHalfRelease(0), 0);
  assert.equal(B.revotedRate(4, 'down'), 6);
  assert.equal(B.revotedRate(4, 'up'), 3);
});

test('pace-review trigger: threshold boundary and default identity', () => {
  // Iteration 21 sensitivities: landmarkFundReleaseWeek /
  // landmarkFundReleaseBelow are sensitivity knobs only; the
  // defaults (week 26, below 600) reproduce the declared valve
  // exactly, and explicit defaults are seed-for-seed identical.
  const base = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true };
  const dflt = B.runYear(base);
  const explicit = B.runYear({ ...base,
    landmarkFundReleaseWeek: B.LANDMARK_FUND_RELEASE_WEEK,
    landmarkFundReleaseBelow: B.LANDMARK_FUND_RELEASE_BELOW });
  assert.equal(explicit.timber, dflt.timber);
  assert.deepEqual(explicit.purchases, dflt.purchases);
  assert.equal(explicit.landmarkFund.releaseValve.totalReleased,
    dflt.landmarkFund.releaseValve.totalReleased);
  // Quiet seed 7's fund at the week-26 review is exactly 375, and
  // the trigger is strict (fund < threshold): 375 does not fire,
  // 376 does. Thresholds between whole 75-Timber fund units are
  // therefore equivalent.
  assert.equal(dflt.landmarkFund.releaseValve.totalReleased, 375);
  for (const [below, events] of [[300, 0], [375, 0], [376, 1],
    [450, 1], [600, 1], [1200, 1]]) {
    const r = B.runYear({ ...base, landmarkFundReleaseBelow: below });
    assert.equal(r.landmarkFund.releaseValve.events, events,
      `threshold ${below}`);
    assert.equal(r.landmarkFund.releaseValve.below, below);
  }
  assert.throws(() => B.runYear({ ...base,
    landmarkFundReleaseBelow: -1 }), TypeError);
  assert.throws(() => B.runYear({ ...base,
    landmarkFundReleaseWeek: 0 }), TypeError);
});

test('pace-review trigger: review week timing and restarted-target guard', () => {
  // Same quiet seed, threshold 600: an earlier review fires on a
  // smaller fund and pauses earmarking for longer (less total
  // earmarked); by week 39 the fund has crossed 600 and the
  // review no longer fires at all. Timing at a fixed threshold
  // is a pace cutoff (600/week), not a neutral rescheduling.
  const base = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true };
  const byWeek = [13, 20, 26, 33, 39].map((w) => B.runYear({ ...base,
    landmarkFundReleaseWeek: w }));
  assert.deepEqual(byWeek.map((r) => r.landmarkFund.releaseValve.events),
    [1, 1, 1, 1, 0]);
  assert.deepEqual(byWeek.slice(0, 4).map(
    (r) => r.landmarkFund.releaseValve.releaseWeeks),
  [[13], [20], [26], [33]]);
  assert.deepEqual(byWeek.slice(0, 4).map(
    (r) => r.landmarkFund.releaseValve.totalReleased),
  [75, 225, 375, 525]);
  assert.ok(byWeek[0].landmarkFund.totalEarmarked
    < byWeek[2].landmarkFund.totalEarmarked);
  assert.ok(byWeek[2].landmarkFund.totalEarmarked
    < byWeek[3].landmarkFund.totalEarmarked);
  for (const r of byWeek.slice(0, 4)) {
    assert.equal(r.landmarkFund.balance, 0, 'pause to year-end');
  }
  // Guard: a target named after a landmark purchase never fires
  // in that year, however high the threshold — smart seed 7 buys
  // its first landmark in week 33, so even an unconditional
  // week-39 review is blocked, while week 13/26 reviews of the
  // first target fire.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, landmarkFundReleaseBelow: 9999 };
  assert.equal(B.runYear({ ...smart, landmarkFundReleaseWeek: 13 })
    .landmarkFund.releaseValve.events, 1);
  assert.equal(B.runYear({ ...smart, landmarkFundReleaseWeek: 26 })
    .landmarkFund.releaseValve.events, 1);
  assert.equal(B.runYear({ ...smart, landmarkFundReleaseWeek: 39 })
    .landmarkFund.releaseValve.events, 0);
});

test('deterministic: pace-review trigger grid arithmetic', () => {
  const { landmarkFund } = B.deterministic();
  // Pace-equivalent thresholds scale with the review week: 300 at
  // week 13 and 900 at week 39 are the same 23.08/week rule as
  // the declared 600 at week 26; earlier reviews pause longer.
  assert.deepEqual(landmarkFund.releaseValve.triggerGrid.map(
    (x) => [x.reviewWeek, x.paceEquivalentBelow,
      x.pauseWeeksAfterReview]),
  [[13, 300, 39], [20, 462, 32], [26, 600, 26], [33, 762, 19],
    [39, 900, 13]]);
  // Fund balances are whole 75s, so the largest firing fund is
  // the largest multiple of 75 strictly below the threshold.
  assert.deepEqual(landmarkFund.releaseValve.thresholdGrid.map(
    (x) => [x.below, x.shareOfTargetPct, x.maxFiringFund,
      x.maxPacePerWeekAtWeek26]),
  [[300, 12.5, 225, 11.54], [450, 18.75, 375, 17.31],
    [600, 25, 525, 23.08], [900, 37.5, 825, 34.62],
    [1200, 50, 1125, 46.15]]);
});

test('pace band: deterministic zone boundaries 449/450/900/901', () => {
  // Iteration 22 discretionary band: auto below 450, vote 450-900
  // inclusive, untouched above 900 (and no fund, no review).
  assert.equal(B.LANDMARK_FUND_PACE_BAND_AUTO_BELOW, 450);
  assert.equal(B.LANDMARK_FUND_PACE_BAND_VOTE_UP_TO, 900);
  assert.equal(B.paceBandZone(0), 'none');
  assert.equal(B.paceBandZone(449), 'auto');
  assert.equal(B.paceBandZone(450), 'vote');
  assert.equal(B.paceBandZone(600), 'vote');
  assert.equal(B.paceBandZone(900), 'vote');
  assert.equal(B.paceBandZone(901), 'none');
  const { landmarkFund } = B.deterministic();
  assert.deepEqual(landmarkFund.paceBand.zoneExamples.map(
    (x) => [x.fund, x.zone]),
  [[0, 'none'], [449, 'auto'], [450, 'vote'], [600, 'vote'],
    [900, 'vote'], [901, 'none']]);
  assert.deepEqual(landmarkFund.paceBand.voteScenarios,
    ['always', 'never', 'coin-flip', 'second-check']);
  assert.equal(landmarkFund.paceBand.maxAutoPacePerWeek, 17.31);
  assert.equal(landmarkFund.paceBand.maxVotePacePerWeek, 34.62);
  // Second check re-applies the declared 23.08/week pace cutoff.
  assert.deepEqual(
    [landmarkFund.paceBand.secondCheck.week,
      landmarkFund.paceBand.secondCheck.below,
      landmarkFund.paceBand.secondCheck.maxPacePerWeek,
      landmarkFund.paceBand.secondCheck.pauseWeeksAfterCheck],
    [39, 900, 23.08, 13]);
});

test('pace band: default identity, auto zone, inert without the valve', () => {
  const base = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true };
  // Band off (default) is the declared 600 trigger exactly, and
  // explicit band-off / default vote scenario changes nothing.
  const current = B.runYear(base);
  const explicitOff = B.runYear({ ...base, landmarkFundPaceBand: false,
    landmarkFundPaceBandVote: 'never' });
  assert.equal(explicitOff.timber, current.timber);
  assert.deepEqual(explicitOff.purchases, current.purchases);
  assert.equal(explicitOff.landmarkFund.releaseValve.paceBand.enabled,
    false);
  assert.equal(explicitOff.landmarkFund.releaseValve.paceBand.autoEvents, 0);
  // Quiet seed 7's fund at the review is 375 (< 450): the band
  // auto-releases under every vote scenario, identical to current.
  for (const vote of B.LANDMARK_FUND_PACE_BAND_VOTES) {
    const r = B.runYear({ ...base, landmarkFundPaceBand: true,
      landmarkFundPaceBandVote: vote });
    assert.equal(r.weekly[25].fundBandAction, 'auto-release', vote);
    assert.equal(r.landmarkFund.releaseValve.paceBand.autoEvents, 1, vote);
    assert.equal(r.landmarkFund.releaseValve.paceBand.voteEvents, 0, vote);
    assert.equal(r.landmarkFund.releaseValve.totalReleased, 375, vote);
    assert.equal(r.timber, current.timber, vote);
    assert.deepEqual(r.purchases, current.purchases, vote);
    assert.ok(r.weekly.slice(26).every((w) => w.fundPaused), vote);
  }
  // Inert without fund + valve: band flags alone release nothing
  // and replay the strict fund.
  const strict = B.runYear({ mode: 'quiet', seed: 7,
    catalogueDepth: true, landmarkFund: true });
  const inert = B.runYear({ mode: 'quiet', seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundPaceBand: true, landmarkFundPaceBandVote: 'always' });
  assert.equal(inert.landmarkFund.releaseValve.events, 0);
  assert.equal(inert.landmarkFund.releaseValve.paceBand.enabled, false);
  assert.equal(inert.timber, strict.timber);
  assert.deepEqual(inert.purchases, strict.purchases);
});

test('pace band: vote scenarios always/never bound the band', () => {
  // Random seed 7's fund at the review is exactly 450 — the vote
  // zone's lower boundary. 'always' releases it (identical to the
  // current 600 trigger, which also fires); 'never' keeps it
  // (identical to the strict fund).
  const random = { mode: 'random', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundPaceBand: true };
  const always = B.runYear({ ...random, landmarkFundPaceBandVote: 'always' });
  assert.equal(always.weekly[25].fundBandAction, 'vote-release');
  assert.equal(always.landmarkFund.releaseValve.totalReleased, 450);
  const current = B.runYear({ mode: 'random', seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true });
  assert.equal(always.timber, current.timber);
  assert.deepEqual(always.purchases, current.purchases);
  const never = B.runYear({ ...random, landmarkFundPaceBandVote: 'never' });
  assert.equal(never.weekly[25].fundBandAction, 'vote-keep');
  assert.equal(never.landmarkFund.releaseValve.events, 0);
  assert.equal(never.landmarkFund.releaseValve.paceBand.voteKeepEvents, 1);
  const strict = B.runYear({ mode: 'random', seed: 7,
    catalogueDepth: true, landmarkFund: true });
  assert.equal(never.timber, strict.timber);
  assert.deepEqual(never.purchases, strict.purchases);
  // Steady seed 7's fund is 825 — inside the band, above the
  // current trigger: only an 'always' vote releases it.
  const steady = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundPaceBand: true };
  const steadyAlways = B.runYear({ ...steady,
    landmarkFundPaceBandVote: 'always' });
  assert.equal(steadyAlways.weekly[25].fundBandAction, 'vote-release');
  assert.equal(steadyAlways.landmarkFund.releaseValve.totalReleased, 825);
  const steadyNever = B.runYear({ ...steady,
    landmarkFundPaceBandVote: 'never' });
  assert.equal(steadyNever.landmarkFund.releaseValve.events, 0);
  assert.ok(steadyNever.weekly.every((w) => !w.fundPaused));
});

test('pace band: coin-flip vote is seeded, deterministic, earning untouched', () => {
  // The coin is a pure function of (seed, review week) on its own
  // stream: same inputs, same coin, always in [0, 1).
  assert.equal(B.paceBandVoteCoin(7, 26), B.paceBandVoteCoin(7, 26));
  assert.ok(B.paceBandVoteCoin(7, 26) >= 0.5, 'seed 7 keeps');
  assert.ok(B.paceBandVoteCoin(0, 26) < 0.5, 'seed 0 releases');
  for (let s = 0; s < 50; s++) {
    const coin = B.paceBandVoteCoin(s, 26);
    assert.ok(coin >= 0 && coin < 1);
  }
  // Steady seed 7 (fund 825, vote zone) keeps on its coin and
  // replays exactly; earning week 1 is identical across scenarios
  // (the coin never draws from the village RNG).
  const steady = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundPaceBand: true };
  const coin1 = B.runYear({ ...steady, landmarkFundPaceBandVote: 'coin-flip' });
  const coin2 = B.runYear({ ...steady, landmarkFundPaceBandVote: 'coin-flip' });
  assert.equal(coin1.weekly[25].fundBandAction, 'vote-keep');
  assert.equal(coin1.timber, coin2.timber);
  assert.deepEqual(coin1.purchases, coin2.purchases);
  assert.deepEqual(coin1.weekly.map((w) => w.fundBandAction),
    coin2.weekly.map((w) => w.fundBandAction));
  const always = B.runYear({ ...steady, landmarkFundPaceBandVote: 'always' });
  assert.equal(coin1.weekly[0].pool, always.weekly[0].pool);
  assert.deepEqual(coin1.weekly[0].renown, always.weekly[0].renown);
  assert.equal(coin1.weekly[0].timberEarned,
    always.weekly[0].timberEarned);
});

test('pace band: second check releases only if pace still below cutoff', () => {
  // Random seed 7 votes at fund 450, earmarking continues, and at
  // week 39 the fund (825) is still below 900: full release then,
  // pause to year-end. Steady seed 7 votes at 825 but crosses 900
  // by week 39: the earmark is kept, identical to the strict fund.
  const random = B.runYear({ mode: 'random', seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, landmarkFundPaceBand: true,
    landmarkFundPaceBandVote: 'second-check' });
  assert.equal(random.weekly[25].fundBandAction, 'second-check-pending');
  assert.equal(random.weekly[25].fundReleased, 0);
  assert.ok(random.weekly.slice(26, 38).every((w) => !w.fundPaused),
    'earmarking continues while the check is pending');
  assert.equal(random.weekly[38].fundBandAction, 'second-check-release');
  assert.equal(random.weekly[38].fundReleased, 825);
  assert.deepEqual(random.landmarkFund.releaseValve.releaseWeeks, [39]);
  assert.equal(random.landmarkFund.releaseValve.paceBand
    .secondCheckReleaseEvents, 1);
  assert.ok(random.weekly.slice(39).every((w) => w.fundPaused
    && w.fundBalance === 0));
  const steady = B.runYear({ mode: 'steady', seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, landmarkFundPaceBand: true,
    landmarkFundPaceBandVote: 'second-check' });
  assert.equal(steady.weekly[25].fundBandAction, 'second-check-pending');
  assert.equal(steady.weekly[38].fundBandAction, 'second-check-keep');
  assert.equal(steady.landmarkFund.releaseValve.events, 0);
  const strict = B.runYear({ mode: 'steady', seed: 7,
    catalogueDepth: true, landmarkFund: true });
  assert.equal(steady.timber, strict.timber);
  assert.deepEqual(steady.purchases, strict.purchases);
  // Composition is rejected, not silently ignored; bad scenarios too.
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBandVote: 'maybe' }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBand: true,
    landmarkFundPaceReviewMode: 'rate-down' }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBand: true,
    landmarkFundReleaseBelow: 450 }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBand: true,
    landmarkFundReleaseWeek: 20 }), TypeError);
});

test('era-2 catalogue: 12 builds, 4/branch, mirror tier costs, unique slots', () => {
  // Iteration 23: era 2 is one build per tier per branch at charter
  // indicative costs (the mirror-price control); slots are unique
  // across era 1, era 2, seasonal and repeatable lines.
  assert.equal(B.ERA2_CATALOGUE.length, 12);
  const tierCosts = { decor: 75, medium: 300, major: 900, landmark: 2400 };
  const ids = new Set(B.CATALOGUE.map((b) => b.id));
  const slots = new Set([
    ...B.CATALOGUE.map((b) => b.slotId),
    ...B.SEASONAL_PROJECTS.map((p) => p.slotId),
    ...B.REPEATABLE_MEDIUM_PROJECTS.map((p) => p.slotId),
  ]);
  for (const branch of ['Hearth', 'Making', 'Memory']) {
    const builds = B.ERA2_CATALOGUE.filter((b) => b.branch === branch);
    assert.equal(builds.length, 4, branch);
    assert.deepEqual(builds.map((b) => b.tier).sort(),
      ['decor', 'landmark', 'major', 'medium'], branch);
    assert.equal(builds.reduce((a, b) => a + b.cost, 0), 3675, branch);
  }
  for (const b of B.ERA2_CATALOGUE) {
    assert.equal(b.cost, tierCosts[b.tier], b.id);
    assert.equal(b.era, 2, b.id);
    assert.ok(!ids.has(b.id), `unique id ${b.id}`); ids.add(b.id);
    assert.ok(!slots.has(b.slotId), `unique slot ${b.slotId}`); slots.add(b.slotId);
    assert.equal(E.checkDioramaUnlock(b).ok, true, `${b.id} passes Diorama Law`);
  }
  const { era2 } = B.deterministic();
  assert.equal(era2.builds, 12);
  assert.equal(era2.totalCost, 11025);
  assert.equal(era2.premiumTotalCost, 16650);
  assert.equal(era2.combinedBuilds, 36);
  assert.equal(era2.combinedTotalCost, 24300);
  assert.equal(era2.combinedPremiumTotalCost, 29925);
  assert.deepEqual(era2.unlocks, ['first-landmark', 'all-landmarks', 'immediate']);
  assert.equal(era2.premiumLandmarkBundlesToFullyFund, 192);
  assert.equal(era2.triggerShareOfPremiumLandmarkPct, 16.67);
  assert.deepEqual(B.ERA2_PREMIUM_COSTS,
    { decor: 150, medium: 450, major: 1350, landmark: 3600 });
});

test('era-2: default identity and inert without the catalogue', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true, weeks: 104 };
  const current = B.runYear(base);
  const explicitOff = B.runYear({ ...base, era2Catalogue: false,
    era2Unlock: 'first-landmark', era2Premium: false });
  assert.equal(explicitOff.timber, current.timber);
  assert.deepEqual(explicitOff.purchases, current.purchases);
  assert.deepEqual(explicitOff.catalogue.log, current.catalogue.log);
  assert.deepEqual(explicitOff.weekly.map((w) => w.timberBalance),
    current.weekly.map((w) => w.timberBalance));
  assert.equal(explicitOff.catalogue.era2.enabled, false);
  assert.equal(explicitOff.catalogue.era2.unlockedWeek, null);
  assert.equal(explicitOff.catalogue.era2.builtCount, 0);
  // Inert without catalogueDepth: the deep catalogue never exhausts,
  // so era-2 flags alone replay it exactly.
  const deep = B.runYear({ mode: 'steady', seed: 7 });
  const deepEra2 = B.runYear({ mode: 'steady', seed: 7, era2Catalogue: true });
  assert.equal(deepEra2.catalogue.era2.enabled, false);
  assert.equal(deepEra2.timber, deep.timber);
  assert.deepEqual(deepEra2.purchases, deep.purchases);
  assert.throws(() => B.runYear({ mode: 'steady', era2Unlock: 'later' }),
    TypeError);
});

test('era-2: unlocks at the first landmark, never before, fund continues', () => {
  // Smart seed 7 buys its first landmark in week 33; era 2 unlocks
  // that week, era-2 purchases follow, and by week 104 the fund is
  // naming an era-2 landmark (it does not stop at era 1's third).
  const run = B.runYear({ mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true, era2Catalogue: true,
    weeks: 104 });
  assert.equal(run.catalogue.era2.enabled, true);
  assert.equal(run.catalogue.era2.unlockedWeek, 33);
  assert.equal(run.landmarkFund.firstLandmarkWeek, 33);
  const era2Log = run.catalogue.log.filter((x) => x.era === 2);
  assert.ok(era2Log.length > 0);
  assert.ok(era2Log.every((x) => x.week > 33), 'no era-2 buy before unlock');
  assert.equal(run.catalogue.era2.builtCount, era2Log.length);
  assert.equal(run.catalogue.era2.era1BuiltCount + era2Log.length,
    run.catalogue.builtCount);
  assert.equal(run.catalogue.remainingCount, 36 - run.catalogue.builtCount);
  assert.equal(run.timberEarnedTotal - run.timberSpentTotal, run.timber);
  assert.ok(run.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
  assert.ok(B.ERA2_CATALOGUE.some((b) => b.id === run.landmarkFund.targetId
    && b.tier === 'landmark'), 'fund names an era-2 landmark');
  // A village that never buys a landmark never unlocks era 2 and
  // replays the era-2-off year exactly (quiet seed 7, valve on).
  const quietBase = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true };
  const quietOff = B.runYear(quietBase);
  const quietOn = B.runYear({ ...quietBase, era2Catalogue: true });
  assert.equal(quietOn.catalogue.era2.unlockedWeek, null);
  assert.equal(quietOn.catalogue.era2.builtCount, 0);
  assert.equal(quietOn.timber, quietOff.timber);
  assert.deepEqual(quietOn.purchases, quietOff.purchases);
  assert.deepEqual(quietOn.catalogue.log, quietOff.catalogue.log);
  assert.equal(quietOn.landmarkFund.releaseValve.events,
    quietOff.landmarkFund.releaseValve.events);
});

test('era-2: unlock-timing sensitivities bound the declared mechanism', () => {
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true, era2Catalogue: true };
  // Immediate: era 2 is available from week 1 (a deeper catalogue),
  // so era-2 builds can precede the first era-1 landmark.
  const immediate = B.runYear({ ...smart, era2Unlock: 'immediate', weeks: 104 });
  assert.equal(immediate.catalogue.era2.unlockedWeek, 0);
  const firstEra2 = immediate.catalogue.log.find((x) => x.era === 2);
  const firstEra1Landmark = immediate.catalogue.log
    .find((x) => x.tier === 'landmark' && x.era !== 2);
  assert.ok(firstEra2.week < firstEra1Landmark.week);
  // All-landmarks: era 2 opens only at the third era-1 landmark
  // (week 65 for smart seed 7) and nothing era-2 is bought before.
  const all = B.runYear({ ...smart, era2Unlock: 'all-landmarks', weeks: 156 });
  assert.equal(all.catalogue.era2.unlockedWeek, 65);
  const era1Landmarks = all.catalogue.log
    .filter((x) => x.tier === 'landmark' && x.era !== 2);
  assert.equal(era1Landmarks.length, 3);
  assert.equal(era1Landmarks[2].week, 65);
  assert.ok(all.catalogue.log.filter((x) => x.era === 2)
    .every((x) => x.week > 65));
  assert.equal(all.catalogue.builtCount, 36);
  assert.equal(all.catalogue.remainingCount, 0);
  assert.equal(all.landmarkFund.targetId, null,
    'no target once every landmark is built');
});

test('era-2: premium prices reprice era 2 only, trigger unchanged', () => {
  const run = B.runYear({ mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true, era2Catalogue: true,
    era2Premium: true, weeks: 156 });
  assert.equal(run.catalogue.era2.premium, true);
  assert.equal(run.catalogue.era2.unlockedWeek, 33);
  for (const x of run.catalogue.log.filter((y) => y.era === 2)) {
    assert.equal(x.cost, B.ERA2_PREMIUM_COSTS[x.tier], x.id);
  }
  for (const x of run.catalogue.log.filter((y) => y.era !== 2
    && y.tier !== 'seasonal')) {
    assert.equal(x.cost,
      { decor: 75, medium: 300, major: 900, landmark: 2400 }[x.tier], x.id);
  }
  assert.equal(run.catalogue.era2.spend, 16650);
  assert.equal(run.timberEarnedTotal - run.timberSpentTotal, run.timber);
  // The pace-review trigger is not rescaled for premium targets.
  assert.equal(run.landmarkFund.releaseValve.below, 600);
  assert.equal(run.landmarkFund.releaseValve.reviewWeek, 26);
});

test('premium-target review: deterministic threshold scaling arithmetic', () => {
  // Iteration 24: fixed 600 is a quarter of 2,400 but a sixth of a
  // 3,600 premium landmark; target-quarter restores the quarter
  // reading (900) and raises the pace cutoff 23.08 -> 34.62/week.
  assert.equal(B.paceReviewThreshold('fixed', 600, 3600), 600);
  assert.equal(B.paceReviewThreshold('target-quarter', 600, 2400), 600);
  assert.equal(B.paceReviewThreshold('target-quarter', 600, 3600), 900);
  assert.equal(B.paceReviewThreshold('target-quarter', 600, null), 600);
  const { landmarkFund, era2 } = B.deterministic();
  assert.deepEqual(landmarkFund.releaseValve.belowModes,
    ['fixed', 'target-quarter']);
  assert.deepEqual(landmarkFund.releaseValve.targetQuarter, [
    { targetCost: 2400, below: 600, maxFiringFund: 525,
      maxPacePerWeekAtWeek26: 23.08, fixedBelowShareOfTargetPct: 25,
      earmarkWeeksAtCutoffPace: 104 },
    { targetCost: 3600, below: 900, maxFiringFund: 825,
      maxPacePerWeekAtWeek26: 34.62, fixedBelowShareOfTargetPct: 16.67,
      earmarkWeeksAtCutoffPace: 104 },
  ]);
  assert.equal(era2.premiumLandmarkOnlyTotalCost, 14625);
});

test('premium-target review: default and 2,400-target identity, inertness', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true, weeks: 104 };
  const current = B.runYear(base);
  // Explicit defaults replay the declared trigger exactly.
  const explicit = B.runYear({ ...base,
    landmarkFundReleaseBelowMode: 'fixed',
    landmarkFundTargetPreference: 'least-built',
    era2PremiumLandmarkOnly: false });
  assert.equal(explicit.timber, current.timber);
  assert.deepEqual(explicit.catalogue.log, current.catalogue.log);
  assert.deepEqual(explicit.landmarkFund.releaseValve.reviewLog,
    current.landmarkFund.releaseValve.reviewLog);
  // Target-quarter at a 2,400 target is the fixed trigger, seed for
  // seed (threshold 600 either way, every review).
  const quarter = B.runYear({ ...base,
    landmarkFundReleaseBelowMode: 'target-quarter' });
  assert.equal(quarter.timber, current.timber);
  assert.deepEqual(quarter.catalogue.log, current.catalogue.log);
  assert.ok(quarter.landmarkFund.releaseValve.reviewLog
    .every((x) => x.threshold === 600 && x.targetCost === 2400));
  // Inert without the valve: the review is logged, never triggered,
  // and the strict fund is unchanged by the scaling mode.
  const strict = B.runYear({ mode: 'quiet', seed: 7,
    catalogueDepth: true, landmarkFund: true });
  const strictQuarter = B.runYear({ mode: 'quiet', seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseBelowMode: 'target-quarter' });
  assert.equal(strictQuarter.timber, strict.timber);
  assert.deepEqual(strictQuarter.catalogue.log, strict.catalogue.log);
  assert.ok(strict.landmarkFund.releaseValve.reviewLog
    .every((x) => x.valveEnabled === false && x.triggered === false));
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundReleaseBelowMode: 'half' }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundTargetPreference: 'cheapest' }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBand: true,
    landmarkFundReleaseBelowMode: 'target-quarter' }), TypeError);
});

test('premium-target review: declared era-2 target, fixed vs rescaled', () => {
  // Declared-target sensitivity: era 2 immediate + era2-first naming
  // + premium landmark only, so the week-26 review's target is the
  // 3,600 Aurora Hearth. Steady seed 7 has fund 825 at the review:
  // above the fixed 600 (kept, strict-identical) but below a
  // quarter of the target (900), so only the rescaled trigger acts.
  const declared = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, era2Catalogue: true, era2Unlock: 'immediate',
    landmarkFundTargetPreference: 'era2-first',
    era2PremiumLandmarkOnly: true };
  const fixed = B.runYear({ ...declared,
    landmarkFundReleaseValve: true });
  const [review] = fixed.landmarkFund.releaseValve.reviewLog;
  assert.deepEqual([review.week, review.targetId, review.targetEra,
    review.targetCost, review.targetAgeWeeks, review.fundBefore,
    review.threshold, review.proportionalBelow, review.eligible,
    review.triggered],
  [26, 'aurora-hearth', 2, 3600, 25, 825, 600, 900, true, false]);
  assert.equal(fixed.landmarkFund.releaseValve.events, 0);
  const strict = B.runYear(declared);
  assert.equal(fixed.timber, strict.timber);
  assert.deepEqual(fixed.catalogue.log, strict.catalogue.log);
  const quarter = B.runYear({ ...declared,
    landmarkFundReleaseValve: true,
    landmarkFundReleaseBelowMode: 'target-quarter' });
  assert.equal(quarter.landmarkFund.releaseValve.reviewLog[0].threshold, 900);
  assert.equal(quarter.landmarkFund.releaseValve.reviewLog[0].triggered, true);
  assert.equal(quarter.landmarkFund.releaseValve.totalReleased, 825);
  assert.deepEqual(quarter.landmarkFund.releaseValve.releaseWeeks, [26]);
  assert.ok(quarter.weekly.slice(26, 52).every((w) => w.fundPaused
    && w.fundBalance === 0), 'release pauses earmarking to year-end');
  // Rate-down under the rescaled trigger: same firing, no release,
  // one rate notch slower instead.
  const rateDown = B.runYear({ ...declared,
    landmarkFundReleaseValve: true,
    landmarkFundReleaseBelowMode: 'target-quarter',
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(rateDown.landmarkFund.releaseValve.events, 0);
  assert.deepEqual(rateDown.landmarkFund.releaseValve.rateRevoteWeeks, [26]);
  assert.equal(rateDown.weekly[26].fundRateEvery, 6);
  // Fund at the first review is a pure pace reading: identical
  // across era-1 / era-2-mirror / era-2-premium targets on paired
  // seeds (only the threshold's meaning changes).
  for (let s = 0; s < 30; s++) {
    const fund26 = (opts) => B.runYear({ mode: 'steady', seed: s,
      catalogueDepth: true, landmarkFund: true, era2Catalogue: true,
      era2Unlock: 'immediate', ...opts })
      .landmarkFund.releaseValve.reviewLog[0].fundBefore;
    const era1 = fund26({ landmarkFundTargetPreference: 'era1-first' });
    assert.equal(fund26({ landmarkFundTargetPreference: 'era2-first' }), era1);
    assert.equal(fund26({ landmarkFundTargetPreference: 'era2-first',
      era2PremiumLandmarkOnly: true }), era1);
  }
});

test('premium-target review: landmark-only premium and target preference', () => {
  // Premium-landmark-only reprices era-2 landmarks (3,600) and
  // nothing else; era1-first naming keeps the fund on era 1 while
  // era-1 landmarks remain, era2-first on era 2.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true, era2Catalogue: true,
    era2Unlock: 'immediate', era2PremiumLandmarkOnly: true, weeks: 156 };
  const run = B.runYear(smart);
  assert.equal(run.catalogue.era2.premiumLandmarkOnly, true);
  assert.equal(run.catalogue.era2.premium, false);
  for (const x of run.catalogue.log.filter((y) => y.era === 2)) {
    assert.equal(x.cost, x.tier === 'landmark' ? 3600
      : { decor: 75, medium: 300, major: 900 }[x.tier], x.id);
  }
  const era1First = B.runYear({ ...smart, weeks: 52,
    landmarkFundTargetPreference: 'era1-first' });
  assert.equal(era1First.weekly[0].fundTargetId, 'beacon-garden');
  assert.equal(era1First.landmarkFund.releaseValve.reviewLog[0].targetEra, 1);
  const era2First = B.runYear({ ...smart, weeks: 52,
    landmarkFundTargetPreference: 'era2-first' });
  assert.equal(era2First.weekly[0].fundTargetId, 'aurora-hearth');
  assert.equal(era2First.landmarkFund.targetPreference, 'era2-first');
});

test('premium-target review: natural unlock reviews are guard-blocked', () => {
  // Natural path (first-landmark unlock, full premium): smart seed 7
  // reaches premium era-2 targets, but both premium reviews in 156
  // weeks are blocked by the named-target guard (ages 1 and 18
  // weeks) — the trigger never gets to judge a premium pace.
  const run = B.runYear({ mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era2Premium: true, weeks: 156 });
  const log = run.landmarkFund.releaseValve.reviewLog;
  assert.deepEqual(log.map((x) => [x.week, x.targetEra, x.targetCost,
    x.targetAgeWeeks, x.eligible, x.triggered]),
  [[26, 1, 2400, 25, true, false],
    [78, 2, 3600, 1, false, false],
    [130, 2, 3600, 18, false, false]]);
  assert.equal(run.landmarkFund.releaseValve.events, 0);
  assert.ok(run.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
});

test('per-target review week: deterministic schedule arithmetic', () => {
  // Iteration 25: week and threshold both scale with target price,
  // so the threshold stays a quarter of the target and the pace
  // cutoff stays 23.08/week (vs 34.62 for target-quarter at week 26).
  assert.deepEqual(B.paceReviewSchedule({ targetCost: 3600 }),
    { reviewWeek: 26, threshold: 600 });
  assert.deepEqual(B.paceReviewSchedule({ perTargetReviewWeek: true,
    targetCost: 2400 }), { reviewWeek: 26, threshold: 600 });
  assert.deepEqual(B.paceReviewSchedule({ perTargetReviewWeek: true,
    targetCost: 3600 }), { reviewWeek: 39, threshold: 900 });
  assert.deepEqual(B.paceReviewSchedule({ perTargetReviewWeek: true,
    targetCost: null }), { reviewWeek: 26, threshold: 600 });
  const { landmarkFund } = B.deterministic();
  assert.deepEqual(landmarkFund.releaseValve.perTargetReviewWeek, [
    { targetCost: 2400, reviewWeek: 26, below: 600, maxFiringFund: 525,
      maxPacePerWeek: 23.08, guardAgeWeeks: 25,
      pauseWeeksAfterReview: 26 },
    { targetCost: 3600, reviewWeek: 39, below: 900, maxFiringFund: 825,
      maxPacePerWeek: 23.08, guardAgeWeeks: 38,
      pauseWeeksAfterReview: 13 },
  ]);
});

test('per-target review week: default-off and 2,400-target identity', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true, weeks: 104 };
  const current = B.runYear(base);
  const explicit = B.runYear({ ...base,
    landmarkFundPerTargetReviewWeek: false });
  assert.equal(explicit.timber, current.timber);
  assert.deepEqual(explicit.catalogue.log, current.catalogue.log);
  assert.deepEqual(explicit.landmarkFund.releaseValve.reviewLog,
    current.landmarkFund.releaseValve.reviewLog);
  assert.equal(current.landmarkFund.releaseValve.perTargetReviewWeek,
    false);
  // At a 2,400 target the scaled schedule IS the declared schedule
  // (26wk/600, guard 25), so with era 2 off the variant replays the
  // declared trigger seed for seed, valve and rate-down alike.
  for (const mode of ['steady', 'quiet', 'random']) {
    for (let s = 0; s < 20; s++) {
      for (const extra of [{}, { landmarkFundPaceReviewMode: 'rate-down' }]) {
        const opts = { mode, seed: s, catalogueDepth: true,
          landmarkFund: true, landmarkFundReleaseValve: true,
          weeks: 156, ...extra };
        const off = B.runYear(opts);
        const on = B.runYear({ ...opts,
          landmarkFundPerTargetReviewWeek: true });
        assert.equal(on.timber, off.timber, `${mode} seed ${s}`);
        assert.deepEqual(on.catalogue.log, off.catalogue.log);
        assert.deepEqual(on.landmarkFund.releaseValve.reviewLog,
          off.landmarkFund.releaseValve.reviewLog);
      }
    }
  }
  // Composition with the discretionary band is rejected (the band
  // fixes week 26 and its own thresholds).
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBand: true,
    landmarkFundPerTargetReviewWeek: true }), TypeError);
});

test('per-target review week: declared premium target judged at week 39', () => {
  // Declared-target sensitivity as in iteration 24. Steady seed 7
  // has fund 825 at week 26 — below a quarter of 3,600, so the
  // target-quarter trigger fired there — but by the pace-equivalent
  // week 39 the fund is 1,275, above 900: no release, and the run
  // is strict-identical. The strict fund logs the scaled review
  // without acting on it.
  const declared = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, era2Catalogue: true, era2Unlock: 'immediate',
    landmarkFundTargetPreference: 'era2-first',
    era2PremiumLandmarkOnly: true, weeks: 156 };
  const valve = B.runYear({ ...declared,
    landmarkFundReleaseValve: true,
    landmarkFundPerTargetReviewWeek: true });
  const [review] = valve.landmarkFund.releaseValve.reviewLog;
  assert.deepEqual([review.week, review.targetId, review.targetCost,
    review.targetAgeWeeks, review.fundBefore, review.threshold,
    review.eligible, review.triggered],
  [39, 'aurora-hearth', 3600, 38, 1275, 900, true, false]);
  assert.equal(valve.landmarkFund.releaseValve.events, 0);
  assert.equal(valve.landmarkFund.releaseValve.perTargetReviewWeek, true);
  const strict = B.runYear(declared);
  assert.equal(valve.timber, strict.timber);
  assert.deepEqual(valve.catalogue.log, strict.catalogue.log);
  const strictLogged = B.runYear({ ...declared,
    landmarkFundPerTargetReviewWeek: true });
  assert.equal(strictLogged.timber, strict.timber);
  assert.deepEqual(strictLogged.catalogue.log, strict.catalogue.log);
  assert.equal(
    strictLogged.landmarkFund.releaseValve.reviewLog[0].week, 39);
  assert.ok(strictLogged.landmarkFund.releaseValve.reviewLog
    .every((x) => x.valveEnabled === false && x.triggered === false));
  // A genuinely slow pace still fires, at week 39: quiet seed 7 has
  // fund 600 (< 900) there, releases in full, and pauses only the
  // remaining 13 weeks of the year. Rate-down steps the rate at
  // week 39 instead of releasing.
  const quiet = { ...declared, mode: 'quiet', weeks: 52 };
  const quietValve = B.runYear({ ...quiet,
    landmarkFundReleaseValve: true,
    landmarkFundPerTargetReviewWeek: true });
  assert.deepEqual(quietValve.landmarkFund.releaseValve.releaseWeeks,
    [39]);
  assert.equal(quietValve.landmarkFund.releaseValve.totalReleased, 600);
  assert.ok(quietValve.weekly.slice(39, 52).every((w) => w.fundPaused
    && w.fundBalance === 0), 'release pauses earmarking to year-end');
  const quietRateDown = B.runYear({ ...quiet,
    landmarkFundReleaseValve: true,
    landmarkFundPerTargetReviewWeek: true,
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(quietRateDown.landmarkFund.releaseValve.events, 0);
  assert.deepEqual(
    quietRateDown.landmarkFund.releaseValve.rateRevoteWeeks, [39]);
  assert.equal(quietRateDown.weekly[39].fundRateEvery, 6);
});

test('per-target review week: natural unlock stays guard-blocked', () => {
  // Natural path (first-landmark unlock, full premium), smart seed
  // 7: the era-1 target is reviewed at week 26 as declared; the
  // premium targets are reviewed at week 39 of their years (91,
  // 143) but are still guard-blocked (ages 14 and 12 < 38) — the
  // later week does not manufacture eligible premium reviews.
  const run = B.runYear({ mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true,
    landmarkFundPerTargetReviewWeek: true, era2Catalogue: true,
    era2Premium: true, weeks: 156 });
  const log = run.landmarkFund.releaseValve.reviewLog;
  assert.deepEqual(log.map((x) => [x.week, x.targetEra, x.targetCost,
    x.targetAgeWeeks, x.threshold, x.eligible, x.triggered]),
  [[26, 1, 2400, 25, 600, true, false],
    [91, 2, 3600, 14, 900, false, false],
    [143, 2, 3600, 12, 900, false, false]]);
  assert.equal(run.landmarkFund.releaseValve.events, 0);
  assert.ok(run.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
});

test('rename to premium: deterministic guard-age arithmetic', () => {
  // Iteration 26: under the literal named-target guard a rename
  // after week 1 of a review year evades that year's review under
  // both schedules — fixed 600@26 needs age >= 25, per-target
  // 900@39 needs age >= 38, and both deadlines are week 1.
  assert.deepEqual(B.renameGuardAges(1), { renameWeek: 1,
    fixed: { reviewWeek: 26, targetAgeWeeks: 25, guardAgeWeeks: 25,
      eligible: true },
    perTarget: { reviewWeek: 39, targetAgeWeeks: 38,
      guardAgeWeeks: 38, eligible: true } });
  assert.deepEqual(B.renameGuardAges(14), { renameWeek: 14,
    fixed: { reviewWeek: 26, targetAgeWeeks: 12, guardAgeWeeks: 25,
      eligible: false },
    perTarget: { reviewWeek: 39, targetAgeWeeks: 25,
      guardAgeWeeks: 38, eligible: false } });
  // A week-27 rename misses the fixed review entirely (the cheaper
  // target was judged at week 26) and is guard-blocked at the
  // per-target week-39 review; its first eligible fixed review is
  // week 78 of the next year.
  assert.deepEqual(B.renameGuardAges(27), { renameWeek: 27,
    fixed: { reviewWeek: 78, targetAgeWeeks: 51, guardAgeWeeks: 25,
      eligible: true },
    perTarget: { reviewWeek: 39, targetAgeWeeks: 12,
      guardAgeWeeks: 38, eligible: false } });
  const { landmarkFund } = B.deterministic();
  assert.equal(landmarkFund.releaseValve.renameToPremium.fromCost, 2400);
  assert.equal(landmarkFund.releaseValve.renameToPremium.toCost, 3600);
  assert.deepEqual(
    landmarkFund.releaseValve.renameToPremium.guardAgesByRenameWeek
      .map((x) => x.renameWeek), [1, 14, 27, 40]);
});

test('rename to premium: default-off identity and inertness', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true, weeks: 156 };
  const current = B.runYear(base);
  const explicit = B.runYear({ ...base,
    landmarkFundRenameToPremiumWeek: null,
    landmarkFundRenameResetsGuard: true });
  assert.equal(explicit.timber, current.timber);
  assert.deepEqual(explicit.catalogue.log, current.catalogue.log);
  assert.deepEqual(explicit.landmarkFund.releaseValve.reviewLog,
    current.landmarkFund.releaseValve.reviewLog);
  assert.deepEqual(current.landmarkFund.rename,
    { week: null, resetsGuard: true, applied: false, log: [] });
  // Inert (logged not-applied, run unchanged) when era 2 is still
  // locked, when the target is already premium, and without the
  // catalogue.
  const declared = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, era2Catalogue: true,
    era2PremiumLandmarkOnly: true, weeks: 156 };
  for (const opts of [
    { ...declared, era2Unlock: 'first-landmark',
      landmarkFundTargetPreference: 'era1-first' },
    { ...declared, era2Unlock: 'immediate',
      landmarkFundTargetPreference: 'era2-first' },
  ]) {
    const off = B.runYear(opts);
    const on = B.runYear({ ...opts,
      landmarkFundRenameToPremiumWeek: 14 });
    assert.equal(on.landmarkFund.rename.applied, false);
    assert.equal(on.timber, off.timber);
    assert.deepEqual(on.catalogue.log, off.catalogue.log);
  }
  const noCatalogue = B.runYear({ mode: 'steady', seed: 7,
    landmarkFund: true, landmarkFundRenameToPremiumWeek: 14 });
  assert.equal(noCatalogue.landmarkFund.rename.applied, false);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundRenameToPremiumWeek: 0 }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady', weeks: 52,
    landmarkFundRenameToPremiumWeek: 53 }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundRenameToPremiumWeek: 14,
    landmarkFundRenameResetsGuard: 'yes' }), TypeError);
  assert.throws(() => B.runYear({ mode: 'steady',
    landmarkFundPaceBand: true,
    landmarkFundRenameToPremiumWeek: 14 }), TypeError);
});

test('rename to premium: fund carries over, guard reset evades year 1', () => {
  // Declared scenario: era 2 immediate + landmark-only premium +
  // era1-first naming, renamed at week 14 from the 2,400 Beacon
  // Garden to the 3,600 Aurora Hearth. Steady seed 7 carries a
  // 450 fund over; quiet seed 7 carries 75 and would have been
  // released at week 26 (fund 375 < 600) had it not renamed.
  const declared = { seed: 7, catalogueDepth: true,
    landmarkFund: true, era2Catalogue: true, era2Unlock: 'immediate',
    era2PremiumLandmarkOnly: true,
    landmarkFundTargetPreference: 'era1-first',
    landmarkFundRenameToPremiumWeek: 14, weeks: 156 };
  const steady = B.runYear({ ...declared, mode: 'steady',
    landmarkFundReleaseValve: true });
  assert.deepEqual(steady.landmarkFund.rename.log, [{
    week: 14, applied: true, fromId: 'beacon-garden', fromCost: 2400,
    toId: 'aurora-hearth', toCost: 3600, fundBalance: 450,
    resetsGuard: true, targetSinceWeekBefore: 1 }]);
  assert.equal(steady.weekly[13].fundTargetId, 'aurora-hearth');
  assert.deepEqual(steady.landmarkFund.releaseValve.reviewLog
    .map((x) => [x.week, x.targetCost, x.targetAgeWeeks, x.fundBefore,
      x.eligible, x.triggered]),
  [[26, 3600, 12, 825, false, false],
    [78, 3600, 64, 2700, true, false],
    [130, 2400, 8, 300, false, false]]);
  const quiet = B.runYear({ ...declared, mode: 'quiet',
    landmarkFundReleaseValve: true });
  assert.equal(quiet.landmarkFund.rename.log[0].fundBalance, 75);
  assert.deepEqual(quiet.landmarkFund.releaseValve.reviewLog
    .map((x) => [x.week, x.targetCost, x.targetAgeWeeks, x.fundBefore,
      x.eligible, x.triggered]),
  [[26, 3600, 12, 375, false, false],
    [78, 3600, 64, 1350, true, false],
    [130, 3600, 116, 2400, true, false]]);
  assert.equal(quiet.landmarkFund.releaseValve.events, 0);
  // Per-target timing does not rescue the year-1 review either:
  // judged at week 39, the renamed target is still guard-blocked
  // (age 25 < 38), so valve, per-target valve and rate-down are
  // all strict-identical on these seeds.
  for (const mode of ['steady', 'quiet']) {
    const strict = B.runYear({ ...declared, mode });
    for (const extra of [
      { landmarkFundReleaseValve: true },
      { landmarkFundReleaseValve: true,
        landmarkFundPerTargetReviewWeek: true },
      { landmarkFundReleaseValve: true,
        landmarkFundPaceReviewMode: 'rate-down' },
      { landmarkFundReleaseValve: true,
        landmarkFundPaceReviewMode: 'rate-down',
        landmarkFundPerTargetReviewWeek: true },
    ]) {
      const run = B.runYear({ ...declared, mode, ...extra });
      assert.equal(run.timber, strict.timber, mode);
      assert.deepEqual(run.catalogue.log, strict.catalogue.log);
      assert.equal(run.landmarkFund.releaseValve.paceReviewEvents, 0);
    }
  }
  const quietPerTarget = B.runYear({ ...declared, mode: 'quiet',
    landmarkFundReleaseValve: true,
    landmarkFundPerTargetReviewWeek: true });
  assert.equal(quietPerTarget.landmarkFund.releaseValve.reviewLog[0].week,
    39);
  assert.equal(
    quietPerTarget.landmarkFund.releaseValve.reviewLog[0].eligible,
    false);
});

test('rename to premium: guard-preserved clock and week-27 boundary', () => {
  const declared = { seed: 7, catalogueDepth: true,
    landmarkFund: true, era2Catalogue: true, era2Unlock: 'immediate',
    era2PremiumLandmarkOnly: true,
    landmarkFundTargetPreference: 'era1-first',
    landmarkFundRenameToPremiumWeek: 14, weeks: 156 };
  // Guard preserved (the clock follows the saving cycle): quiet
  // seed 7 is judged in year 1 under both schedules and released
  // (375 < 600 at week 26 fixed; 600 < 900 at week 39 per-target),
  // while rate-down steps the rate instead of releasing.
  const fixed = B.runYear({ ...declared, mode: 'quiet',
    landmarkFundRenameResetsGuard: false,
    landmarkFundReleaseValve: true });
  assert.deepEqual(fixed.landmarkFund.releaseValve.reviewLog
    .map((x) => [x.week, x.targetAgeWeeks, x.fundBefore, x.triggered]),
  [[26, 25, 375, true], [78, 77, 600, false], [130, 129, 1575, false]]);
  assert.deepEqual(fixed.landmarkFund.releaseValve.releaseWeeks, [26]);
  assert.equal(fixed.landmarkFund.releaseValve.totalReleased, 375);
  const perTarget = B.runYear({ ...declared, mode: 'quiet',
    landmarkFundRenameResetsGuard: false,
    landmarkFundReleaseValve: true,
    landmarkFundPerTargetReviewWeek: true });
  assert.deepEqual(perTarget.landmarkFund.releaseValve.releaseWeeks,
    [39, 91, 143]);
  const rateDown = B.runYear({ ...declared, mode: 'quiet',
    landmarkFundRenameResetsGuard: false,
    landmarkFundReleaseValve: true,
    landmarkFundPaceReviewMode: 'rate-down' });
  assert.equal(rateDown.landmarkFund.releaseValve.events, 0);
  assert.deepEqual(rateDown.landmarkFund.releaseValve.rateRevoteWeeks,
    [26]);
  // Week-27 boundary (guard reset): the cheaper target is judged
  // at week 26 first — quiet releases 375 and pauses — then the
  // rename applies to an empty fund, and per-target logs a
  // guard-blocked premium review at week 39 before triggering in
  // years 2-3.
  const late = { ...declared, mode: 'quiet',
    landmarkFundRenameToPremiumWeek: 27,
    landmarkFundReleaseValve: true };
  const lateFixed = B.runYear(late);
  assert.equal(lateFixed.landmarkFund.rename.log[0].fundBalance, 0);
  assert.deepEqual(lateFixed.landmarkFund.releaseValve.reviewLog
    .map((x) => [x.week, x.targetCost, x.triggered]),
  [[26, 2400, true], [78, 3600, false], [130, 3600, false]]);
  const latePerTarget = B.runYear({ ...late,
    landmarkFundPerTargetReviewWeek: true });
  assert.deepEqual(latePerTarget.landmarkFund.releaseValve.reviewLog
    .map((x) => [x.week, x.targetCost, x.targetAgeWeeks, x.eligible,
      x.triggered]),
  [[26, 2400, 25, true, true], [39, 3600, 12, false, false],
    [91, 3600, 64, true, true], [143, 3600, 116, true, true]]);
  assert.ok(latePerTarget.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
});

test('era-3 catalogue: 12 builds, 4/branch, mirror tier costs, unique slots', () => {
  // Iteration 27: era 3 is one build per tier per branch at charter
  // indicative costs (the mirror-price control — only unlock timing
  // varies); slots are unique across eras 1-3, seasonal and
  // repeatable lines.
  assert.equal(B.ERA3_CATALOGUE.length, 12);
  const tierCosts = { decor: 75, medium: 300, major: 900, landmark: 2400 };
  const ids = new Set([...B.CATALOGUE, ...B.ERA2_CATALOGUE].map((b) => b.id));
  const slots = new Set([
    ...B.CATALOGUE.map((b) => b.slotId),
    ...B.ERA2_CATALOGUE.map((b) => b.slotId),
    ...B.SEASONAL_PROJECTS.map((p) => p.slotId),
    ...B.REPEATABLE_MEDIUM_PROJECTS.map((p) => p.slotId),
  ]);
  for (const branch of ['Hearth', 'Making', 'Memory']) {
    const builds = B.ERA3_CATALOGUE.filter((b) => b.branch === branch);
    assert.equal(builds.length, 4, branch);
    assert.deepEqual(builds.map((b) => b.tier).sort(),
      ['decor', 'landmark', 'major', 'medium'], branch);
    assert.equal(builds.reduce((a, b) => a + b.cost, 0), 3675, branch);
  }
  for (const b of B.ERA3_CATALOGUE) {
    assert.equal(b.cost, tierCosts[b.tier], b.id);
    assert.equal(b.era, 3, b.id);
    assert.ok(!ids.has(b.id), `unique id ${b.id}`); ids.add(b.id);
    assert.ok(!slots.has(b.slotId), `unique slot ${b.slotId}`); slots.add(b.slotId);
    assert.equal(E.checkDioramaUnlock(b).ok, true, `${b.id} passes Diorama Law`);
  }
  const { era3 } = B.deterministic();
  assert.equal(era3.builds, 12);
  assert.equal(era3.totalCost, 11025);
  assert.equal(era3.combinedBuilds, 48);
  assert.equal(era3.combinedTotalCost, 35325);
  assert.deepEqual(era3.unlocks, ['first-era2-landmark',
    'all-era2-landmarks', 'era2-exhausted',
    'era2-exhausted-delayed-26', 'immediate']);
  assert.equal(era3.delayWeeks, 26);
  assert.equal(B.ERA3_DELAY_WEEKS, 26);
});

test('era-3: default identity and inert without both companion catalogues', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    era2Catalogue: true, weeks: 156 };
  const current = B.runYear(base);
  const explicitOff = B.runYear({ ...base, era3Catalogue: false,
    era3Unlock: 'first-era2-landmark' });
  assert.equal(explicitOff.timber, current.timber);
  assert.deepEqual(explicitOff.purchases, current.purchases);
  assert.deepEqual(explicitOff.catalogue.log, current.catalogue.log);
  assert.deepEqual(explicitOff.weekly.map((w) => w.timberBalance),
    current.weekly.map((w) => w.timberBalance));
  assert.equal(explicitOff.catalogue.era3.enabled, false);
  assert.equal(explicitOff.catalogue.era3.unlockedWeek, null);
  assert.equal(explicitOff.catalogue.era3.scheduledWeek, null);
  assert.equal(explicitOff.catalogue.era3.builtCount, 0);
  // Inert without era 2 (its unlock triggers are era-2 events) and
  // without the catalogue: both replay the era-3-off run exactly.
  const noEra2 = B.runYear({ ...base, era2Catalogue: false });
  const noEra2Era3 = B.runYear({ ...base, era2Catalogue: false,
    era3Catalogue: true });
  assert.equal(noEra2Era3.catalogue.era3.enabled, false);
  assert.equal(noEra2Era3.timber, noEra2.timber);
  assert.deepEqual(noEra2Era3.catalogue.log, noEra2.catalogue.log);
  const deep = B.runYear({ mode: 'steady', seed: 7 });
  const deepEra3 = B.runYear({ mode: 'steady', seed: 7,
    era2Catalogue: true, era3Catalogue: true });
  assert.equal(deepEra3.catalogue.era3.enabled, false);
  assert.equal(deepEra3.timber, deep.timber);
  assert.deepEqual(deepEra3.purchases, deep.purchases);
  assert.throws(() => B.runYear({ mode: 'steady', era3Unlock: 'later' }),
    TypeError);
});

test('era-3: unlocks at the first era-2 landmark, never before, fund continues', () => {
  // Smart seed 7 buys its first era-2 landmark in week 82; era 3
  // unlocks that week, era-3 purchases follow, and by week 208 the
  // whole 48-build catalogue is built (exhausted week 178) with no
  // fund target left.
  const run = B.runYear({ mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, weeks: 208 });
  assert.equal(run.catalogue.era3.enabled, true);
  assert.equal(run.catalogue.era3.unlockedWeek, 82);
  const firstEra2Landmark = run.catalogue.log
    .find((x) => x.era === 2 && x.tier === 'landmark');
  assert.equal(firstEra2Landmark.week, 82);
  const era3Log = run.catalogue.log.filter((x) => x.era === 3);
  assert.equal(era3Log.length, 12);
  assert.ok(era3Log.every((x) => x.week > 82), 'no era-3 buy before unlock');
  assert.equal(run.catalogue.era3.builtCount, 12);
  assert.equal(run.catalogue.era2.era1BuiltCount
    + run.catalogue.era3.era2BuiltCount + era3Log.length,
  run.catalogue.builtCount);
  assert.equal(run.catalogue.builtCount, 48);
  assert.equal(run.catalogue.remainingCount, 0);
  assert.equal(run.catalogue.catalogueExhaustedWeek, 178);
  assert.equal(run.landmarkFund.targetId, null,
    'no target once every landmark is built');
  assert.equal(run.timberEarnedTotal - run.timberSpentTotal, run.timber);
  assert.ok(run.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
  // A village that never buys an era-2 landmark never unlocks
  // era 3 and replays the era-3-off run exactly (quiet seed 7).
  const quietBase = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    era2Catalogue: true, weeks: 156 };
  const quietOff = B.runYear(quietBase);
  const quietOn = B.runYear({ ...quietBase, era3Catalogue: true });
  assert.equal(quietOn.catalogue.era3.unlockedWeek, null);
  assert.equal(quietOn.catalogue.era3.builtCount, 0);
  assert.equal(quietOn.timber, quietOff.timber);
  assert.deepEqual(quietOn.purchases, quietOff.purchases);
  assert.deepEqual(quietOn.catalogue.log, quietOff.catalogue.log);
});

test('era-3: unlock-timing sensitivities bound the declared mechanism', () => {
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, weeks: 208 };
  // Immediate: era 3 is available from week 1 (a deeper catalogue),
  // so era-3 builds precede the first era-2 landmark.
  const immediate = B.runYear({ ...smart, era3Unlock: 'immediate' });
  assert.equal(immediate.catalogue.era3.unlockedWeek, 0);
  const firstEra3 = immediate.catalogue.log.find((x) => x.era === 3);
  const firstEra2Landmark = immediate.catalogue.log
    .find((x) => x.era === 2 && x.tier === 'landmark');
  assert.ok(firstEra3.week < firstEra2Landmark.week);
  // All-era-2-landmarks: era 3 opens only at the third era-2
  // landmark (week 119 for smart seed 7).
  const all = B.runYear({ ...smart, era3Unlock: 'all-era2-landmarks' });
  assert.equal(all.catalogue.era3.unlockedWeek, 119);
  const era2Landmarks = all.catalogue.log
    .filter((x) => x.era === 2 && x.tier === 'landmark');
  assert.equal(era2Landmarks[2].week, 119);
  assert.ok(all.catalogue.log.filter((x) => x.era === 3)
    .every((x) => x.week > 119));
  // Era-2-exhausted: era 3 opens the week the last era-2 build is
  // bought (week 140); era-3 buys start the following gathering,
  // and the fund — targetless since the last landmark — names an
  // era-3 landmark at unlock.
  const exhausted = B.runYear({ ...smart, era3Unlock: 'era2-exhausted' });
  assert.equal(exhausted.catalogue.era3.unlockedWeek, 140);
  const era2Log = exhausted.catalogue.log.filter((x) => x.era === 2);
  assert.equal(era2Log.length, 12);
  assert.equal(era2Log[11].week, 140);
  assert.ok(exhausted.catalogue.log.filter((x) => x.era === 3)
    .every((x) => x.week > 140));
  assert.ok(B.ERA3_CATALOGUE.some((b) => b.id
    === exhausted.weekly[140].fundTargetId && b.tier === 'landmark'),
  'fund names an era-3 landmark the week after unlock');
  // Delayed: the sink arrives a half-year after exhaustion
  // (week 166); nothing era-3 is bought during the lag, the fund
  // has no target throughout it, and naming resumes at unlock.
  const delayed = B.runYear({ ...smart,
    era3Unlock: 'era2-exhausted-delayed-26' });
  assert.equal(delayed.catalogue.era3.scheduledWeek, 166);
  assert.equal(delayed.catalogue.era3.unlockedWeek, 166);
  assert.ok(delayed.catalogue.log.filter((x) => x.era === 3)
    .every((x) => x.week >= 166));
  assert.ok(delayed.weekly.slice(140, 165)
    .every((w) => w.fundTargetId === null),
  'no fund target during the charter lag');
  assert.ok(B.ERA3_CATALOGUE.some((b) => b.id
    === delayed.weekly[165].fundTargetId && b.tier === 'landmark'),
  'fund names an era-3 landmark when the lag elapses');
  assert.equal(delayed.timberEarnedTotal - delayed.timberSpentTotal,
    delayed.timber);
});

test('repeatable landmark: mirror price, rotating branches, unique slot', () => {
  // Iteration 28: one repeatable landmark-tier sink at the mirror
  // landmark price; the named target rotates branch per cycle and
  // its slot is unique across the finite catalogues / seasonal /
  // repeatable-medium lines.
  assert.equal(B.REPEATABLE_LANDMARK.cost, 2400);
  assert.equal(B.REPEATABLE_LANDMARK.tier, 'landmark');
  assert.deepEqual(B.REPEATABLE_LANDMARK_BRANCHES,
    ['Hearth', 'Making', 'Memory']);
  assert.deepEqual(B.REPEATABLE_LANDMARK_UNLOCKS,
    ['all-landmarks', 'catalogue-exhausted']);
  const slots = new Set([
    ...B.CATALOGUE.map((b) => b.slotId),
    ...B.ERA2_CATALOGUE.map((b) => b.slotId),
    ...B.ERA3_CATALOGUE.map((b) => b.slotId),
    ...B.SEASONAL_PROJECTS.map((p) => p.slotId),
    ...B.REPEATABLE_MEDIUM_PROJECTS.map((p) => p.slotId),
  ]);
  assert.ok(!slots.has(B.REPEATABLE_LANDMARK.slotId), 'unique slot');
  const item = { ...B.REPEATABLE_LANDMARK, branch: 'Hearth',
    name: 'Next Hearth Landmark' };
  assert.equal(E.checkDioramaUnlock(item).ok, true,
    'passes Diorama Law');
  const { repeatableLandmark } = B.deterministic();
  assert.equal(repeatableLandmark.cost, 2400);
  assert.deepEqual(repeatableLandmark.unlocks,
    ['all-landmarks', 'catalogue-exhausted']);
  assert.equal(repeatableLandmark.bundlesToFullyFund, 128);
  assert.equal(repeatableLandmark.cyclesToAbsorbEra3, 4.59);
});

test('repeatable landmark: default identity and inert without the catalogue', () => {
  const base = { mode: 'steady', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    era2Catalogue: true, weeks: 156 };
  const current = B.runYear(base);
  const explicitOff = B.runYear({ ...base, repeatableLandmark: false,
    repeatableLandmarkUnlock: 'all-landmarks' });
  assert.equal(explicitOff.timber, current.timber);
  assert.deepEqual(explicitOff.purchases, current.purchases);
  assert.deepEqual(explicitOff.catalogue.log, current.catalogue.log);
  assert.deepEqual(explicitOff.weekly.map((w) => w.timberBalance),
    current.weekly.map((w) => w.timberBalance));
  assert.equal(explicitOff.catalogue.repeatableLandmark.enabled, false);
  assert.equal(explicitOff.catalogue.repeatableLandmark.unlockedWeek, null);
  assert.equal(explicitOff.catalogue.repeatableLandmark.bought, 0);
  // Inert without the finite catalogue (the deep catalogue's
  // generic next landmark already repeats).
  const deep = B.runYear({ mode: 'steady', seed: 7 });
  const deepRep = B.runYear({ mode: 'steady', seed: 7,
    repeatableLandmark: true });
  assert.equal(deepRep.catalogue.repeatableLandmark.enabled, false);
  assert.equal(deepRep.timber, deep.timber);
  assert.deepEqual(deepRep.purchases, deep.purchases);
  assert.throws(() => B.runYear({ mode: 'steady',
    repeatableLandmarkUnlock: 'later' }), TypeError);
});

test('repeatable landmark: unlocks at the last finite landmark, fund never targetless', () => {
  // Smart seed 7 buys its sixth finite landmark in week 119; the
  // sink unlocks that week, the fund names the first repeatable
  // cycle immediately, and seven cycles follow by week 208 with
  // zero targetless weeks (90 without the sink).
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true, weeks: 208 };
  const none = B.runYear(smart);
  const run = B.runYear({ ...smart, repeatableLandmark: true });
  assert.equal(run.catalogue.repeatableLandmark.enabled, true);
  assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 119);
  const finiteLandmarks = run.catalogue.log
    .filter((x) => x.tier === 'landmark' && !x.repeatableLandmark);
  assert.equal(finiteLandmarks.length, 6);
  assert.equal(finiteLandmarks[5].week, 119);
  const repLog = run.catalogue.log.filter((x) => x.repeatableLandmark);
  assert.equal(repLog.length, 7);
  assert.ok(repLog.every((x) => x.week > 119 && x.cost === 2400),
    'no repeatable buy before unlock, mirror price throughout');
  assert.deepEqual(repLog.map((x) => x.branch),
    ['Hearth', 'Making', 'Memory', 'Hearth', 'Making', 'Memory',
      'Hearth'], 'named branch rotates per cycle');
  assert.deepEqual(repLog.map((x) => x.cycle), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(run.catalogue.builtCount, 36,
    'finite built count excludes repeatable cycles');
  assert.equal(run.catalogue.catalogueExhaustedWeek,
    none.catalogue.catalogueExhaustedWeek,
    'finite exhaustion week unchanged for this seed');
  assert.equal(run.purchases.landmark, 13);
  assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
  assert.equal(none.weekly.filter((w) => !w.fundTargetId).length, 90);
  assert.equal(run.landmarkFund.targetId, 'repeatable-next-landmark');
  assert.equal(run.landmarkFund.targetEra, 'repeatable');
  assert.equal(run.timberEarnedTotal - run.timberSpentTotal, run.timber);
  assert.ok(run.weekly.every((w) => w.fundBalance >= 0
    && w.fundBalance <= w.timberBalance && w.freeBalance >= 0));
  // A village that never finishes the finite landmarks never
  // unlocks the sink and replays the sink-off run exactly.
  const quietBase = { mode: 'quiet', seed: 7, catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    era2Catalogue: true, weeks: 156 };
  const quietOff = B.runYear(quietBase);
  const quietOn = B.runYear({ ...quietBase, repeatableLandmark: true });
  assert.equal(quietOn.catalogue.repeatableLandmark.unlockedWeek, null);
  assert.equal(quietOn.catalogue.repeatableLandmark.bought, 0);
  assert.equal(quietOn.timber, quietOff.timber);
  assert.deepEqual(quietOn.catalogue.log, quietOff.catalogue.log);
});

test('repeatable landmark: exhausted gate, era-3 composition, delayed-era-3 cover', () => {
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    repeatableLandmark: true, weeks: 208 };
  // Catalogue-exhausted gate: the sink waits for the last finite
  // build (week 142), leaving the fund targetless in between.
  const exhausted = B.runYear({ ...smart,
    repeatableLandmarkUnlock: 'catalogue-exhausted' });
  assert.equal(exhausted.catalogue.repeatableLandmark.unlockedWeek, 142);
  assert.equal(exhausted.catalogue.catalogueExhaustedWeek, 142);
  assert.equal(exhausted.weekly.filter((w) => !w.fundTargetId).length, 23);
  assert.equal(exhausted.catalogue.repeatableLandmark.bought, 7);
  // Composition with finite era 3: era 3 first (48 finite builds),
  // then repeatable cycles — no targetless weeks, unlike era 3
  // alone, which exhausts and goes targetless again.
  const era3Only = B.runYear({ ...smart, repeatableLandmark: false,
    era3Catalogue: true });
  const composed = B.runYear({ ...smart, era3Catalogue: true });
  assert.equal(composed.catalogue.builtCount, 48);
  assert.equal(composed.catalogue.repeatableLandmark.bought, 2);
  assert.equal(composed.weekly.filter((w) => !w.fundTargetId).length, 0);
  assert.ok(era3Only.weekly.filter((w) => !w.fundTargetId).length > 0);
  assert.ok(composed.timber < era3Only.timber);
  // Delayed era 3 + repeatable sink: locked era-3 landmarks do
  // not block the sink, so the charter lag has no targetless
  // weeks, and finite era-3 landmarks resume naming priority
  // once era 3 unlocks and the current cycle is bought.
  const delayed = B.runYear({ ...smart, era3Catalogue: true,
    era3Unlock: 'era2-exhausted-delayed-26' });
  assert.equal(delayed.catalogue.repeatableLandmark.unlockedWeek, 119);
  assert.equal(delayed.weekly.filter((w) => !w.fundTargetId).length, 0);
  assert.equal(delayed.landmarkFund.targetEra, 3);
  assert.equal(delayed.timberEarnedTotal - delayed.timberSpentTotal,
    delayed.timber);
  // Aggregate summary carries the sink (enabled / bought / unlock).
  const agg = B.summarise([composed, delayed]);
  assert.equal(agg.timber.repeatableLandmark.enabled, true);
  assert.equal(agg.timber.repeatableLandmark.unlockedPct, 100);
  assert.ok(agg.timber.repeatableLandmark.bought.mean > 0);
});

test('repeatable landmark price: default is the 2,400 mirror, menu arithmetic', () => {
  // Iteration 29: repeatableLandmarkCost parameterises the cycle
  // price for sensitivity only; the default (and explicit 2,400)
  // is iteration 28 seed-for-seed, and the price is excluded from
  // the seed hash so prices replay paired village weeks.
  assert.deepEqual(B.REPEATABLE_LANDMARK_PRICES,
    [900, 1500, 2400, 3600, 4800]);
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    repeatableLandmark: true, weeks: 208 };
  const dflt = B.runYear(smart);
  const explicit = B.runYear({ ...smart, repeatableLandmarkCost: 2400 });
  assert.equal(dflt.catalogue.repeatableLandmark.cost, 2400);
  assert.equal(explicit.timber, dflt.timber);
  assert.deepEqual(explicit.purchases, dflt.purchases);
  assert.deepEqual(explicit.catalogue.log, dflt.catalogue.log);
  assert.deepEqual(explicit.weekly.map((w) => w.timberBalance),
    dflt.weekly.map((w) => w.timberBalance));
  // Price set but sink off: still inert, outcomes unchanged.
  const off = B.runYear({ ...smart, repeatableLandmark: false });
  const offPriced = B.runYear({ ...smart, repeatableLandmark: false,
    repeatableLandmarkCost: 900 });
  assert.equal(offPriced.timber, off.timber);
  assert.deepEqual(offPriced.catalogue.log, off.catalogue.log);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCost: 0 }), TypeError);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCost: -900 }), TypeError);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCost: NaN }), TypeError);
  const { priceSensitivity } = B.deterministic().repeatableLandmark;
  assert.deepEqual(priceSensitivity.map((x) => x.cost),
    [900, 1500, 2400, 3600, 4800]);
  assert.deepEqual(priceSensitivity.map((x) => x.bundlesToFullyFund),
    [48, 80, 128, 192, 256]);
  assert.deepEqual(priceSensitivity.map((x) => x.cyclesToAbsorbEra3),
    [12.25, 7.35, 4.59, 3.06, 2.3]);
  assert.deepEqual(
    priceSensitivity.map((x) => x.paceReviewThresholdShare),
    [0.67, 0.4, 0.25, 0.17, 0.13]);
});

test('repeatable landmark price: cheap cycles inflate count, dear cycles idle', () => {
  // Smart seed 7 (unlock week 119 at every price — the price cannot
  // move the gate): a 900 cycle buys 19 landmarks by week 208 and
  // ends at 450, a 4,800 cycle buys 3 and ends at 3,300; seasonal
  // redress is untouched (12) at both ends of the menu, the fund
  // never goes targetless, and finite built stays 36 throughout.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    repeatableLandmark: true, weeks: 208 };
  const cheap = B.runYear({ ...smart, repeatableLandmarkCost: 900 });
  const dear = B.runYear({ ...smart, repeatableLandmarkCost: 4800 });
  for (const [run, cost, cycles, end] of [[cheap, 900, 19, 450],
    [dear, 4800, 3, 3300]]) {
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 119);
    assert.equal(run.catalogue.repeatableLandmark.cost, cost);
    assert.equal(run.catalogue.repeatableLandmark.bought, cycles);
    assert.equal(run.catalogue.repeatableLandmark.spend, cycles * cost);
    assert.equal(run.timber, end);
    assert.equal(run.catalogue.builtCount, 36);
    assert.equal(run.catalogue.seasonalProjectsBought, 12);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
    assert.ok(run.catalogue.log.filter((x) => x.repeatableLandmark)
      .every((x) => x.cost === cost && x.tier === 'landmark'));
    assert.equal(run.landmarkFund.targetCost, cost);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  assert.ok(cheap.weekly.filter((w) => w.freeBalance > 900).length
    < dear.weekly.filter((w) => w.freeBalance > 900).length,
  'dearer cycles leave free Timber over 900 longer');
  // Composition with era 3 (all-era2-landmarks gate): price moves
  // only the tail — 48 finite builds and unlock week 176 at every
  // price, cycles 7 / 2 / 1 at 900 / 2,400 / 4,800.
  const composed = [900, 2400, 4800].map((cost) => B.runYear({
    ...smart, era3Catalogue: true,
    era3Unlock: 'all-era2-landmarks', repeatableLandmarkCost: cost }));
  assert.deepEqual(composed.map((r) => r.catalogue.builtCount),
    [48, 48, 48]);
  assert.deepEqual(composed.map(
    (r) => r.catalogue.repeatableLandmark.unlockedWeek), [176, 176, 176]);
  assert.deepEqual(composed.map(
    (r) => r.catalogue.repeatableLandmark.bought), [7, 2, 1]);
  assert.ok(composed.every(
    (r) => r.weekly.filter((w) => !w.fundTargetId).length === 0));
  const agg = B.summarise(composed);
  assert.equal(agg.timber.repeatableLandmark.cost.mean, 2700);
});

test('repeatable landmark variants: pricing arithmetic, validation, default identity', () => {
  // Iteration 30: escalation (+25%/cycle, nearest 75) and the
  // cheap cap (2/year at 900, then 2,400 overflow or hard cap)
  // are opt-in; defaults (0 / null / null) are iteration 29's
  // flat price seed-for-seed.
  const { cycleVariants } = B.deterministic().repeatableLandmark;
  assert.equal(cycleVariants.escalation, 0.25);
  assert.equal(cycleVariants.cheapCapPerYear, 2);
  assert.equal(cycleVariants.overflowCost, 2400);
  assert.deepEqual(cycleVariants.escalatingFrom900,
    [900, 1125, 1425, 1725, 2175, 2775, 3450, 4275, 5400, 6675]);
  assert.deepEqual(cycleVariants.escalatingFrom2400.slice(0, 4),
    [2400, 3000, 3750, 4725]);
  assert.deepEqual(cycleVariants.cheapCapYearPrices,
    [900, 900, 2400, 2400, 2400, 2400]);
  assert.deepEqual(cycleVariants.hardCapYearPrices,
    [900, 900, null, null]);
  assert.equal(B.repeatableLandmarkCycleCost({ baseCost: 900 }), 900);
  assert.equal(B.repeatableLandmarkCycleCost(
    { baseCost: 900, cycle: 5, escalation: 0.25 }), 2775);
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    repeatableLandmark: true, weeks: 208 };
  const dflt = B.runYear(smart);
  const explicit = B.runYear({ ...smart,
    repeatableLandmarkEscalation: 0,
    repeatableLandmarkCheapCapPerYear: null,
    repeatableLandmarkOverflowCost: null });
  assert.equal(explicit.timber, dflt.timber);
  assert.deepEqual(explicit.catalogue.log, dflt.catalogue.log);
  assert.deepEqual(explicit.weekly.map((w) => w.timberBalance),
    dflt.weekly.map((w) => w.timberBalance));
  assert.equal(dflt.catalogue.repeatableLandmark.escalation, 0);
  assert.equal(dflt.catalogue.repeatableLandmark.cheapCapPerYear, null);
  assert.equal(dflt.catalogue.repeatableLandmark.nextCycleCost, 2400);
  // Variants set but sink off: still inert.
  const off = B.runYear({ ...smart, repeatableLandmark: false });
  const offVariant = B.runYear({ ...smart, repeatableLandmark: false,
    repeatableLandmarkCost: 900, repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 2400 });
  assert.equal(offVariant.timber, off.timber);
  assert.deepEqual(offVariant.catalogue.log, off.catalogue.log);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkEscalation: -0.25 }), TypeError);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCheapCapPerYear: 0 }), TypeError);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCheapCapPerYear: 1.5 }), TypeError);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkOverflowCost: 2400 }), TypeError,
  'overflow without a cheap cap is rejected');
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 0 }), TypeError);
});

test('repeatable landmark variants: escalation overshoots, cap+overflow rations cheap cycles', () => {
  // Smart seed 7 (unlock week 119 in every arm — variants price
  // the tail, they cannot move the gate): escalating from 900
  // buys 7 cycles at rising prices and ends holding more than
  // flat 2,400 (900); cap 2/year + 2,400 overflow buys 9 cycles
  // with at most 2 cheap in any year and no targetless weeks.
  // Built (36) and seasonal (12) are untouched in both.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    repeatableLandmark: true, weeks: 208 };
  const esc = B.runYear({ ...smart, repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25 });
  const escLog = esc.catalogue.log.filter((x) => x.repeatableLandmark);
  assert.deepEqual(escLog.map((x) => x.cost),
    [900, 1125, 1425, 1725, 2175, 2775, 3450]);
  assert.equal(esc.catalogue.repeatableLandmark.spend,
    escLog.reduce((a, x) => a + x.cost, 0));
  assert.equal(esc.catalogue.repeatableLandmark.nextCycleCost, 4275);
  assert.equal(esc.timber, 3450);
  assert.ok(esc.timber > B.runYear(smart).timber,
    'escalation ends holding more than flat 2,400 for this seed');
  const cap = B.runYear({ ...smart, repeatableLandmarkCost: 900,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 2400 });
  const capLog = cap.catalogue.log.filter((x) => x.repeatableLandmark);
  assert.deepEqual(capLog.map((x) => x.cost),
    [900, 900, 2400, 2400, 900, 900, 2400, 2400, 2400],
  'cheap allowance renews each year, overflow at the mirror price');
  assert.ok(Object.values(cap.catalogue.repeatableLandmark.boughtByYear)
    .every((n) => n >= 1));
  for (const year of [2, 3]) {
    assert.equal(capLog.filter((x) => x.cost === 900
      && Math.floor((x.week - 1) / 52) === year).length, 2,
    'at most 2 cheap cycles per year');
  }
  assert.equal(cap.weekly.filter((w) => !w.fundTargetId).length, 0);
  assert.equal(cap.landmarkFund.targetCost, 2400,
    'next cycle after the cheap allowance is the overflow price');
  for (const run of [esc, cap]) {
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 119);
    assert.equal(run.catalogue.builtCount, 36);
    assert.equal(run.catalogue.seasonalProjectsBought, 12);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  const agg = B.summarise([esc, cap]);
  assert.equal(agg.timber.repeatableLandmark.escalation.mean, 0.13);
  assert.equal(agg.timber.repeatableLandmark.cheapCapPerYear.mean, 1);
  assert.equal(agg.timber.repeatableLandmark.overflowCost.mean, 1200);
});

test('repeatable landmark variants: hard cap strands the fund, escalation from mirror idles', () => {
  // Smart seed 7: a hard 2/year cap at 900 (no overflow) buys
  // only 4 cycles, leaves the fund targetless 79 weeks and ends
  // at 13,800 — the overflow price is load-bearing. Escalating
  // from the 2,400 mirror buys 4 cycles and ends at 3,825,
  // worse than flat 2,400 (7 cycles, 900) on every drain metric.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    repeatableLandmark: true, weeks: 208 };
  const hard = B.runYear({ ...smart, repeatableLandmarkCost: 900,
    repeatableLandmarkCheapCapPerYear: 2 });
  assert.equal(hard.catalogue.repeatableLandmark.bought, 4);
  assert.equal(hard.weekly.filter((w) => !w.fundTargetId).length, 79);
  assert.equal(hard.timber, 13800);
  assert.equal(hard.catalogue.repeatableLandmark.nextCycleCost, null);
  assert.equal(hard.landmarkFund.targetId, null);
  assert.equal(hard.catalogue.builtCount, 36);
  assert.equal(hard.catalogue.seasonalProjectsBought, 12);
  const escMirror = B.runYear({ ...smart,
    repeatableLandmarkEscalation: 0.25 });
  assert.deepEqual(escMirror.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [2400, 3000, 3750, 4725]);
  assert.equal(escMirror.timber, 3825);
  assert.ok(escMirror.weekly.filter((w) => w.freeBalance > 900).length
    > B.runYear(smart).weekly.filter((w) => w.freeBalance > 900).length,
  'escalating from the mirror idles free Timber longer than flat');
});

test('cap+overflow composes with era 3: tail priced, invariants intact', () => {
  // Iteration 32: era-3 composition (all-era2-landmarks gate +
  // repeatable tail) under cap 2/year at 900 + 2,400 overflow vs
  // the flat 2,400 mirror. Smart seed 7: era 3 finishes (48 finite
  // builds) and the sink unlocks week 176 in both arms — the cap
  // prices only the tail. Cap buys 4 cycles (900/900 cheap
  // allowance, then 2,400 overflow) vs flat's 2, ends at 0 vs
  // 1,425; seasonal (12) and zero targetless weeks are unchanged.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 208 };
  const capOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 2400 };
  const flat = B.runYear(smart);
  const cap = B.runYear({ ...smart, ...capOpts });
  for (const run of [flat, cap]) {
    assert.equal(run.catalogue.builtCount, 48);
    assert.equal(run.catalogue.era3.builtCount, 12);
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 176);
    assert.equal(run.catalogue.seasonalProjectsBought, 12);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  assert.deepEqual(flat.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [2400, 2400]);
  assert.equal(flat.timber, 1425);
  const capLog = cap.catalogue.log.filter((x) => x.repeatableLandmark);
  assert.deepEqual(capLog.map((x) => x.cost), [900, 900, 2400, 2400],
    'cheap allowance first, overflow at the mirror price');
  assert.ok(capLog.every((x) => x.week > 176),
    'no cycle before the last finite (era-3) landmark');
  assert.equal(cap.timber, 0);
  assert.equal(cap.purchases.landmark, 13);
  assert.equal(flat.purchases.landmark, 11);
  // A steady village never unlocks the sink inside the composition
  // by week 208 (era-3 landmarks remain), so cap+overflow replays
  // the flat-mirror run exactly — pre-chartering it is free.
  const steady = { ...smart, mode: 'steady', smartFarming: false };
  const steadyFlat = B.runYear(steady);
  const steadyCap = B.runYear({ ...steady, ...capOpts });
  assert.equal(steadyCap.catalogue.repeatableLandmark.unlockedWeek,
    null);
  assert.equal(steadyCap.catalogue.repeatableLandmark.bought, 0);
  assert.equal(steadyCap.timber, steadyFlat.timber);
  assert.deepEqual(steadyCap.catalogue.log, steadyFlat.catalogue.log);
});

test('cap+overflow in composition: cheap ration renews, never strands', () => {
  // Iteration 32, longer horizon: smart seed 7 to week 260. The
  // cheap allowance renews at the year boundary (900s in weeks
  // 212/216 after the 2,400 overflow cycles of year 4), at most 2
  // cheap cycles land in any 52-week year, and the fund is never
  // targetless — unlike the hard cap (iteration 30). Built (48)
  // and seasonal (16) match the flat mirror exactly for this seed.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 260 };
  const cap = B.runYear({ ...smart, repeatableLandmarkCost: 900,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 2400 });
  const flat = B.runYear(smart);
  const capLog = cap.catalogue.log.filter((x) => x.repeatableLandmark);
  assert.deepEqual(capLog.map((x) => x.cost),
    [900, 900, 2400, 2400, 900, 900, 2400, 2400, 2400]);
  const cheapByYear = {};
  for (const x of capLog) if (x.cost === 900) {
    const year = Math.floor((x.week - 1) / 52);
    cheapByYear[year] = (cheapByYear[year] || 0) + 1;
  }
  assert.ok(Object.values(cheapByYear).every((n) => n <= 2),
    'at most 2 cheap cycles per year in composition');
  assert.equal(cap.weekly.filter((w) => !w.fundTargetId).length, 0);
  assert.equal(cap.catalogue.builtCount, flat.catalogue.builtCount);
  assert.equal(cap.catalogue.seasonalProjectsBought,
    flat.catalogue.seasonalProjectsBought);
  assert.ok(cap.catalogue.repeatableLandmark.bought
    > flat.catalogue.repeatableLandmark.bought,
  'cap buys more cycles than the flat mirror over 260 weeks');
});

test('escalation composes with era 3: tail priced, invariants intact', () => {
  // Iteration 34: iteration 30's escalation (+25% per cycle,
  // rounded to the nearest 75) composed with iteration 28/32's
  // charter (era 3 behind the all-era2-landmarks gate, repeatable
  // tail behind the last finite landmark). Smart seed 7: era 3
  // finishes (48 finite builds) and the sink unlocks week 176 in
  // every arm — escalation prices only the tail. From 900 it buys
  // 4 cycles by week 208 (900/1,125/1,425/1,725) vs flat 2,400's
  // 2, ends at 1,275 vs 1,425 with fewer free->900 weeks (40 vs
  // 50); from 2,400 it buys the same 2 cycles dearer (2,400/3,000)
  // and idles longer (53 free weeks). Seasonal (12) and zero
  // targetless weeks are unchanged in both.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 208 };
  const flat = B.runYear(smart);
  const esc900 = B.runYear({ ...smart, repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25 });
  const esc2400 = B.runYear({ ...smart,
    repeatableLandmarkEscalation: 0.25 });
  for (const run of [flat, esc900, esc2400]) {
    assert.equal(run.catalogue.builtCount, 48);
    assert.equal(run.catalogue.era3.builtCount, 12);
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 176);
    assert.equal(run.catalogue.seasonalProjectsBought, 12);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
    assert.ok(run.catalogue.log
      .filter((x) => x.repeatableLandmark)
      .every((x) => x.week > 176),
    'no cycle before the last finite (era-3) landmark');
  }
  assert.deepEqual(esc900.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [900, 1125, 1425, 1725]);
  assert.equal(esc900.timber, 1275);
  assert.equal(esc900.purchases.landmark, 13);
  assert.equal(esc900.catalogue.repeatableLandmark.nextCycleCost, 2175);
  assert.ok(esc900.weekly.filter((w) => w.freeBalance > 900).length
    < flat.weekly.filter((w) => w.freeBalance > 900).length,
  'escalation from 900 drains free Timber faster than flat at 208');
  assert.deepEqual(esc2400.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [2400, 3000]);
  assert.equal(esc2400.timber, 975);
  assert.ok(esc2400.weekly.filter((w) => w.freeBalance > 900).length
    > flat.weekly.filter((w) => w.freeBalance > 900).length,
  'escalation from the mirror idles free Timber longer than flat');
  // A steady village never unlocks the sink inside the composition
  // by week 208 (era-3 landmarks remain), so either escalation
  // replays the flat-mirror run exactly — pre-chartering it is
  // free, and buys an honest village nothing within four years.
  const steady = { ...smart, mode: 'steady', smartFarming: false };
  const steadyFlat = B.runYear(steady);
  for (const opts of [{ repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25 },
  { repeatableLandmarkEscalation: 0.25 }]) {
    const run = B.runYear({ ...steady, ...opts });
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, null);
    assert.equal(run.catalogue.repeatableLandmark.bought, 0);
    assert.equal(run.timber, steadyFlat.timber);
    assert.deepEqual(run.catalogue.log, steadyFlat.catalogue.log);
  }
});

test('escalation in composition: unbounded price overshoots by 312 weeks', () => {
  // Iteration 34, longer horizon: smart seed 7 to week 312. The
  // +25% schedule never stops rising, so escalation from 900 —
  // ahead of flat 2,400 at week 208 — falls behind it: 9 cycles
  // (last at 5,400, next 6,675) vs flat's 10, ending at 3,000 vs
  // 2,250 with more free->900 weeks (108 vs 100). Escalation from
  // 2,400 strands harder: 5 cycles, end 6,825, next cycle 7,350.
  // Built (48), seasonal (20) and zero targetless weeks hold in
  // every arm; only the tail price moves.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 312 };
  const flat = B.runYear(smart);
  const esc900 = B.runYear({ ...smart, repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25 });
  const esc2400 = B.runYear({ ...smart,
    repeatableLandmarkEscalation: 0.25 });
  for (const run of [flat, esc900, esc2400]) {
    assert.equal(run.catalogue.builtCount, 48);
    assert.equal(run.catalogue.seasonalProjectsBought, 20);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
  }
  assert.equal(flat.catalogue.repeatableLandmark.bought, 10);
  assert.equal(flat.timber, 2250);
  assert.deepEqual(esc900.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [900, 1125, 1425, 1725, 2175, 2775, 3450, 4275, 5400]);
  assert.equal(esc900.catalogue.repeatableLandmark.nextCycleCost, 6675);
  assert.equal(esc900.timber, 3000);
  assert.ok(esc900.weekly.filter((w) => w.freeBalance > 900).length
    > flat.weekly.filter((w) => w.freeBalance > 900).length,
  'escalation from 900 idles more than flat once the price overshoots');
  assert.equal(esc2400.catalogue.repeatableLandmark.bought, 5);
  assert.equal(esc2400.catalogue.repeatableLandmark.nextCycleCost, 7350);
  assert.equal(esc2400.timber, 6825);
});

test('ceilinged escalation: pricing arithmetic, validation, default identity', () => {
  // Iteration 35: +25%/cycle from 900 capped at the 2,400 mirror
  // (then flat at 2,400) is opt-in; the null default is iteration
  // 30's unbounded escalation / iteration 29's flat price exactly.
  const { cycleVariants } = B.deterministic().repeatableLandmark;
  assert.equal(cycleVariants.escalationCeiling, 2400);
  assert.deepEqual(cycleVariants.ceilingedEscalatingFrom900,
    [900, 1125, 1425, 1725, 2175, 2400, 2400, 2400, 2400, 2400]);
  assert.equal(B.repeatableLandmarkCycleCost({ baseCost: 900,
    cycle: 5, escalation: 0.25, escalationCeiling: 2400 }), 2400,
  'the sixth cycle would be 2,775 unbounded; the ceiling holds it');
  assert.equal(B.repeatableLandmarkCycleCost({ baseCost: 900,
    cycle: 20, escalation: 0.25, escalationCeiling: 2400 }), 2400,
  'price never exceeds the ceiling, however many cycles');
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 208 };
  const dflt = B.runYear(smart);
  const explicit = B.runYear({ ...smart,
    repeatableLandmarkEscalationCeiling: null });
  assert.equal(dflt.catalogue.repeatableLandmark.escalationCeiling,
    null);
  assert.equal(explicit.timber, dflt.timber);
  assert.deepEqual(explicit.catalogue.log, dflt.catalogue.log);
  // Ceiling set but sink off: still inert.
  const off = B.runYear({ ...smart, repeatableLandmark: false });
  const offVariant = B.runYear({ ...smart, repeatableLandmark: false,
    repeatableLandmarkCost: 900, repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 });
  assert.equal(offVariant.timber, off.timber);
  assert.deepEqual(offVariant.catalogue.log, off.catalogue.log);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCost: 900, repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 0 }), TypeError);
  assert.throws(() => B.runYear({ ...smart,
    repeatableLandmarkCost: 900,
    repeatableLandmarkEscalationCeiling: 2400 }), TypeError,
  'a ceiling without escalation is rejected');
});

test('ceilinged escalation composes with era 3: ramp capped, invariants intact', () => {
  // Iteration 35: ceilinged escalation (+25% from 900, capped at
  // the 2,400 mirror) in iteration 28/32/34's charter (era 3
  // all-era2-landmarks gate + repeatable tail). Smart seed 7:
  // at 208 weeks it is still on the ramp, so it replays iteration
  // 34's unbounded arm exactly (4 cycles, end 1,275); by 312 weeks
  // the ceiling has bound — 12 cycles (five below mirror, then
  // flat 2,400), end 2,100, next cycle 2,400 — vs flat's 10 cycles
  // / 2,250 and unbounded's 9 / 3,000 (next 6,675). Built (48),
  // seasonal (12 at 208, 20 at 312) and zero targetless weeks hold
  // throughout; no cycle ever costs more than 2,400.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 208 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const flat208 = B.runYear(smart);
  const ceil208 = B.runYear({ ...smart, ...ceilOpts });
  const unbounded208 = B.runYear({ ...smart,
    repeatableLandmarkCost: 900, repeatableLandmarkEscalation: 0.25 });
  assert.deepEqual(ceil208.catalogue.log, unbounded208.catalogue.log,
    'identical to unbounded escalation while still on the ramp');
  assert.equal(ceil208.timber, 1275);
  assert.equal(ceil208.catalogue.repeatableLandmark.nextCycleCost,
    2175);
  const flat = B.runYear({ ...smart, weeks: 312 });
  const ceil = B.runYear({ ...smart, ...ceilOpts, weeks: 312 });
  const unbounded = B.runYear({ ...smart,
    repeatableLandmarkCost: 900, repeatableLandmarkEscalation: 0.25,
    weeks: 312 });
  for (const run of [flat208, ceil208, flat, ceil, unbounded]) {
    assert.equal(run.catalogue.builtCount, 48);
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 176);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  assert.equal(ceil208.catalogue.seasonalProjectsBought,
    flat208.catalogue.seasonalProjectsBought);
  assert.equal(ceil.catalogue.seasonalProjectsBought,
    flat.catalogue.seasonalProjectsBought);
  const ceilLog = ceil.catalogue.log
    .filter((x) => x.repeatableLandmark);
  assert.deepEqual(ceilLog.map((x) => x.cost),
    [900, 1125, 1425, 1725, 2175, 2400, 2400, 2400, 2400, 2400,
      2400, 2400]);
  assert.ok(ceilLog.every((x) => x.cost <= 2400 && x.week > 176),
    'price never exceeds the ceiling; no cycle before the last '
    + 'finite (era-3) landmark');
  assert.equal(ceil.catalogue.repeatableLandmark.nextCycleCost, 2400);
  assert.equal(ceil.timber, 2100);
  assert.ok(ceil.catalogue.repeatableLandmark.bought
    > flat.catalogue.repeatableLandmark.bought
    && flat.catalogue.repeatableLandmark.bought
    > unbounded.catalogue.repeatableLandmark.bought,
  'ceiling buys more cycles than flat, flat more than unbounded');
  assert.ok(ceil.weekly.filter((w) => w.freeBalance > 900).length
    < flat.weekly.filter((w) => w.freeBalance > 900).length
    && flat.weekly.filter((w) => w.freeBalance > 900).length
    < unbounded.weekly.filter((w) => w.freeBalance > 900).length,
  'ceiling idles free Timber least; the overshoot is removed');
  const agg = B.summarise([ceil, flat]);
  assert.equal(agg.timber.repeatableLandmark.escalationCeiling.mean,
    1200);
  // Steady and borderline villages never unlock the sink inside
  // the composition by week 208 (era-3 landmarks remain), so the
  // ceiling replays the flat-mirror run exactly — pre-chartering
  // it is free, and buys an honest village nothing within 4 years.
  for (const opts of [{ mode: 'steady', smartFarming: false },
    { mode: 'steady', smartFarming: false, civicBoost: -0.10 }]) {
    const villageFlat = B.runYear({ ...smart, ...opts });
    const villageCeil = B.runYear({ ...smart, ...opts, ...ceilOpts });
    assert.equal(
      villageCeil.catalogue.repeatableLandmark.unlockedWeek, null);
    assert.equal(villageCeil.catalogue.repeatableLandmark.bought, 0);
    assert.equal(villageCeil.timber, villageFlat.timber);
    assert.deepEqual(villageCeil.catalogue.log,
      villageFlat.catalogue.log);
  }
});

test('ceilinged escalation + cheap cap: pricing arithmetic, validation, default identity', () => {
  // Iteration 36: the combination needs no new option — ceilinged
  // escalation (900 +25%, ceiling 2,400) composes with the cheap
  // cap (2 ramp-priced cycles/year, then flat 2,400 overflow).
  // The slot renews yearly; the ramp index is the global cycle
  // count, so an overflow purchase burns a ramp step and the
  // discount cannot renew.
  const { cycleVariants } = B.deterministic().repeatableLandmark;
  assert.deepEqual(cycleVariants.ceilingedCheapCapFirstYearPrices,
    [900, 1125, 2400, 2400, 2400, 2400],
  'first year: two ramp prices, then overflow (1,425 is burned)');
  const comboCost = (cycle, boughtThisYear, extra = {}) =>
    B.repeatableLandmarkCycleCost({ baseCost: 900, cycle,
      escalation: 0.25, escalationCeiling: 2400,
      cheapCapPerYear: 2, boughtThisYear, overflowCost: 2400,
      ...extra });
  assert.equal(comboCost(2, 2), 2400,
    'third cycle in a year pays overflow, not the 1,425 ramp step');
  assert.equal(comboCost(3, 0), 1725,
    'next year the ramp resumes where the global count left it');
  assert.equal(comboCost(5, 0), 2400,
    'from the sixth cycle the ceiling binds even in a fresh slot');
  assert.equal(comboCost(20, 0), 2400);
  assert.equal(comboCost(20, 2), 2400,
    'overflow and ceiling coincide at the mirror price');
  assert.equal(comboCost(0, 2, { overflowCost: 1500 }), 1500,
    'the ceiling caps the ramp only; overflow stays flat');
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 208 };
  const comboOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 2400 };
  const dflt = B.runYear(smart);
  const explicit = B.runYear({ ...smart,
    repeatableLandmarkEscalation: 0,
    repeatableLandmarkEscalationCeiling: null,
    repeatableLandmarkCheapCapPerYear: null,
    repeatableLandmarkOverflowCost: null });
  assert.equal(dflt.catalogue.repeatableLandmark.cheapCapPerYear,
    null);
  assert.equal(explicit.timber, dflt.timber);
  assert.deepEqual(explicit.catalogue.log, dflt.catalogue.log);
  // Combination set but sink off: still inert.
  const off = B.runYear({ ...smart, repeatableLandmark: false });
  const offVariant = B.runYear({ ...smart,
    repeatableLandmark: false, ...comboOpts });
  assert.equal(offVariant.timber, off.timber);
  assert.deepEqual(offVariant.catalogue.log, off.catalogue.log);
  assert.throws(() => B.runYear({ ...smart, ...comboOpts,
    repeatableLandmarkCheapCapPerYear: 0 }), TypeError);
  assert.throws(() => B.runYear({ ...smart, ...comboOpts,
    repeatableLandmarkEscalation: 0 }), TypeError,
  'a ceiling without escalation is rejected, cap or no cap');
});

test('ceilinged escalation + cheap cap composes with era 3: subsidy bounded, invariants intact', () => {
  // Iteration 36: smart seed 7 in iteration 28/32/35's charter.
  // At 208 weeks the combo has bought 3 cycles (900 / 1,125 /
  // 2,400 overflow — the 1,425 step burned), end 2,025, next
  // cycle named at the 2,400 overflow; by 312 weeks 12 cycles
  // with only four below mirror (900 / 1,125 / 1,725 / 2,175,
  // subsidy 3,675 vs ceilinged-only's five cycles / 4,650), end
  // 1,950, next 2,400. Built (48), seasonal (12 at 208, 20 at
  // 312) and zero targetless weeks hold; no cycle exceeds 2,400
  // and at most 2 below-mirror cycles land in any 52-week year.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'all-era2-landmarks',
    repeatableLandmark: true, weeks: 208 };
  const comboOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400,
    repeatableLandmarkCheapCapPerYear: 2,
    repeatableLandmarkOverflowCost: 2400 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const flat208 = B.runYear(smart);
  const combo208 = B.runYear({ ...smart, ...comboOpts });
  assert.deepEqual(combo208.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [900, 1125, 2400]);
  assert.equal(combo208.timber, 2025);
  assert.equal(combo208.catalogue.repeatableLandmark.nextCycleCost,
    2400, 'named at overflow for the rest of that year');
  const flat = B.runYear({ ...smart, weeks: 312 });
  const combo = B.runYear({ ...smart, ...comboOpts, weeks: 312 });
  const ceilinged = B.runYear({ ...smart, ...ceilOpts, weeks: 312 });
  for (const run of [flat208, combo208, flat, combo, ceilinged]) {
    assert.equal(run.catalogue.builtCount, 48);
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 176);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  assert.equal(combo208.catalogue.seasonalProjectsBought,
    flat208.catalogue.seasonalProjectsBought);
  assert.equal(combo.catalogue.seasonalProjectsBought,
    flat.catalogue.seasonalProjectsBought);
  const comboLog = combo.catalogue.log
    .filter((x) => x.repeatableLandmark);
  assert.deepEqual(comboLog.map((x) => x.cost),
    [900, 1125, 2400, 1725, 2175, 2400, 2400, 2400, 2400, 2400,
      2400, 2400]);
  assert.ok(comboLog.every((x) => x.cost <= 2400 && x.week > 176),
    'price never exceeds the mirror; no cycle before the last '
    + 'finite (era-3) landmark');
  const belowByYear = {};
  for (const x of comboLog) {
    if (x.cost < 2400) {
      const year = Math.floor((x.week - 1) / 52);
      belowByYear[year] = (belowByYear[year] || 0) + 1;
    }
  }
  assert.ok(Object.values(belowByYear).every((n) => n <= 2),
    'below-mirror cadence is calendar-bound at 2/year');
  const subsidy = (run) => run.catalogue.log
    .filter((x) => x.repeatableLandmark)
    .reduce((a, x) => a + (2400 - x.cost), 0);
  assert.equal(subsidy(combo), 3675);
  assert.equal(subsidy(ceilinged), 4650);
  assert.ok(subsidy(combo) < subsidy(ceilinged),
    'the cap shrinks the one-time subsidy; it does not renew it');
  assert.equal(combo.catalogue.repeatableLandmark.nextCycleCost, 2400);
  assert.equal(combo.timber, 1950);
  assert.ok(combo.weekly.filter((w) => w.freeBalance > 900).length
    < flat.weekly.filter((w) => w.freeBalance > 900).length,
  'combo still idles free Timber less than flat');
  const agg = B.summarise([combo, flat]);
  assert.equal(agg.timber.repeatableLandmark.escalationCeiling.mean,
    1200);
  assert.equal(agg.timber.repeatableLandmark.cheapCapPerYear.mean, 1);
  assert.equal(agg.timber.repeatableLandmark.overflowCost.mean, 1200);
  // Steady and borderline villages never unlock the sink inside
  // the composition by week 208 (era-3 landmarks remain), so the
  // combination replays the flat-mirror run exactly.
  for (const opts of [{ mode: 'steady', smartFarming: false },
    { mode: 'steady', smartFarming: false, civicBoost: -0.10 }]) {
    const villageFlat = B.runYear({ ...smart, ...opts });
    const villageCombo = B.runYear({ ...smart, ...opts, ...comboOpts });
    assert.equal(
      villageCombo.catalogue.repeatableLandmark.unlockedWeek, null);
    assert.equal(villageCombo.catalogue.repeatableLandmark.bought, 0);
    assert.equal(villageCombo.timber, villageFlat.timber);
    assert.deepEqual(villageCombo.catalogue.log,
      villageFlat.catalogue.log);
  }
});

test('ceilinged escalation under era-3 first-gate: same ramp, honest inertness', () => {
  // Iteration 37: ceilinged escalation (900 +25%, ceiling 2,400)
  // composed with era 3 behind the FIRST era-2 landmark instead of
  // all of them. Smart seed 7: era 3 unlocks week 82, the sink
  // week 178 (pricing-invariant); at 208 weeks the village is
  // still on the ramp (4 cycles, end 825 vs flat's 2 / 1,050), by
  // 312 the ceiling has bound (13 cycles, five below mirror then
  // flat 2,400, end 0 vs flat's 11 / 0). Built (48), seasonal
  // (12 / 20) and zero targetless weeks hold; no cycle exceeds
  // 2,400. Steady/borderline never unlock the sink by 208 under
  // first-gate either, so ceilinged replays flat exactly.
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'first-era2-landmark',
    repeatableLandmark: true, weeks: 208 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const flat208 = B.runYear(smart);
  const ceil208 = B.runYear({ ...smart, ...ceilOpts });
  const flat = B.runYear({ ...smart, weeks: 312 });
  const ceil = B.runYear({ ...smart, ...ceilOpts, weeks: 312 });
  for (const run of [flat208, ceil208, flat, ceil]) {
    assert.equal(run.catalogue.builtCount, 48);
    assert.equal(run.catalogue.era3.unlockedWeek, 82);
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 178);
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0);
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  assert.deepEqual(ceil208.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [900, 1125, 1425, 1725]);
  assert.equal(ceil208.timber, 825);
  assert.equal(flat208.timber, 1050);
  const ceilLog = ceil.catalogue.log
    .filter((x) => x.repeatableLandmark);
  assert.deepEqual(ceilLog.map((x) => x.cost),
    [900, 1125, 1425, 1725, 2175, 2400, 2400, 2400, 2400, 2400,
      2400, 2400, 2400]);
  assert.ok(ceilLog.every((x) => x.cost <= 2400));
  assert.equal(ceil.catalogue.seasonalProjectsBought,
    flat.catalogue.seasonalProjectsBought);
  assert.ok(ceil.weekly.filter((w) => w.freeBalance > 900).length
    < flat.weekly.filter((w) => w.freeBalance > 900).length,
  'ceilinged idles free Timber less than flat under first-gate too');
  for (const opts of [{ mode: 'steady', smartFarming: false },
    { mode: 'steady', smartFarming: false, civicBoost: -0.10 }]) {
    const villageFlat = B.runYear({ ...smart, ...opts });
    const villageCeil = B.runYear({ ...smart, ...opts, ...ceilOpts });
    assert.equal(
      villageCeil.catalogue.repeatableLandmark.unlockedWeek, null);
    assert.equal(villageCeil.timber, villageFlat.timber);
    assert.deepEqual(villageCeil.catalogue.log,
      villageFlat.catalogue.log);
  }
});

test('ceilinged escalation under delayed era 3: sink covers the lag, breadth lags', () => {
  // Iteration 37: era 3 delayed 26 weeks past era-2 exhaustion.
  // The repeatable sink unlocks during the charter lag (smart
  // seed 7 week 119, steady week 183), so ceilinged escalation is
  // active before era 3 arrives — the one gate where honest
  // villages get cheap cycles within four years. Smart seed 7 at
  // 208: 5 ramp cycles (end 1,500) vs flat's 4 mirror cycles
  // (end 1,575), built still lagging (42 vs 45 this seed; the
  // 250-seed mean repairs +0.44); by 312 both reach 48 built and
  // the ceiling has bound (12 cycles, end 2,175). Steady seed 7:
  // era 3 still locked at 208, ceilinged buys 2 ramp cycles
  // (900 / 1,125, end 1,275) vs flat's 1 mirror cycle (end 900);
  // by 260 era 3 has arrived (week 209) and built is 46 vs 45.
  // Zero targetless weeks throughout — the sink covers the lag.
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const smart = { mode: 'farming', smartFarming: true, seed: 7,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, era3Unlock: 'era2-exhausted-delayed-26',
    repeatableLandmark: true, weeks: 208 };
  const flat208 = B.runYear(smart);
  const ceil208 = B.runYear({ ...smart, ...ceilOpts });
  const flat = B.runYear({ ...smart, weeks: 312 });
  const ceil = B.runYear({ ...smart, ...ceilOpts, weeks: 312 });
  for (const run of [flat208, ceil208, flat, ceil]) {
    assert.equal(run.catalogue.repeatableLandmark.unlockedWeek, 119,
      'sink unlocks in the lag, before era 3, pricing-invariant');
    assert.equal(run.weekly.filter((w) => !w.fundTargetId).length, 0,
      'no targetless weeks during the charter lag');
    assert.equal(run.timberEarnedTotal - run.timberSpentTotal,
      run.timber);
  }
  assert.deepEqual(ceil208.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [900, 1125, 1425, 1725, 2175]);
  assert.equal(ceil208.timber, 1500);
  assert.equal(flat208.timber, 1575);
  assert.equal(flat.catalogue.builtCount, 48);
  assert.equal(ceil.catalogue.builtCount, 48);
  assert.equal(ceil.catalogue.repeatableLandmark.bought, 12);
  assert.ok(ceil.catalogue.log.filter((x) => x.repeatableLandmark)
    .every((x) => x.cost <= 2400));
  const steady = { ...smart, mode: 'steady', smartFarming: false };
  const steadyFlat208 = B.runYear(steady);
  const steadyCeil208 = B.runYear({ ...steady, ...ceilOpts });
  assert.equal(steadyCeil208.catalogue.era3.unlockedWeek, null,
    'era 3 still locked at 208 in the delayed steady village');
  assert.equal(
    steadyCeil208.catalogue.repeatableLandmark.unlockedWeek, 183);
  assert.deepEqual(steadyCeil208.catalogue.log
    .filter((x) => x.repeatableLandmark).map((x) => x.cost),
  [900, 1125]);
  assert.equal(steadyCeil208.timber, 1275);
  assert.equal(steadyFlat208.catalogue.repeatableLandmark.bought, 1);
  assert.equal(steadyFlat208.timber, 900);
  const steadyFlat = B.runYear({ ...steady, weeks: 260 });
  const steadyCeil = B.runYear({ ...steady, ...ceilOpts, weeks: 260 });
  assert.equal(steadyCeil.catalogue.era3.unlockedWeek, 209);
  assert.equal(steadyCeil.catalogue.builtCount, 46);
  assert.equal(steadyFlat.catalogue.builtCount, 45);
  assert.equal(steadyCeil.weekly.filter((w) => !w.fundTargetId).length, 0);
});

test('village value V = built + w*landmarks: first-gate break-even w', () => {
  // Iteration 38: price breadth against landmarks. built = finite
  // catalogue builds (seasonal redress and repeatable cycles
  // excluded); landmarks = finite landmarks + repeatable cycles;
  // w is the EXTRA premium per landmark beyond the 1 already
  // counted in built. Seed 7 steady at 208 weeks: first-gate
  // 44 built / 5 landmarks vs all-gate 42 / 6, so dV = 2 - w and
  // first-gate wins exactly while w < 2 (1,000-seed mean w* = 3.18);
  // by 260 weeks both villages stand at 47 / 8 and dV = 0 at every
  // w — the first-gate edge was breadth sooner, not breadth more.
  // Borderline seed 7 at 208: 43 / 4 vs 35 / 5, dV = 8 - w
  // (500-seed mean w* = 5.14). Pricing cannot move these arms:
  // the sink is locked under both gates, so ceilinged replays flat.
  const counts = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    return { built: finite.length,
      era3: finite.filter((x) => x.era === 3).length,
      landmarks: finite.filter((x) => x.tier === 'landmark').length
        + log.filter((x) => x.repeatableLandmark).length };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 260 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks' });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(counts(steadyAll, 208),
    { built: 42, era3: 6, landmarks: 6 });
  assert.deepEqual(counts(steadyFirst, 208),
    { built: 44, era3: 9, landmarks: 5 });
  const dV = (a, b, w) => (a.built - b.built)
    + w * (a.landmarks - b.landmarks);
  assert.equal(dV(counts(steadyFirst, 208), counts(steadyAll, 208), 1), 1);
  assert.equal(dV(counts(steadyFirst, 208), counts(steadyAll, 208), 2), 0);
  assert.equal(dV(counts(steadyFirst, 208), counts(steadyAll, 208), 3), -1);
  assert.deepEqual(counts(steadyFirst, 260), counts(steadyAll, 260));
  assert.equal(dV(counts(steadyFirst, 260), counts(steadyAll, 260), 3), 0);
  const steadyAllCeil = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  assert.deepEqual(counts(steadyAllCeil, 208), counts(steadyAll, 208),
    'sink locked: ceilinged cannot move the all-gate village');
  const bordAll = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'all-era2-landmarks' });
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(counts(bordAll, 208),
    { built: 35, era3: 0, landmarks: 5 });
  assert.deepEqual(counts(bordFirst, 208),
    { built: 43, era3: 9, landmarks: 4 });
  assert.equal(dV(counts(bordFirst, 208), counts(bordAll, 208), 3), 5,
    'first-gate still ahead at w = 3 in the borderline village');
});

test('village value: delayed era 3 needs a high landmark premium', () => {
  // Iteration 38: delayed-26 trades era-3 breadth for cycle
  // landmarks, so V only favours it above a break-even premium.
  // Seed 7 steady under ceilinged escalation vs all-gate: at 208
  // weeks 36 built / 8 landmarks vs 42 / 6 (dV = -6 + 2w, w* = 3;
  // 1,000-seed mean w* = 2.42), at 260 weeks 46 / 10 vs 47 / 8
  // (dV = -1 + 2w, w* = 0.5; mean w* = 1.20). Under flat 2,400 the
  // delayed village buys fewer cycles and the mean break-even
  // leaves the swept range entirely (w* = 6.85 at 208, ~84 at 260).
  const counts = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    return { built: finite.length,
      era3: finite.filter((x) => x.era === 3).length,
      landmarks: finite.filter((x) => x.tier === 'landmark').length
        + log.filter((x) => x.repeatableLandmark).length };
  };
  const base = { seed: 7, mode: 'steady', catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    era2Catalogue: true, era3Catalogue: true,
    repeatableLandmark: true, weeks: 260 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const allCeil = B.runYear({ ...base,
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const delayedCeil = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  const dV = (a, b, w) => (a.built - b.built)
    + w * (a.landmarks - b.landmarks);
  assert.deepEqual(counts(delayedCeil, 208),
    { built: 36, era3: 0, landmarks: 8 });
  assert.equal(dV(counts(delayedCeil, 208), counts(allCeil, 208), 1), -4);
  assert.equal(dV(counts(delayedCeil, 208), counts(allCeil, 208), 3), 0);
  assert.deepEqual(counts(delayedCeil, 260),
    { built: 46, era3: 10, landmarks: 10 });
  assert.equal(dV(counts(delayedCeil, 260), counts(allCeil, 260), 0), -1);
  assert.equal(dV(counts(delayedCeil, 260), counts(allCeil, 260), 1), 1);
  const delayedFlat = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26' });
  assert.ok(counts(delayedFlat, 208).landmarks
    < counts(delayedCeil, 208).landmarks,
  'flat pricing buys fewer lag cycles than the ramp');
});

test('path-integral value: first-gate timing edge survives stock convergence', () => {
  // Iteration 39: P = avgBuilt + w*avgLandmarks, where avgBuilt /
  // avgLandmarks are the areas under the built / landmark stock
  // curves (end-of-week stock, weeks 1..H) divided by H — value
  // enjoyed per week, not stock at horizon. Seed 7 steady at 208:
  // first-gate areas 5,263 / 435 build-weeks vs all-gate 4,990 /
  // 487, so H*dP = 273 - 52w and the seed break-even is w = 5.25
  // (1,000-seed mean w* = 4.74, vs endpoint V's 3.18). At 260 the
  // endpoint stocks are identical (47 built / 8 landmarks, dV = 0
  // at every w) but the areas still differ (7,648 / 792 vs 7,325 /
  // 839; H*dP = 323 - 47w): breadth sooner is worth something
  // even after breadth more has converged away. Borderline seed 7
  // at 208: areas 4,366 / 317 vs 4,162 / 364 (H*dP = 204 - 47w,
  // still positive at w = 3; mean w* = 7.53). Discounting the
  // stock curves at 10%/year (normalised weighted average stock)
  // barely moves the steady seed-7 break-even: 5.25 -> ~5.30.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { built: finite.length, landmarks: landmarks.length,
      areaB: area(finite), areaL: area(landmarks) };
  };
  const discounted = (run, H, annualRate) => {
    const d = Math.pow(1 + annualRate, -1 / 52);
    const denom = (1 - Math.pow(d, H)) / (1 - d);
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const dArea = (xs) => xs.reduce((s, x) => s + Math.pow(d, x.week - 1)
      * (1 - Math.pow(d, H - x.week + 1)) / (1 - d), 0) / denom;
    return { avgB: dArea(finite), avgL: dArea(landmarks) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 260 };
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks' });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(areas(steadyAll, 208),
    { built: 42, landmarks: 6, areaB: 4990, areaL: 487 });
  assert.deepEqual(areas(steadyFirst, 208),
    { built: 44, landmarks: 5, areaB: 5263, areaL: 435 });
  const hDP = (a, b, w) => (a.areaB - b.areaB) + w * (a.areaL - b.areaL);
  assert.equal(hDP(areas(steadyFirst, 208), areas(steadyAll, 208), 1), 221);
  assert.equal(hDP(areas(steadyFirst, 208), areas(steadyAll, 208), 3), 117);
  assert.equal(hDP(areas(steadyFirst, 208), areas(steadyAll, 208), 5.25), 0);
  assert.deepEqual(areas(steadyAll, 260),
    { built: 47, landmarks: 8, areaB: 7325, areaL: 839 });
  assert.deepEqual(areas(steadyFirst, 260),
    { built: 47, landmarks: 8, areaB: 7648, areaL: 792 });
  assert.equal(hDP(areas(steadyFirst, 260), areas(steadyAll, 260), 3), 182,
    'path edge remains at w = 3 after endpoint stocks converge');
  const dFirst = discounted(steadyFirst, 208, 0.10);
  const dAll = discounted(steadyAll, 208, 0.10);
  const wStarDisc = -(dFirst.avgB - dAll.avgB) / (dFirst.avgL - dAll.avgL);
  assert.ok(Math.abs(wStarDisc - 5.30) < 0.01,
    `10%/year discounting moves seed break-even 5.25 -> ${wStarDisc}`);
  const bordAll = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'all-era2-landmarks' });
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(areas(bordAll, 208),
    { built: 35, landmarks: 5, areaB: 4162, areaL: 364 });
  assert.deepEqual(areas(bordFirst, 208),
    { built: 43, landmarks: 4, areaB: 4366, areaL: 317 });
  assert.equal(hDP(areas(bordFirst, 208), areas(bordAll, 208), 3), 63);
});

test('path-integral value: delayed era 3 break-even rises vs endpoint', () => {
  // Iteration 39: the delayed village's cycle landmarks arrive
  // late in the charter lag, so they accumulate little area, while
  // the withheld era-3 breadth deficit accumulates for the whole
  // path — path break-evens sit above iteration 38's endpoint
  // ones. Seed 7 steady under ceilinged escalation vs all-gate:
  // at 208 areas 4,929 / 515 vs 4,990 / 487 (H*dP = -61 + 28w,
  // seed w* = 2.18; 1,000-seed mean 2.66 vs endpoint 2.42), at 260
  // areas 7,086 / 987 vs 7,325 / 839 (H*dP = -239 + 148w, seed
  // w* = 1.61; mean 1.87 vs endpoint 1.20). Under flat 2,400 the
  // 208 landmark-area lead is only 7 landmark-weeks (494 vs 487)
  // against the same -61 build-weeks: seed w* = 8.71, mean 13.21.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { built: finite.length, landmarks: landmarks.length,
      areaB: area(finite), areaL: area(landmarks) };
  };
  const base = { seed: 7, mode: 'steady', catalogueDepth: true,
    landmarkFund: true, landmarkFundReleaseValve: true,
    era2Catalogue: true, era3Catalogue: true,
    repeatableLandmark: true, weeks: 260 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const allCeil = B.runYear({ ...base,
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const delayedCeil = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  const hDP = (a, b, w) => (a.areaB - b.areaB) + w * (a.areaL - b.areaL);
  assert.deepEqual(areas(delayedCeil, 208),
    { built: 36, landmarks: 8, areaB: 4929, areaL: 515 });
  assert.equal(hDP(areas(delayedCeil, 208), areas(allCeil, 208), 1), -33);
  assert.equal(hDP(areas(delayedCeil, 208), areas(allCeil, 208), 3), 23);
  assert.deepEqual(areas(delayedCeil, 260),
    { built: 46, landmarks: 10, areaB: 7086, areaL: 987 });
  assert.equal(hDP(areas(delayedCeil, 260), areas(allCeil, 260), 1), -91);
  assert.equal(hDP(areas(delayedCeil, 260), areas(allCeil, 260), 3), 205);
  const delayedFlat = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26' });
  assert.deepEqual(areas(delayedFlat, 208),
    { built: 36, landmarks: 7, areaB: 4929, areaL: 494 });
  assert.ok(hDP(areas(delayedFlat, 208), areas(allCeil, 208), 3) < 0,
    'flat delayed still behind on path value at w = 3');
});

test('path value at long horizons: first-gate areas saturate, w* holds', () => {
  // Iteration 40: extending iteration 39's path value P to 312/416
  // weeks. Once both villages stand at the 48-build ceiling the
  // built-area lead stops growing, so dAvgBuilt dilutes ~1/H — but
  // the landmark-area deficit saturates too, so the break-even w*
  // does not decay toward the (converged, undefined) endpoint
  // reading; it tends to the ratio of the two saturated areas.
  // Seed 7 steady (flat): areas at 312 first-gate 10,137 / 1,291
  // vs all-gate 9,811 / 1,325 (H*dP = 326 - 34w, endpoint stocks
  // already identical at 48 built / 11 landmarks); at 416 the
  // built-area lead is still exactly 326 build-weeks (15,129 vs
  // 14,803) while the landmark-area deficit has narrowed to 3
  // (2,738 vs 2,741) as cycle phase noise accumulates. Borderline
  // seed 7: H*dP = 426 - 85w at 312, 425 - 97w at 416 — still
  // positive at w = 3 (mean w* = 4.80 / 4.98). Seasonal redress at
  // build weight for its 13-week season barely moves the seed
  // comparison (steady 416 seasonal area 416 vs 414 season-weeks;
  // borderline 401 vs 396).
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const seasonal = log.filter((x) => x.tier === 'seasonal');
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { built: finite.length, landmarks: landmarks.length,
      areaB: area(finite), areaL: area(landmarks),
      areaSeas13: seasonal.reduce((s, x) => s
        + Math.min(13, H - x.week + 1), 0) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks' });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark' });
  const hDP = (a, b, w) => (a.areaB - b.areaB) + w * (a.areaL - b.areaL);
  assert.deepEqual(areas(steadyAll, 312),
    { built: 48, landmarks: 11, areaB: 9811, areaL: 1325,
      areaSeas13: 310 });
  assert.deepEqual(areas(steadyFirst, 312),
    { built: 48, landmarks: 11, areaB: 10137, areaL: 1291,
      areaSeas13: 310 });
  assert.equal(hDP(areas(steadyFirst, 312), areas(steadyAll, 312), 3), 224);
  assert.equal(areas(steadyFirst, 416).areaB - areas(steadyAll, 416).areaB,
    326, 'built-area lead saturated: no growth 312 -> 416');
  assert.deepEqual(areas(steadyFirst, 416),
    { built: 48, landmarks: 17, areaB: 15129, areaL: 2738,
      areaSeas13: 416 });
  assert.equal(hDP(areas(steadyFirst, 416), areas(steadyAll, 416), 3), 317,
    'path edge remains at w = 3 eight years out');
  assert.equal(steadyFirst.weekly.filter((w) => !w.fundTargetId).length, 0);
  const bordAll = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'all-era2-landmarks' });
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(areas(bordFirst, 312),
    { built: 47, landmarks: 8, areaB: 9060, areaL: 955,
      areaSeas13: 298 });
  assert.equal(hDP(areas(bordFirst, 312), areas(bordAll, 312), 3), 171);
  assert.equal(hDP(areas(bordFirst, 416), areas(bordAll, 416), 1), 328);
  assert.equal(hDP(areas(bordFirst, 416), areas(bordAll, 416), 3), 134);
  assert.equal(areas(bordFirst, 416).areaSeas13
    - areas(bordAll, 416).areaSeas13, 5,
  'seasonal redress at build weight shifts H*dP by 5 season-weeks');
});

test('path value at long horizons: delayed ceilinged lead evaporates', () => {
  // Iteration 40: the delayed village's ceilinged-ramp landmark
  // lead is timing, not a permanent stock advantage — once the
  // all-gate village unlocks its own sink it buys the same ramp,
  // so the endpoint lead evaporates and both area differences
  // saturate; path w* stabilises (~1.9 steady) instead of falling
  // through w = 1. Seed 7 steady ceilinged vs all-gate ceilinged:
  // endpoint landmarks 13 vs 13 at 312 (was +2 at 208/260), areas
  // 9,535 / 1,570 vs 9,811 / 1,378 (H*dP = -276 + 192w); at 416
  // the built-area deficit is still exactly -276 (14,527 vs
  // 14,803) and H*dP = -276 + 214w — behind at w = 1, ahead at
  // w = 3, at both horizons. Borderline seed 7 converges later:
  // H*dP = -302 + 187w at 312, -356 + 173w at 416 (endpoint
  // landmarks 15 vs 15), same sign pattern.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { built: finite.length, landmarks: landmarks.length,
      areaB: area(finite), areaL: area(landmarks) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDP = (a, b, w) => (a.areaB - b.areaB) + w * (a.areaL - b.areaL);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const steadyDelayed = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(steadyDelayed, 312),
    { built: 48, landmarks: 13, areaB: 9535, areaL: 1570 });
  assert.equal(areas(steadyDelayed, 312).landmarks,
    areas(steadyAll, 312).landmarks,
    'endpoint landmark lead evaporated by 312');
  assert.equal(hDP(areas(steadyDelayed, 312), areas(steadyAll, 312), 1), -84);
  assert.equal(hDP(areas(steadyDelayed, 312), areas(steadyAll, 312), 3), 300);
  assert.equal(areas(steadyDelayed, 416).areaB
    - areas(steadyAll, 416).areaB, -276,
  'built-area deficit saturated: no growth 312 -> 416');
  assert.equal(hDP(areas(steadyDelayed, 416), areas(steadyAll, 416), 1), -62,
    'still behind on path value at w = 1 eight years out');
  assert.equal(hDP(areas(steadyDelayed, 416), areas(steadyAll, 416), 3), 366);
  assert.equal(steadyDelayed.weekly.filter((w) => !w.fundTargetId).length, 0);
  const bordAll = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const bordDelayed = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'era2-exhausted-delayed-26',
    ...ceilOpts });
  assert.deepEqual(areas(bordDelayed, 312),
    { built: 46, landmarks: 10, areaB: 8332, areaL: 1227 });
  assert.equal(hDP(areas(bordDelayed, 312), areas(bordAll, 312), 1), -115);
  assert.equal(hDP(areas(bordDelayed, 416), areas(bordAll, 416), 1), -183);
  assert.equal(hDP(areas(bordDelayed, 416), areas(bordAll, 416), 3), 163);
  assert.equal(areas(bordDelayed, 416).landmarks,
    areas(bordAll, 416).landmarks);
});

test('era-3-weighted path value: first-gate edge is era-3 area', () => {
  // Iteration 41: P_u = avgBuilt + (u-1)*avgEra3 + w*avgLandmarks,
  // iteration 38's era-3 weight u carried into iteration 39/40's
  // path value. Seed 7 steady first-gate vs all-gate (flat): area
  // deltas built/era3/landmarks are 326/379/-34 at 312 weeks and
  // 326/379/-3 at 416 — the era-3 area lead exceeds the built-area
  // lead (era-1/2 completion is cannibalised), so halving era-3
  // weight (u = 0.5) cuts the seed break-even at 312 to
  // (326 - 379/2)/34 = 4.01, while u = 2 raises it past 20.
  // Borderline seed 7: 426/588/-85 at 312, so at u = 0.5 the seed
  // village is already behind at w = 3 (H*dP = -123; 500-seed mean
  // w* = 1.90 at u = 0.5 vs 4.80 at u = 1, 10.59 at u = 2). Smart
  // seed 7 deltas are 191/191/-52 at 416 (mean w* = -0.46 at
  // u = 0.5: all-gate ahead at every w >= 0).
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaL: area(landmarks) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const hDPu = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaL - b.areaL);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks' });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(areas(steadyFirst, 312),
    { areaB: 10137, areaE: 1517, areaL: 1291 });
  assert.deepEqual(areas(steadyAll, 312),
    { areaB: 9811, areaE: 1138, areaL: 1325 });
  assert.equal(hDPu(areas(steadyFirst, 312), areas(steadyAll, 312),
    0.5, 3), 34.5);
  assert.equal(hDPu(areas(steadyFirst, 416), areas(steadyAll, 416),
    0.5, 3), 127.5);
  assert.equal(hDPu(areas(steadyFirst, 416), areas(steadyAll, 416),
    2, 3), 696);
  const bordAll = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'all-era2-landmarks' });
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(areas(bordFirst, 312),
    { areaB: 9060, areaE: 1322, areaL: 955 });
  assert.equal(hDPu(areas(bordFirst, 312), areas(bordAll, 312),
    0.5, 3), -123,
  'u = 0.5 flips the borderline seed behind at w = 3');
  assert.equal(hDPu(areas(bordFirst, 416), areas(bordAll, 416),
    0.5, 1), 34.5);
  assert.equal(hDPu(areas(bordFirst, 416), areas(bordAll, 416),
    2, 3), 721);
  const smartAll = B.runYear({ ...base, mode: 'farming',
    smartFarming: true, era3Unlock: 'all-era2-landmarks' });
  const smartFirst = B.runYear({ ...base, mode: 'farming',
    smartFarming: true, era3Unlock: 'first-era2-landmark' });
  assert.deepEqual(areas(smartFirst, 416),
    { areaB: 15622, areaE: 3438, areaL: 4932 });
  assert.equal(hDPu(areas(smartFirst, 416), areas(smartAll, 416),
    0.5, 0), 95.5);
  assert.equal(hDPu(areas(smartFirst, 416), areas(smartAll, 416),
    2, 3), 226);
});

test('era-3-weighted path value: delayed deficit is purely era-3', () => {
  // Iteration 41: the delayed village's built-area deficit is
  // exactly its era-3 area deficit (seed 7 steady ceilinged:
  // -276/-276 at both 312 and 416, landmark area +192/+214), so
  // H*dP_u = -276u + 192w at 312 — the break-even scales exactly
  // with u (mean w* = 0.93/1.86/3.73 at u = 0.5/1/2, 312 weeks).
  // At u = 0.5 the seed village is ahead even at w = 1 (+54 at
  // 312, +76 at 416), flipping iteration 40's w = 1 verdict; at
  // u = 2 it needs w > 2.88 at 312. Borderline seed 7 converges
  // later (-356/-356/+173 at 416): still behind at u = 0.5, w = 1
  // (-5) where the 500-seed mean is ahead, and well behind at
  // u = 2, w = 3 (-193; mean w* = 3.51).
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaL: area(landmarks) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPu = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaL - b.areaL);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const steadyDelayed = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(steadyDelayed, 312),
    { areaB: 9535, areaE: 862, areaL: 1570 });
  assert.equal(areas(steadyDelayed, 312).areaB
    - areas(steadyAll, 312).areaB,
  areas(steadyDelayed, 312).areaE - areas(steadyAll, 312).areaE,
  'built-area deficit is exactly the era-3 area deficit');
  assert.equal(hDPu(areas(steadyDelayed, 312), areas(steadyAll, 312),
    0.5, 1), 54, 'u = 0.5 flips delayed ahead at w = 1');
  assert.equal(hDPu(areas(steadyDelayed, 416), areas(steadyAll, 416),
    0.5, 1), 76);
  assert.equal(hDPu(areas(steadyDelayed, 312), areas(steadyAll, 312),
    2, 3), 24);
  const bordAll = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const bordDelayed = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'era2-exhausted-delayed-26',
    ...ceilOpts });
  assert.deepEqual(areas(bordDelayed, 416),
    { areaB: 13270, areaE: 1626, areaL: 2521 });
  assert.equal(hDPu(areas(bordDelayed, 416), areas(bordAll, 416),
    0.5, 1), -5);
  assert.equal(hDPu(areas(bordDelayed, 416), areas(bordAll, 416),
    2, 3), -193, 'u = 2 puts delayed behind even at w = 3');
  assert.equal(bordDelayed.weekly.filter((w) => !w.fundTargetId).length, 0);
});

test('head-to-head P_u: first-gate vs delayed-ceilinged, honest villages', () => {
  // Iteration 42: iteration 41 priced both alternative gates
  // against all-gate but never against each other. Head-to-head
  // within ceilinged pricing (gate the only variable), seed 7
  // steady: area deltas built/era3/landmarks are 602/655/-218 at
  // 312 weeks and 602/655/-207 at 416, so H*dP_u = 602 +
  // (u-1)*655 - 218w at 312 — first-gate ahead at (u=1, w=1) and
  // even at (u=0.5, w=1), behind at (u=1, w=3), well ahead at
  // (u=2, w=3). Means agree (steady w* = 1.14/2.55/5.38 at
  // u = 0.5/1/2, 312 weeks). The head-to-head is exactly the sum
  // of the two vs-all-gate deltas (areas are linear). Borderline
  // seed 7 is the one mean exception at (u=1, w=3): ahead at 260
  // (588/750/-176, H*dP = +60; mean w* = 3.46) but behind by 416
  // (781/943/-264, H*dP = -11; mean w* = 2.60), while (u=0.5,
  // w=1) stays ahead (+45.5).
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaL: area(landmarks) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPu = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaL - b.areaL);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const steadyDelayed = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(steadyFirst, 312),
    { areaB: 10137, areaE: 1517, areaL: 1352 });
  assert.deepEqual(areas(steadyDelayed, 312),
    { areaB: 9535, areaE: 862, areaL: 1570 });
  assert.equal(hDPu(areas(steadyFirst, 312), areas(steadyDelayed, 312),
    1, 1), 384);
  assert.equal(hDPu(areas(steadyFirst, 312), areas(steadyDelayed, 312),
    0.5, 1), 56.5, 'first-gate still ahead head-to-head at u = 0.5, w = 1');
  assert.equal(hDPu(areas(steadyFirst, 312), areas(steadyDelayed, 312),
    1, 3), -52, 'delayed ahead head-to-head at u = 1, w = 3');
  assert.equal(hDPu(areas(steadyFirst, 312), areas(steadyDelayed, 312),
    2, 3), 603);
  assert.equal(hDPu(areas(steadyFirst, 312), areas(steadyAll, 312), 1, 1)
    + hDPu(areas(steadyAll, 312), areas(steadyDelayed, 312), 1, 1),
  hDPu(areas(steadyFirst, 312), areas(steadyDelayed, 312), 1, 1),
  'head-to-head is the sum of the two vs-all-gate deltas');
  assert.equal(hDPu(areas(steadyFirst, 416), areas(steadyDelayed, 416),
    0.5, 1), 67.5);
  assert.equal(hDPu(areas(steadyFirst, 416), areas(steadyDelayed, 416),
    1, 3), -19);
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const bordDelayed = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'era2-exhausted-delayed-26',
    ...ceilOpts });
  assert.equal(hDPu(areas(bordFirst, 260), areas(bordDelayed, 260),
    1, 3), 60, 'borderline 260: first-gate ahead even at u = 1, w = 3');
  assert.deepEqual(areas(bordFirst, 416),
    { areaB: 14051, areaE: 2569, areaL: 2257 });
  assert.equal(hDPu(areas(bordFirst, 416), areas(bordDelayed, 416),
    0.5, 1), 45.5);
  assert.equal(hDPu(areas(bordFirst, 416), areas(bordDelayed, 416),
    1, 3), -11, 'by 416 the borderline seed has flipped behind at w = 3');
  assert.equal(hDPu(areas(bordFirst, 416), areas(bordDelayed, 416),
    2, 3), 932);
});

test('head-to-head P_u: smart villages and the pricing bundle', () => {
  // Iteration 42: smart seed 7 head-to-head within ceilinged
  // pricing at 416 weeks: area deltas 667/707/-196, so first-gate
  // is ahead at (u=1, w=1) on this seed (+471; the 250-seed mean
  // is also ahead, w* = 2.19) but behind at (u=0.5, w=3)
  // (-274.5; mean w* = 0.67, and at (u=0.5, w=1) the mean is
  // already behind, -0.146, unlike honest villages). Comparing
  // first-gate FLAT against delayed-ceilinged instead bundles
  // the pricing subsidy into the gate comparison: the flat
  // village's landmark area is 458 landmark-weeks smaller on this
  // seed, H*dP_u at (u=1, w=1) collapses from +471 to +13, and
  // the mean break-even falls with horizon (w* = 1.24/0.95/0.65
  // at 260/312/416) purely because the delayed village keeps
  // collecting a ramp the flat village never receives — a bundle
  // comparison, not a gate ranking.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const landmarks = finite.filter((x) => x.tier === 'landmark')
      .concat(log.filter((x) => x.repeatableLandmark));
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaL: area(landmarks) };
  };
  const base = { seed: 7, mode: 'farming', smartFarming: true,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPu = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaL - b.areaL);
  const firstCeil = B.runYear({ ...base,
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const firstFlat = B.runYear({ ...base,
    era3Unlock: 'first-era2-landmark' });
  const delayedCeil = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(firstCeil, 416),
    { areaB: 15622, areaE: 3438, areaL: 5390 });
  assert.deepEqual(areas(delayedCeil, 416),
    { areaB: 14955, areaE: 2731, areaL: 5586 });
  assert.equal(hDPu(areas(firstCeil, 416), areas(delayedCeil, 416),
    1, 1), 471);
  assert.equal(hDPu(areas(firstCeil, 416), areas(delayedCeil, 416),
    0.5, 3), -274.5, 'u = 0.5, w = 3: delayed well ahead head-to-head');
  assert.equal(hDPu(areas(firstCeil, 416), areas(delayedCeil, 416),
    2, 3), 786);
  assert.equal(areas(firstCeil, 416).areaL - areas(firstFlat, 416).areaL,
    458, 'the ramp subsidy the flat arm never collects');
  assert.equal(hDPu(areas(firstFlat, 416), areas(delayedCeil, 416),
    1, 1), 13, 'flat-vs-ceilinged bundle nearly erases the seed edge');
  assert.equal(delayedCeil.weekly.filter((w) => !w.fundTargetId).length, 0);
});

test('half-premium cycles head-to-head: honest villages', () => {
  // Iteration 43: iteration 42's untested caveat — finite and
  // cycle landmarks shared one premium w per week. Here cycle
  // (repeatable) landmarks collect w/2, finite landmarks full w:
  // P_u = avgBuilt + (u-1)*avgEra3 + w*avgFinLm + (w/2)*avgCycles.
  // Seed 7 steady head-to-head (first-ceilinged - delayed-
  // ceilinged) area deltas built/era3/finite-lm/cycle are
  // 602/655/+29/-247 at 312 weeks and 602/655/+29/-236 at 416,
  // so H*dP_u = 602 + (u-1)*655 - 94.5w at 312: first-gate ahead
  // at (u=0.5, w=1) and — flipping iteration 42's full-premium
  // -52 — ahead at (u=1, w=3) too (+318.5). Means agree (steady
  // half-premium w* = 2.73/6.12/12.90 at u = 0.5/1/2, 312 weeks,
  // vs 1.14/2.55/5.38 full). Borderline seed 7 at 416:
  // 781/943/+21/-285, ahead at both corners. Against all-gate,
  // delayed seed 7 steady 416 flips behind at (u=0.5, w=1)
  // (-67.5 half vs +76 full): its landmark-area lead is cycle
  // area (+287) over a finite-landmark deficit (-73).
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const finLm = finite.filter((x) => x.tier === 'landmark');
    const cycles = log.filter((x) => x.repeatableLandmark);
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaLF: area(finLm), areaLC: area(cycles) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPuHalf = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaLF - b.areaLF)
    + 0.5 * w * (a.areaLC - b.areaLC);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const steadyDelayed = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(steadyFirst, 312),
    { areaB: 10137, areaE: 1517, areaLF: 1253, areaLC: 99 });
  assert.deepEqual(areas(steadyDelayed, 312),
    { areaB: 9535, areaE: 862, areaLF: 1224, areaLC: 346 });
  assert.equal(hDPuHalf(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 0.5, 1), 180);
  assert.equal(hDPuHalf(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 1, 1), 507.5);
  assert.equal(hDPuHalf(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 1, 3), 318.5,
  'half-premium cycles flip (u=1, w=3) to first-gate (full: -52)');
  assert.equal(hDPuHalf(areas(steadyFirst, 416),
    areas(steadyDelayed, 416), 0.5, 1), 185.5);
  assert.equal(hDPuHalf(areas(steadyFirst, 416),
    areas(steadyDelayed, 416), 1, 3), 335);
  assert.equal(hDPuHalf(areas(steadyDelayed, 416),
    areas(steadyAll, 416), 0.5, 1), -67.5,
  'delayed behind all-gate at (u=0.5, w=1) once cycles halve');
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const bordDelayed = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'era2-exhausted-delayed-26',
    ...ceilOpts });
  assert.deepEqual(areas(bordFirst, 416),
    { areaB: 14051, areaE: 2569, areaLF: 1890, areaLC: 367 });
  assert.deepEqual(areas(bordDelayed, 416),
    { areaB: 13270, areaE: 1626, areaLF: 1869, areaLC: 652 });
  assert.equal(hDPuHalf(areas(bordFirst, 416),
    areas(bordDelayed, 416), 0.5, 1), 188);
  assert.equal(hDPuHalf(areas(bordFirst, 416),
    areas(bordDelayed, 416), 1, 3), 416.5);
});

test('half-premium cycles head-to-head: smart villages', () => {
  // Iteration 43: smart seed 7 head-to-head within ceilinged
  // pricing at 416 weeks: area deltas built/era3/finite-lm/cycle
  // 667/707/+53/-249, so H*dP_u = 667 + (u-1)*707 - 71.5w —
  // first-gate ahead even at (u=0.5, w=3) (+99, vs -274.5 at
  // full premium). Means agree (smart half-premium w* =
  // 2.02/6.59/15.71 at u = 0.5/1/2, 416 weeks, vs 0.67/2.19/5.22
  // full; at (u=0.5, w=1) the mean flips to first-gate, +0.152,
  // where full premium had delayed ahead). But first-gate still
  // loses to all-gate in smart villages at (u=0.5, w=1) and
  // (u=1, w=3) on the mean, so all-gate — not delayed — is the
  // half-premium maximal gate there; delayed seed 7 is far
  // behind all-gate at (u=1, w=3), -426.5.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const finLm = finite.filter((x) => x.tier === 'landmark');
    const cycles = log.filter((x) => x.repeatableLandmark);
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaLF: area(finLm), areaLC: area(cycles) };
  };
  const base = { seed: 7, mode: 'farming', smartFarming: true,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPuHalf = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaLF - b.areaLF)
    + 0.5 * w * (a.areaLC - b.areaLC);
  const allCeil = B.runYear({ ...base,
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const firstCeil = B.runYear({ ...base,
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const delayedCeil = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(firstCeil, 416),
    { areaB: 15622, areaE: 3438, areaLF: 2703, areaLC: 2687 });
  assert.deepEqual(areas(delayedCeil, 416),
    { areaB: 14955, areaE: 2731, areaLF: 2650, areaLC: 2936 });
  assert.equal(hDPuHalf(areas(firstCeil, 416),
    areas(delayedCeil, 416), 0.5, 1), 242);
  assert.equal(hDPuHalf(areas(firstCeil, 416),
    areas(delayedCeil, 416), 0.5, 3), 99,
  'half-premium cycles flip even (u=0.5, w=3) on this seed');
  assert.equal(hDPuHalf(areas(firstCeil, 416),
    areas(delayedCeil, 416), 1, 3), 452.5);
  assert.equal(hDPuHalf(areas(delayedCeil, 416),
    areas(allCeil, 416), 1, 3), -426.5,
  'delayed far behind all-gate once cycles collect half premium');
  assert.equal(delayedCeil.weekly.filter((w) => !w.fundTargetId).length, 0);
});

test('price-weighted cycle premium head-to-head: honest villages', () => {
  // Iteration 44: iteration 43's untested caveat — the uniform half
  // premium. Here each cycle landmark collects w * (price paid /
  // 2,400) per week standing (ramp prices 900/1,125/1,425/1,725/
  // 2,175/2,400 collect 0.375/0.469/0.594/0.719/0.906/1 of w;
  // finite landmarks all cost 2,400 and collect full w):
  // P_u = avgBuilt + (u-1)*avgEra3 + w*avgFinLm + w*avgCyclesPW.
  // Seed 7 steady head-to-head (first-ceilinged - delayed-
  // ceilinged) area deltas built/era3/finite-lm/price-weighted-
  // cycle are 602/655/+29/-118.125 at 312 weeks, so H*dP_u =
  // 602 + (u-1)*655 - 89.125w: ahead at (u=0.5, w=1) and at
  // (u=1, w=3), close to iteration 43's half-premium values
  // (180 / 318.5) and far from full premium (56.5 / -52), because
  // delayed's extra cycle area is early ramp cycles. Means agree
  // (steady price-weighted w* = 2.67/5.99/12.63 at u = 0.5/1/2,
  // 312 weeks, vs 2.73/6.12/12.90 half, 1.14/2.55/5.38 full).
  // Borderline seed 7 at 416: 781/943/+21/-128.75, ahead at both
  // corners. Against all-gate, delayed seed 7 steady 416 stays
  // behind at (u=0.5, w=1) (-61.09 price-weighted vs -67.5 half,
  // +76 full).
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const finLm = finite.filter((x) => x.tier === 'landmark');
    const cycles = log.filter((x) => x.repeatableLandmark);
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaLF: area(finLm),
      areaLpw: cycles.reduce((s, x) => s + (x.cost / 2400)
        * (H - x.week + 1), 0) };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPuPw = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaLF - b.areaLF)
    + w * (a.areaLpw - b.areaLpw);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const steadyDelayed = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(steadyFirst, 312),
    { areaB: 10137, areaE: 1517, areaLF: 1253, areaLpw: 47.03125 });
  assert.deepEqual(areas(steadyDelayed, 312),
    { areaB: 9535, areaE: 862, areaLF: 1224, areaLpw: 165.15625 });
  assert.equal(hDPuPw(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 0.5, 1), 185.375);
  assert.equal(hDPuPw(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 1, 3), 334.625,
  'price-weighted cycles keep (u=1, w=3) with first-gate (full: -52)');
  assert.equal(hDPuPw(areas(steadyFirst, 416),
    areas(steadyDelayed, 416), 1, 3), 366.21875);
  assert.equal(hDPuPw(areas(steadyDelayed, 416),
    areas(steadyAll, 416), 0.5, 1), -61.09375,
  'delayed behind all-gate at (u=0.5, w=1) price-weighted too');
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const bordDelayed = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'era2-exhausted-delayed-26',
    ...ceilOpts });
  assert.deepEqual(areas(bordFirst, 416),
    { areaB: 14051, areaE: 2569, areaLF: 1890, areaLpw: 215.21875 });
  assert.deepEqual(areas(bordDelayed, 416),
    { areaB: 13270, areaE: 1626, areaLF: 1869, areaLpw: 343.96875 });
  assert.equal(hDPuPw(areas(bordFirst, 416),
    areas(bordDelayed, 416), 0.5, 1), 201.75);
  assert.equal(hDPuPw(areas(bordFirst, 416),
    areas(bordDelayed, 416), 1, 3), 457.75);
});

test('price-weighted cycle premium head-to-head: smart villages', () => {
  // Iteration 44: smart seed 7 head-to-head within ceilinged
  // pricing at 416 weeks: area deltas built/era3/finite-lm/
  // price-weighted-cycle 667/707/+53/-138.75, so H*dP_u = 667 +
  // (u-1)*707 - 85.75w — first-gate ahead even at (u=0.5, w=3)
  // (+56.25, vs +99 half-premium, -274.5 full). Means agree
  // (smart price-weighted w* = 1.52/4.96/11.82 at u = 0.5/1/2,
  // 416 weeks, vs 2.02/6.59/15.71 half, 0.67/2.19/5.22 full:
  // smart is where price-weighting sits furthest from half,
  // effective differential factor 0.58). But first-gate still
  // loses to all-gate in smart villages at (u=0.5, w=1) and
  // (u=1, w=3) on the mean, so all-gate — not delayed — is the
  // price-weighted maximal gate there; delayed seed 7 is behind
  // all-gate at (u=1, w=3), -357.69.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const finLm = finite.filter((x) => x.tier === 'landmark');
    const cycles = log.filter((x) => x.repeatableLandmark);
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    return { areaB: area(finite), areaE: area(era3),
      areaLF: area(finLm),
      areaLpw: cycles.reduce((s, x) => s + (x.cost / 2400)
        * (H - x.week + 1), 0) };
  };
  const base = { seed: 7, mode: 'farming', smartFarming: true,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPuPw = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaLF - b.areaLF)
    + w * (a.areaLpw - b.areaLpw);
  const allCeil = B.runYear({ ...base,
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const firstCeil = B.runYear({ ...base,
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const delayedCeil = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(firstCeil, 416),
    { areaB: 15622, areaE: 3438, areaLF: 2703, areaLpw: 2249 });
  assert.deepEqual(areas(delayedCeil, 416),
    { areaB: 14955, areaE: 2731, areaLF: 2650, areaLpw: 2387.75 });
  assert.equal(hDPuPw(areas(firstCeil, 416),
    areas(delayedCeil, 416), 0.5, 1), 227.75);
  assert.equal(hDPuPw(areas(firstCeil, 416),
    areas(delayedCeil, 416), 0.5, 3), 56.25,
  'price-weighted cycles flip even (u=0.5, w=3) on this seed');
  assert.equal(hDPuPw(areas(firstCeil, 416),
    areas(delayedCeil, 416), 1, 3), 409.75);
  assert.equal(hDPuPw(areas(delayedCeil, 416),
    areas(allCeil, 416), 1, 3), -357.6875,
  'delayed behind all-gate once cycles collect price-weighted premium');
  assert.equal(delayedCeil.weekly.filter((w) => !w.fundTargetId).length, 0);
});

test('replacement-price cycle premium head-to-head: honest villages', () => {
  // Christmas Day loops iteration 11 (closing iteration 44's last
  // caveat): each standing cycle collects w * (latest cycle price
  // paid so far / 2,400) per week, so early ramp cycles appreciate
  // as the ramp climbs and reach full w once a 2,400 cycle stands.
  // Seed 7 steady head-to-head (first-ceilinged - delayed-
  // ceilinged) area deltas built/era3/finite-lm/replacement-cycle
  // are 602/655/+29/-146.21875 at 312 weeks, so H*dP_u =
  // 602 + (u-1)*655 - 117.21875w: ahead at (u=0.5, w=1) and
  // (u=1, w=3), between price-weighted (185.375 / 334.625) and
  // full premium (56.5 / -52) — replacement drifts toward full
  // but does not arrive in honest villages. Means agree (steady
  // replacement w* = 1.91/4.29/9.04 at u = 0.5/1/2, 312 weeks;
  // effective differential discount 0.65, below iteration 44's
  // ~0.80 flip threshold). Borderline seed 7 at 416:
  // 781/943/+21/-153.65625, ahead at both corners. Against
  // all-gate, delayed seed 7 steady 416 stays behind at
  // (u=0.5, w=1) (-24.78 replacement vs -61.09 price-weighted,
  // +76 full) but moves ahead at (u=0.5, w=3) (+201.66): the
  // (0.5, 3) corner is replacement's one real move, delayed
  // maximal there on the mean everywhere.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const finLm = finite.filter((x) => x.tier === 'landmark');
    const cycles = log.filter((x) => x.repeatableLandmark)
      .sort((a, b) => a.week - b.week);
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    let areaLrp = 0, ci = 0, latest = 0;
    for (let t = 1; t <= H; t++) {
      while (ci < cycles.length && cycles[ci].week === t) {
        latest = cycles[ci].cost; ci++;
      }
      if (ci > 0) areaLrp += ci * (latest / 2400);
    }
    return { areaB: area(finite), areaE: area(era3),
      areaLF: area(finLm), areaLrp };
  };
  const base = { seed: 7, catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPuRp = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaLF - b.areaLF)
    + w * (a.areaLrp - b.areaLrp);
  const steadyAll = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const steadyFirst = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const steadyDelayed = B.runYear({ ...base, mode: 'steady',
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(steadyFirst, 312),
    { areaB: 10137, areaE: 1517, areaLF: 1253, areaLrp: 57.78125 });
  assert.deepEqual(areas(steadyDelayed, 312),
    { areaB: 9535, areaE: 862, areaLF: 1224, areaLrp: 204 });
  assert.equal(hDPuRp(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 0.5, 1), 157.28125);
  assert.equal(hDPuRp(areas(steadyFirst, 312),
    areas(steadyDelayed, 312), 1, 3), 250.34375,
  'replacement cycles keep (u=1, w=3) with first-gate (full: -52)');
  assert.equal(hDPuRp(areas(steadyFirst, 416),
    areas(steadyDelayed, 416), 1, 3), 298.8125);
  assert.equal(hDPuRp(areas(steadyDelayed, 416),
    areas(steadyAll, 416), 0.5, 1), -24.78125,
  'delayed behind all-gate at (u=0.5, w=1) replacement too');
  assert.equal(hDPuRp(areas(steadyDelayed, 416),
    areas(steadyAll, 416), 0.5, 3), 201.65625,
  'but ahead at (u=0.5, w=3): replacement moves that corner');
  const bordFirst = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const bordDelayed = B.runYear({ ...base, mode: 'steady',
    civicBoost: -0.10, era3Unlock: 'era2-exhausted-delayed-26',
    ...ceilOpts });
  assert.deepEqual(areas(bordFirst, 416),
    { areaB: 14051, areaE: 2569, areaLF: 1890, areaLrp: 301.84375 });
  assert.deepEqual(areas(bordDelayed, 416),
    { areaB: 13270, areaE: 1626, areaLF: 1869, areaLrp: 455.5 });
  assert.equal(hDPuRp(areas(bordFirst, 416),
    areas(bordDelayed, 416), 0.5, 1), 176.84375);
  assert.equal(hDPuRp(areas(bordFirst, 416),
    areas(bordDelayed, 416), 1, 3), 383.03125);
});

test('replacement-price cycle premium head-to-head: smart villages', () => {
  // Christmas Day loops iteration 11: smart seed 7 head-to-head
  // within ceilinged pricing at 416 weeks: area deltas
  // built/era3/finite-lm/replacement-cycle
  // 667/707/+53/-214.375, so H*dP_u = 667 + (u-1)*707 - 161.375w.
  // Smart villages sit on iteration 44's ~0.80 flip threshold
  // (effective differential discount 0.81; mean replacement
  // w* = 0.90/2.93/6.99 at u = 0.5/1/2, 312 weeks, 95% CI for
  // w*(1) straddling 3), so (u=1, w=3) is a coin flip on the mean
  // (-0.021..-0.030, first ahead in ~48-52% of seeds) even though
  // this seed stays ahead (+182.875), and (u=0.5, w=3) flips to
  // delayed on this seed (-170.625, vs +56.25 price-weighted,
  // -274.5 full). All-gate remains maximal at the named corners
  // on the mean; delayed seed 7 is behind all-gate at (u=1, w=3),
  // -149.75.
  const areas = (run, H) => {
    const log = run.catalogue.log.filter((x) => x.week <= H);
    const finite = log.filter((x) => x.tier !== 'seasonal'
      && !x.repeatableLandmark);
    const finLm = finite.filter((x) => x.tier === 'landmark');
    const cycles = log.filter((x) => x.repeatableLandmark)
      .sort((a, b) => a.week - b.week);
    const era3 = finite.filter((x) => x.era === 3);
    const area = (xs) => xs.reduce((s, x) => s + (H - x.week + 1), 0);
    let areaLrp = 0, ci = 0, latest = 0;
    for (let t = 1; t <= H; t++) {
      while (ci < cycles.length && cycles[ci].week === t) {
        latest = cycles[ci].cost; ci++;
      }
      if (ci > 0) areaLrp += ci * (latest / 2400);
    }
    return { areaB: area(finite), areaE: area(era3),
      areaLF: area(finLm), areaLrp };
  };
  const base = { seed: 7, mode: 'farming', smartFarming: true,
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, era2Catalogue: true,
    era3Catalogue: true, repeatableLandmark: true, weeks: 416 };
  const ceilOpts = { repeatableLandmarkCost: 900,
    repeatableLandmarkEscalation: 0.25,
    repeatableLandmarkEscalationCeiling: 2400 };
  const hDPuRp = (a, b, u, w) => (a.areaB - b.areaB)
    + (u - 1) * (a.areaE - b.areaE) + w * (a.areaLF - b.areaLF)
    + w * (a.areaLrp - b.areaLrp);
  const allCeil = B.runYear({ ...base,
    era3Unlock: 'all-era2-landmarks', ...ceilOpts });
  const firstCeil = B.runYear({ ...base,
    era3Unlock: 'first-era2-landmark', ...ceilOpts });
  const delayedCeil = B.runYear({ ...base,
    era3Unlock: 'era2-exhausted-delayed-26', ...ceilOpts });
  assert.deepEqual(areas(firstCeil, 416),
    { areaB: 15622, areaE: 3438, areaLF: 2703, areaLrp: 2644.8125 });
  assert.deepEqual(areas(delayedCeil, 416),
    { areaB: 14955, areaE: 2731, areaLF: 2650, areaLrp: 2859.1875 });
  assert.equal(hDPuRp(areas(firstCeil, 416),
    areas(delayedCeil, 416), 0.5, 1), 152.125);
  assert.equal(hDPuRp(areas(firstCeil, 416),
    areas(delayedCeil, 416), 0.5, 3), -170.625,
  'replacement cycles flip (u=0.5, w=3) back to delayed here');
  assert.equal(hDPuRp(areas(firstCeil, 416),
    areas(delayedCeil, 416), 1, 3), 182.875);
  assert.equal(hDPuRp(areas(delayedCeil, 416),
    areas(allCeil, 416), 1, 3), -149.75,
  'delayed behind all-gate once cycles collect replacement premium');
  assert.equal(delayedCeil.weekly.filter((w) => !w.fundTargetId).length, 0);
});
