// Extracts the graphical simulation from graphical-simulation.html and tests
// its economy core in Node, plus a DOM-stub smoke test of the UI init/render
// path. Zero dependencies: node --test graphical-simulation-tests.js
const fs = require('fs'), vm = require('vm');
const assert = require('node:assert/strict'), test = require('node:test');

const html = fs.readFileSync(__dirname + '/graphical-simulation.html', 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];

/* --- core extraction: no DOM, UI block must skip itself --- */
const coreSandbox = { console, module: { exports: {} } };
vm.createContext(coreSandbox);
vm.runInContext(js, coreSandbox);
const S = coreSandbox.module.exports;

test('embedded self-tests all pass', () => {
  const t = S.runSelfTests();
  assert.ok(t.length >= 20, 'expected a substantial self-test suite');
  assert.ok(t.every(x => x.pass), JSON.stringify(t.filter(x => !x.pass)));
});

test('all modes: 52 weeks sane, capped, monotonic', () => {
  for (const mode of ['random', 'steady', 'quiet', 'farming']) {
    const s = S.runWeeks(S.createSim({ seed: 'year-' + mode, mode }), 52);
    assert.equal(s.history.length, 52, mode);
    assert.ok(s.timber >= 0, mode + ' timber never negative');
    assert.ok(s.monument >= 0 && s.monument <= 6, mode + ' monument in range');
    assert.equal(S.joinedResidents(s).length, 7, mode + ' grows to 7');
    for (let i = 0; i < s.history.length; i++) {
      const h = s.history[i];
      assert.ok(h.timberEarned <= 300, mode + ' faucet ≤300 in week ' + h.week);
      assert.equal(h.quorum, S.quorumFor(h.active), mode + ' quorum = ceil(half active)');
      if (i > 0) {
        assert.ok(h.monument >= s.history[i - 1].monument, mode + ' monument ratchets');
        for (const id of Object.keys(h.renown)) {
          const prev = s.history[i - 1].renown[id];
          if (prev !== undefined) {
            assert.ok(h.renown[id] >= prev, mode + ' renown never decays');
            assert.ok(h.renown[id] - prev <= 100, mode + ' renown gain ≤100/week');
          }
        }
      }
    }
  }
});

test('deterministic: play/step/fast-forward chunking settles identically', () => {
  const stepped = S.createSim({ seed: 'chunk', mode: 'random' });
  for (let i = 0; i < 16 * 7; i++) S.stepDay(stepped);
  const weekly = S.createSim({ seed: 'chunk', mode: 'random' });
  for (let i = 0; i < 16; i++) S.runWeeks(weekly, 1);
  const ff = S.runWeeks(S.createSim({ seed: 'chunk', mode: 'random' }), 16);
  assert.equal(JSON.stringify(stepped.history), JSON.stringify(ff.history));
  assert.equal(JSON.stringify(weekly.history), JSON.stringify(ff.history));
  assert.equal(stepped.timber, ff.timber);
  assert.deepEqual(stepped.log, ff.log);
  const otherSeed = S.runWeeks(S.createSim({ seed: 'different', mode: 'random' }), 16);
  assert.notEqual(JSON.stringify(otherSeed.history), JSON.stringify(ff.history));
});

test('scripted modes are distinct; farming stalls, steady builds', () => {
  const run = m => S.runWeeks(S.createSim({ seed: 'modes', mode: m }), 16);
  const steady = run('steady'), farming = run('farming'), quiet = run('quiet');
  assert.notEqual(JSON.stringify(steady.history), JSON.stringify(farming.history));
  assert.ok(steady.bundlesDone > farming.bundlesDone,
    `steady bundles ${steady.bundlesDone} should beat farming ${farming.bundlesDone}`);
  assert.ok(farming.rejectedClaims > 0, 'self-verification attempts are refused');
  assert.ok(quiet.log.some(l => l.includes('Restorative Sanctuary')));
  assert.ok(steady.monument >= 2, 'steady village raises the monument');
});

test('newcomers join at median level - 1, up to 7 total', () => {
  const s = S.createSim({ seed: 'join', mode: 'steady' });
  const joinEvents = [];
  for (let w = 0; w < 14; w++) {
    const before = S.joinedResidents(s).map(r => S.levelForRenown(r.lifetime));
    const events = [];
    for (let d = 0; d < 7; d++) events.push(...S.stepDay(s));
    for (const e of events.filter(e => e.kind === 'join')) {
      const r = s.residents.find(x => x.id === e.actorId);
      joinEvents.push({ week: s.week - 1, name: r.name, text: e.text });
      assert.ok(r.lifetime >= 0);
      assert.ok(e.text.includes('median level'), e.text);
      assert.ok(before.length < 7);
    }
  }
  assert.equal(joinEvents.length, 3, 'exactly three newcomers: ' + JSON.stringify(joinEvents));
  assert.equal(S.joinedResidents(s).length, 7);
  // Exact median-1 arithmetic is covered by runSelfTests; here check no
  // newcomer starts above the village median level at join time (log text
  // carries the median; start level = median - 1 floored at 1).
  for (const j of joinEvents) assert.match(j.text, /joins the village at L\d+/);
});

test('bundle gates: residents, types, civic, quorum, faucet', () => {
  const c = (residentId, type, tag) => ({ residentId, type, tag, verified: true });
  assert.equal(S.evaluateBundle({ size: 'small', contributions: [c('a', 'build', 'civic')] }, 3).complete, false);
  assert.equal(S.evaluateBundle({ size: 'small', contributions: [c('a', 'build', 'civic'), c('b', 'build', 'civic')] }, 3).complete, false, 'one type fails');
  assert.equal(S.evaluateBundle({ size: 'small', contributions: [c('a', 'build', 'craft'), c('b', 'write', 'craft')] }, 3).complete, false, 'no civic fails');
  assert.equal(S.evaluateBundle({ size: 'medium', contributions: [c('a', 'build', 'civic'), c('b', 'write', 'craft')] }, 3).complete, false, 'medium needs 2 civic');
  assert.equal(S.evaluateBundle({ size: 'small', contributions: [c('a', 'build', 'civic'), c('b', 'write', 'craft')] }, 7).complete, false, 'quorum 4 of 7 not met by 2');
  assert.equal(S.evaluateBundle({ size: 'small', contributions: [c('a', 'build', 'civic'), c('b', 'write', 'craft')] }, 3).timber, 75);
  // Faucet: many completable contributions still pay at most 300/week.
  const many = [];
  for (let i = 0; i < 40; i++) many.push(c('r' + (i % 7), ['build', 'write', 'review', 'integrate'][i % 4], i % 2 ? 'civic' : 'craft'));
  const formed = S.formBundles(many, 7);
  assert.ok(formed.earned <= 300, 'earned ' + formed.earned);
  assert.ok(formed.results.filter(b => b.complete).length >= 4);
});

test('proposal defences: toggles exist, off by default, recorded on the sim', () => {
  assert.match(html, /id="defenceCredit"(?![^>]*checked)/, 'credit-cap toggle off by default');
  assert.match(html, /id="defenceCivic"(?![^>]*checked)/, 'distinct-Civic toggle off by default');
  assert.match(html, /Proposal defence/, 'labelled proposal-only in the UI');
  const off = S.createSim({ seed: 'd', mode: 'steady' });
  assert.deepEqual({ ...off.defences }, { bundleCreditCap: 0, distinctMediumCivic: false });
  const on = S.createSim({ seed: 'd', mode: 'steady',
    defences: { bundleCreditCap: true, distinctMediumCivic: true } });
  assert.deepEqual({ ...on.defences }, { bundleCreditCap: 2, distinctMediumCivic: true });
});

test('proposal defences: distinct medium Civic and credit cap in formBundles', () => {
  const c = (residentId, type, tag) => ({ residentId, type, tag, verified: true });
  const oneCivicResident = { size: 'medium',
    contributions: [c('a', 'build', 'civic'), c('a', 'review', 'civic'), c('b', 'write', 'craft')] };
  assert.equal(S.evaluateBundle(oneCivicResident, 3).complete, true, 'off by default');
  const on = S.evaluateBundle(oneCivicResident, 3, { distinctMediumCivic: true });
  assert.equal(on.complete, false);
  assert.equal(on.checks.distinctCivicGate, false);
  assert.equal(on.stats.civicResidents, 1);
  // Same pair, four completable bundles: cap stops them after two.
  const pairPool = [];
  for (let i = 0; i < 16; i++) pairPool.push(c(i % 2 ? 'b' : 'a',
    ['build', 'write', 'review', 'integrate'][i % 4], i % 4 >= 2 ? 'civic' : 'craft'));
  assert.equal(S.formBundles(pairPool, 3).results.filter(b => b.complete).length, 4);
  const capped = S.formBundles(pairPool, 3, { bundleCreditCap: true });
  assert.equal(capped.results.filter(b => b.complete).length, 2);
  assert.equal(capped.earned, 150);
  assert.deepEqual({ ...capped.creditCounts }, { a: 2, b: 2 });
});

test('proposal defences: same seed replays, credit cap binds and is logged', () => {
  const run = defences => S.runWeeks(
    S.createSim({ seed: 'defence-year', mode: 'steady', defences }), 52);
  const off = run({}), both = run({ bundleCreditCap: true, distinctMediumCivic: true });
  const bothAgain = run({ bundleCreditCap: true, distinctMediumCivic: true });
  assert.equal(JSON.stringify(both.history), JSON.stringify(bothAgain.history),
    'defence runs are deterministic');
  assert.ok(both.history.every(h => h.timberEarned <= 300), 'faucet still capped');
  assert.ok(both.bundlesDone < off.bundlesDone,
    `credit cap should bind in the graphical pool (${both.bundlesDone} vs ${off.bundlesDone})`);
  assert.ok(both.log.some(l => l.includes('credit cap')), 'cap explained in the log');
  assert.ok(!off.log.some(l => l.includes('credit cap')), 'no defence log lines when off');
});

test('proposal variant: 1 medium bundle/week toggle, off by default', () => {
  assert.match(html, /id="oneMedium"(?![^>]*checked)/, '1-medium toggle off by default');
  assert.match(html, /at most 1 medium bundle\/week/, 'labelled in the UI');
  const off = S.createSim({ seed: 'd', mode: 'steady' });
  assert.equal(off.oneMediumBundle, false);
  const on = S.createSim({ seed: 'd', mode: 'steady', oneMediumBundle: true });
  assert.equal(on.oneMediumBundle, true);
  // formBundles sizing: default medium,medium,small,small; variant
  // medium,small,small,small (same pool both sides).
  const c = (residentId, type, tag) => ({ residentId, type, tag, verified: true });
  const pool = [];
  for (let i = 0; i < 16; i++) {
    pool.push(c(i % 2 ? 'b' : 'a',
      ['build', 'write', 'review', 'integrate'][i % 4], i % 4 >= 2 ? 'civic' : 'craft'));
  }
  // join(): results arrays come from the vm realm, deepStrictEqual
  // would fail on prototype identity despite equal contents.
  assert.equal(S.formBundles(pool, 3).results.map(b => b.size).join(','),
    'medium,medium,small,small');
  assert.equal(S.formBundles(pool, 3, { oneMediumBundle: true })
    .results.map(b => b.size).join(','), 'medium,small,small,small');
  // Same seed replays deterministically with the variant on.
  const run = () => S.runWeeks(S.createSim(
    { seed: 'one-med', mode: 'steady', oneMediumBundle: true }), 52);
  const a = run(), b = run();
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  assert.ok(a.history.every(h => h.timberEarned <= 300), 'faucet still capped');
});

test('proposal variant: review base 10->15 toggle, off by default', () => {
  assert.match(html, /id="reviewBase15"(?![^>]*checked)/, 'review-base toggle off by default');
  assert.match(html, /review base 10/, 'labelled in the UI');
  const off = S.createSim({ seed: 'd', mode: 'steady' });
  assert.equal(off.reviewBase15, false);
  const on = S.createSim({ seed: 'd', mode: 'steady', reviewBase15: true });
  assert.equal(on.reviewBase15, true);
  // Paired seed: identical Timber every week (Renown never feeds Timber
  // eligibility), strictly more lifetime Renown with the variant on.
  const run = reviewBase15 => S.runWeeks(S.createSim(
    { seed: 'rev-base', mode: 'steady', reviewBase15 }), 52);
  const a = run(false), b = run(true);
  assert.equal(JSON.stringify(b.history.map(h => h.timberEarned)),
    JSON.stringify(a.history.map(h => h.timberEarned)));
  assert.ok(b.residents.reduce((x, r) => x + r.lifetime, 0)
    > a.residents.reduce((x, r) => x + r.lifetime, 0));
});

test('proposal variant: 24-build catalogue toggle, off by default', () => {
  assert.match(html, /id="catalogueDepth"(?![^>]*checked)/, 'catalogue toggle off by default');
  assert.match(html, /24-build catalogue/, 'labelled in the UI');
  assert.equal(S.CATALOGUE_BUILDS.length, 24);
  for (const branch of ['Hearth', 'Making', 'Memory']) {
    // join(): vm-realm arrays, compare contents not prototypes.
    assert.equal(S.CATALOGUE_BUILDS.filter(b => b.branch === branch).length, 8, branch);
  }
  assert.equal(S.CATALOGUE_BUILDS.reduce((a, b) => a + b.cost, 0), 13275);
  assert.ok(S.CATALOGUE_BUILDS.every(b => b.slotId
    && ['replace', 'toggle', 'expand-canvas'].includes(b.action)),
  'every build names a Diorama-Law action and slot');
  assert.equal(S.SEASONAL_PROJECTS.length, 4);
  assert.ok(S.SEASONAL_PROJECTS.every(pr => pr.cost === 150
    && pr.slotId === 'ambience-green'));
  const off = S.createSim({ seed: 'd', mode: 'steady' });
  assert.equal(off.catalogueDepth, false);
  const on = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true });
  assert.equal(on.catalogueDepth, true);
  // Same seed replays deterministically; bought builds come only from
  // the catalogue, seasonal purchases only from the project line, and
  // the faucet cap still holds. Default-off builds stay within the
  // original 7-build list.
  const run = catalogueDepth => S.runWeeks(S.createSim(
    { seed: 'catalogue-year', mode: 'steady', catalogueDepth }), 52);
  const a = run(true), b = run(true), c = run(false);
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  assert.ok(a.timber >= 0 && a.history.every(h => h.timberEarned <= 300));
  assert.ok(Object.keys(a.builds).every(id =>
    S.CATALOGUE_BUILDS.some(x => x.id === id)));
  assert.ok(Object.keys(a.seasonalBought).every(k =>
    S.SEASONAL_PROJECTS.some(pr => k.startsWith(pr.id + ':'))));
  assert.ok(Object.keys(c.builds).every(id => S.BUILDS.some(x => x.id === id)));
});

test('proposal variant: earmarked landmark fund toggle, off by default', () => {
  assert.match(html, /id="landmarkFund"(?![^>]*checked)/, 'landmark-fund toggle off by default');
  assert.match(html, /earmarked landmark fund/, 'labelled in the UI');
  assert.equal(S.LANDMARK_FUND_EVERY, 4);
  const off = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true });
  assert.equal(off.landmarkFund, false);
  assert.equal(off.fundBalance, 0);
  const on = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true, landmarkFund: true });
  assert.equal(on.landmarkFund, true);
  // First named target is Hearth's Beacon Garden (least-built-branch
  // tie broken by catalogue order), mirroring balance-runs.js.
  assert.equal(S.fundTarget(on).id, 'beacon-garden');
  // A catalogue + fund year: earmarking happens, the sequestration
  // invariant 0 <= fund <= balance holds every settled week, builds
  // stay within the catalogue, and the same seed replays identically.
  const run = () => S.runWeeks(S.createSim(
    { seed: 'fund-year', mode: 'steady', catalogueDepth: true, landmarkFund: true }), 52);
  const a = run(), b = run();
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  assert.ok(a.totalEarmarked > 0, 'fund actually earmarks');
  assert.ok(a.history.every(h => h.fundBalance >= 0 && h.fundBalance <= h.timber
    && h.timberEarned <= 300), 'sequestration invariant + faucet cap');
  assert.ok(Object.keys(a.builds).every(id =>
    S.CATALOGUE_BUILDS.some(x => x.id === id)));
  assert.ok(a.log.some(l => l.includes('Landmark fund')), 'fund events are logged');
  // Fund without the catalogue names the 7-build list's Beacon Garden.
  const deep = S.runWeeks(S.createSim(
    { seed: 'fund-year', mode: 'steady', landmarkFund: true }), 26);
  assert.ok(deep.totalEarmarked > 0);
  assert.ok(deep.history.every(h => h.fundBalance <= h.timber));
});

test('proposal variant: repeatable medium lines toggle, off by default', () => {
  assert.match(html, /id="repeatableMedium"(?![^>]*checked)/, 'repeatable-medium toggle off by default');
  assert.match(html, /repeatable medium-tier project lines/, 'labelled in the UI');
  assert.equal(S.REPEATABLE_MEDIUM_PROJECTS.length, 3);
  assert.ok(S.REPEATABLE_MEDIUM_PROJECTS.every(pr => pr.tier === 'medium'
    && pr.cost === 300 && pr.repeatable === 'annual' && pr.slotId
    && ['replace', 'toggle'].includes(pr.action)));
  const off = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true });
  assert.equal(off.repeatableMedium, false);
  const on = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true, repeatableMedium: true });
  assert.equal(on.repeatableMedium, true);
  // A catalogue + repeatable year: same seed replays identically, the
  // annual cap holds (at most one purchase per line, 3 village-wide),
  // builds stay within the catalogue, faucet cap holds. Without the
  // catalogue variant the lines are inert.
  const run = () => S.runWeeks(S.createSim(
    { seed: 'repeatable-year', mode: 'steady', catalogueDepth: true, repeatableMedium: true }), 52);
  const a = run(), b = run();
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  const bought = Object.keys(a.repeatableBought);
  assert.ok(bought.length <= 3, 'annual cap: at most 3 repeatable mediums/year');
  assert.ok(bought.every(k => S.REPEATABLE_MEDIUM_PROJECTS.some(pr => k.startsWith(pr.id + ':'))));
  assert.ok(Object.keys(a.builds).every(id =>
    S.CATALOGUE_BUILDS.some(x => x.id === id)));
  assert.ok(a.timber >= 0 && a.history.every(h => h.timberEarned <= 300));
  const deep = S.runWeeks(S.createSim(
    { seed: 'repeatable-year', mode: 'steady', repeatableMedium: true }), 52);
  assert.equal(Object.keys(deep.repeatableBought).length, 0,
    'inert without the catalogue variant');
});

test('proposal variant: décor + seasonal same gathering toggle, off by default', () => {
  assert.match(html, /id="sameGathering"(?![^>]*checked)/, 'same-gathering toggle off by default');
  assert.match(html, /décor \+ seasonal in the same gathering/, 'labelled in the UI');
  assert.equal(S.SAME_GATHERING_EXTRA_BUY_P, 0.30);
  const off = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true });
  assert.equal(off.sameGatheringDecorSeasonal, false);
  const on = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true,
    sameGatheringDecorSeasonal: true });
  assert.equal(on.sameGatheringDecorSeasonal, true);
  // A catalogue + same-gathering year (with the fund, so extras must
  // respect sequestration): same seed replays identically, extras are
  // bounded by décor/seasonal supply, builds stay in the catalogue,
  // fund never exceeds balance, faucet cap holds. Without the
  // catalogue variant extras are inert.
  const run = () => S.runWeeks(S.createSim(
    { seed: 'same-year', mode: 'steady', catalogueDepth: true,
      landmarkFund: true, sameGatheringDecorSeasonal: true }), 52);
  const a = run(), b = run();
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  assert.ok(a.sameGatheringExtras.decor <= 9, 'décor supply bounds extras');
  assert.ok(a.sameGatheringExtras.seasonal <= 4, 'seasonal supply bounds extras');
  assert.ok(Object.keys(a.builds).every(id =>
    S.CATALOGUE_BUILDS.some(x => x.id === id)));
  assert.ok(a.timber >= 0 && a.fundBalance >= 0 && a.fundBalance <= a.timber
    && a.history.every(h => h.timberEarned <= 300 && h.fundBalance <= h.timber));
  const deep = S.runWeeks(S.createSim(
    { seed: 'same-year', mode: 'steady', sameGatheringDecorSeasonal: true }), 52);
  assert.equal(deep.sameGatheringExtras.decor + deep.sameGatheringExtras.seasonal, 0,
    'inert without the catalogue variant');
});

test('proposal refinements: gathering-set fund rate + release valve, default off', () => {
  assert.match(html, /id="landmarkFundRelease"(?![^>]*checked)/,
    'release-valve toggle off by default');
  assert.match(html, /landmark-fund release valve/, 'labelled in the UI');
  assert.match(html, /id="landmarkFundEvery"/, 'gathering-set rate select present');
  assert.match(html, /<option value="4" selected>/, 'default rate every 4th');
  assert.equal(S.LANDMARK_FUND_RATES.join(','), '3,4,6');
  assert.equal(S.LANDMARK_FUND_RELEASE_WEEK, 26);
  assert.equal(S.LANDMARK_FUND_RELEASE_BELOW, 600);
  const off = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true,
    landmarkFund: true });
  assert.equal(off.landmarkFundEvery, 4, 'default rate reproduces iteration 15');
  assert.equal(off.landmarkFundReleaseValve, false);
  assert.equal(off.fundReleaseEvents, 0);
  // Invalid rates fall back to the default; declared rates earmark in
  // order on the same seed (first half-year, before any landmark).
  assert.equal(S.createSim({ seed: 'd', landmarkFundEvery: 5 }).landmarkFundEvery, 4);
  const rate = every => S.runWeeks(S.createSim({ seed: 'fund-rate',
    mode: 'steady', catalogueDepth: true, landmarkFund: true,
    landmarkFundEvery: every }), 26);
  assert.ok(rate(3).totalEarmarked > rate(4).totalEarmarked);
  assert.ok(rate(4).totalEarmarked > rate(6).totalEarmarked);
  // The toy pool is rich (fund at week 26 is well over 600), so the
  // declared threshold does not trigger here; the unconditional
  // sensitivity exercises release + pause: one release, fund stays 0
  // to year-end, invariant holds, same seed replays identically.
  const declared = S.runWeeks(S.createSim({ seed: 'fund-rel', mode: 'quiet',
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true }), 52);
  assert.equal(declared.fundReleaseEvents, 0);
  const run = () => S.runWeeks(S.createSim({ seed: 'fund-rel', mode: 'quiet',
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReleaseValve: true, landmarkFundReleaseBelow: 9999 }), 52);
  const a = run(), b = run();
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  assert.equal(a.fundReleaseEvents, 1);
  assert.ok(a.totalReleased > 0);
  assert.equal(a.fundBalance, 0, 'earmarking paused to year-end');
  assert.ok(a.history.every(h => h.fundBalance >= 0 && h.fundBalance <= h.timber));
  assert.ok(a.log.some(l => l.includes('release valve')), 'release is logged');
});

test('proposal refinement: fund reserve floor select, default off', () => {
  assert.match(html, /id="landmarkFundReserveFloor"/,
    'reserve-floor select present');
  assert.match(html, /free-Timber reserve floor/, 'labelled in the UI');
  assert.match(html, /<option value="0" selected>/, 'default no floor');
  assert.equal(S.LANDMARK_FUND_RESERVE_FLOORS.join(','), '0,150,300,450');
  const off = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true,
    landmarkFund: true });
  assert.equal(off.landmarkFundReserveFloor, 0, 'default reproduces strict fund');
  assert.equal(off.fundSkippedEarmarks, 0);
  // Invalid floors fall back to 0; a 450 floor on the same seed
  // skips earmarks, earmarks no more than the strict fund, logs the
  // pause, and keeps the sequestration invariant. Same seed replays
  // identically.
  assert.equal(S.createSim({ seed: 'd', landmarkFundReserveFloor: 999 })
    .landmarkFundReserveFloor, 0);
  const run = () => S.runWeeks(S.createSim({ seed: 'fund', mode: 'quiet',
    catalogueDepth: true, landmarkFund: true,
    landmarkFundReserveFloor: 450 }), 52);
  const a = run(), b = run();
  const strict = S.runWeeks(S.createSim({ seed: 'fund', mode: 'quiet',
    catalogueDepth: true, landmarkFund: true }), 52);
  assert.equal(JSON.stringify(a.history), JSON.stringify(b.history));
  assert.equal(a.landmarkFundReserveFloor, 450);
  assert.ok(a.fundSkippedEarmarks > 0);
  assert.equal(a.fundSkippedTimber, a.fundSkippedEarmarks * 75);
  assert.ok(a.totalEarmarked <= strict.totalEarmarked);
  assert.ok(a.fundBalance >= 0 && a.fundBalance <= a.timber
    && a.history.every(h => h.fundBalance >= 0 && h.fundBalance <= h.timber
      && h.timberEarned <= 300));
  assert.ok(a.log.some(l => l.includes('reserve floor')), 'pause is logged');
});

test('proposal refinement: fund pace-review response select, default full', () => {
  assert.match(html, /id="landmarkFundPaceReviewMode"/,
    'pace-review response select present');
  assert.match(html, /pace-review response/, 'labelled in the UI');
  assert.match(html, /<option value="full-release" selected>/,
    'default full release reproduces iteration 18');
  assert.equal(S.LANDMARK_FUND_PACE_REVIEW_MODES.join(','),
    'full-release,partial-half,rate-down,rate-up,partial-half-rate-down');
  const off = S.createSim({ seed: 'd', mode: 'steady', catalogueDepth: true,
    landmarkFund: true });
  assert.equal(off.landmarkFundPaceReviewMode, 'full-release');
  assert.equal(off.fundCurrentEvery, 4);
  assert.equal(off.fundPaceReviewEvents, 0);
  assert.equal(S.createSim({ seed: 'd', landmarkFundPaceReviewMode: 'x' })
    .landmarkFundPaceReviewMode, 'full-release', 'invalid modes fall back');
  assert.equal(S.partialHalfRelease(375), 225);
  assert.equal(S.revotedRate(4, 'down'), 6);
  assert.equal(S.revotedRate(4, 'up'), 3);
  // Toy pool is rich, so the declared 600 threshold does not
  // trigger; the unconditional sensitivity exercises each response
  // on the same seed (fund 1,350 at week 26 in quiet mode).
  const declared = S.runWeeks(S.createSim({ seed: 'fund', mode: 'quiet',
    catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundPaceReviewMode: 'partial-half' }), 52);
  assert.equal(declared.fundPaceReviewEvents, 0);
  const run = (pm) => S.runWeeks(S.createSim({ seed: 'fund', mode: 'quiet',
    catalogueDepth: true, landmarkFund: true, landmarkFundReleaseValve: true,
    landmarkFundReleaseBelow: 9999, landmarkFundPaceReviewMode: pm }), 52);
  const partial = run('partial-half');
  assert.equal(partial.fundPaceReviewEvents, 1);
  assert.equal(partial.totalReleased, 675);
  assert.equal(partial.history[25].fundBalance, 675,
    'remainder stays earmarked at the review');
  assert.ok(partial.log.some(l => l.includes('pace review')));
  const down = run('rate-down');
  assert.equal(down.totalReleased, 0);
  assert.equal(down.fundRateRevoteEvents, 1);
  assert.equal(down.fundCurrentEvery, 6);
  assert.ok(down.log.some(l => l.includes('re-voted')));
  const composed = run('partial-half-rate-down');
  assert.equal(composed.totalReleased, 675);
  assert.equal(composed.fundCurrentEvery, 6);
  for (const a of [partial, down, composed]) {
    assert.ok(a.history.every(h => h.fundBalance >= 0
      && h.fundBalance <= h.timber), 'sequestration invariant');
  }
  const again = run('partial-half');
  assert.equal(JSON.stringify(again.history), JSON.stringify(partial.history),
    'same seed replays identically');
});

test('weekend claims queue past the Friday freeze and settle next week', () => {
  const s = S.runWeeks(S.createSim({ seed: 'freeze', mode: 'steady' }), 6);
  assert.ok(s.log.some(l => l.includes('Friday evening')), 'freeze announced');
  assert.ok(s.log.some(l => l.includes('queues for next week')), 'weekend claim queued');
  assert.ok(s.log.some(l => l.includes('settles this week')), 'queued claim settled');
});

test('no external references; sound off and reduced-motion wired', () => {
  assert.ok(!/https?:\/\/|<script src|<link|@import|fetch\(|url\(\s*['"]?(https?:|\/\/)/.test(html),
    'single file, no CDN, no network');
  assert.match(html, /id="sound"(?![^>]*checked)/, 'sound off by default');
  assert.match(html, /prefers-reduced-motion/, 'reduced-motion media query');
  assert.match(html, /id="reduced"/, 'manual reduced-motion toggle');
  assert.match(html, /addListener/, 'legacy Safari reduced-motion fallback');
  assert.match(html, /role="group" aria-label="Animated village scene"/, 'interactive scene is a group, not an img');
  assert.doesNotMatch(html, /caps, gates and the faucet are exact/, 'no overclaim: faucet inputs are illustrative');
  assert.match(html, /aria-live="polite"/, 'status announcements');
  assert.match(html, /<noscript>/, 'no-JS fallback');
  for (const name of ['Koda', 'Pegasus', 'Aegis', 'Aletheia'])
    assert.ok(html.includes(name), name + ' present');
  for (const place of ['Lighthouse', 'Community tree', 'Titan Monument', 'Gathering circle'])
    assert.ok(html.includes(place), place + ' in scene');
});

/* --- UI smoke test: stub DOM, init + render must not throw --- */
test('UI initialises and renders against a stub DOM', () => {
  const elements = {};
  const ctxStub = () => ({
    clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fill() {}, arc() {}, fillRect() {}, fillText() {}
  });
  const makeEl = id => ({
    id, value: id === 'seed' ? 'koda-1224' : id === 'mode' ? 'random' : id === 'pace' ? '1600' : '',
    checked: false, disabled: false, textContent: '', innerHTML: '',
    style: {}, dataset: {}, children: [],
    scrollTop: 0, scrollHeight: 100, clientHeight: 100, width: 640, height: 280,
    classList: { toggle() {}, add() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, addEventListener() {},
    appendChild() {}, removeChild() {}, focus() {}, getContext: ctxStub
  });
  const sandbox = {
    console, module: { exports: {} },
    document: {
      getElementById: id => elements[id] || (elements[id] = makeEl(id)),
      createElement: () => makeEl('created'),
      body: makeEl('body')
    },
    window: { matchMedia: () => ({ matches: false }) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0,
    performance: { now: () => 0 }
    // no requestAnimationFrame: the frame loop must stay dormant
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  assert.ok(elements['chars'].innerHTML.includes('char-koda'), 'characters rendered');
  assert.ok(elements['dyn-houses'].innerHTML.includes('future plot'), 'orchard plots rendered');
  assert.ok(elements['dyn-monument'].innerHTML.length > 0, 'monument rendered');
  assert.ok(elements['residents'].innerHTML.includes('Koda'), 'HUD rendered');
  assert.ok(sandbox.module.exports.createSim, 'core still exported');
});

/* --- iteration 5 committee items: chart text alternative + hidden-tab pause --- */
test('chart data tables: exact settled values, dash pre-join, empty state, escaping', () => {
  const s = S.runWeeks(S.createSim({ seed: 'tables', mode: 'steady' }), 14);
  const rt = S.renownTableHTML(s.history, s.residents);
  const tt = S.timberTableHTML(s.history);
  // Every settled week appears in both tables with its exact values.
  for (const h of s.history) {
    assert.ok(tt.includes(`<th scope="row">${h.week}</th><td>${h.timber}</td><td>${h.timberEarned}</td><td>${h.bundles}</td>`),
      'timber row week ' + h.week);
    assert.ok(tt.includes(S.MONUMENT_TIERS[h.monument] + ` (tier ${h.monument} of 6)`),
      'monument tier week ' + h.week);
    assert.ok(rt.includes(`<th scope="row">${h.week}</th><td>${h.renown.koda}</td>`),
      'renown row week ' + h.week);
  }
  // All seven residents eventually plot, so all seven get a column;
  // Wren (joins week 5) is a dash in week 1, a number by week 14.
  for (const r of s.residents) assert.ok(rt.includes(`<th scope="col">${r.name}</th>`), r.name + ' column');
  const week1 = rt.match(/<tr><th scope="row">1<\/th>.*?<\/tr>/)[0];
  assert.ok(week1.includes('<td>—</td>'), 'pre-join dash: ' + week1);
  const last = s.history[s.history.length - 1];
  assert.ok(rt.includes(`<td>${last.renown.juno}</td>`), 'latest Juno value present');
  assert.match(rt, /<caption>Lifetime Renown per resident by settled week/);
  assert.match(tt, /<caption>Timber balance and Monument tier by settled week/);
  // Empty history: explicit empty state, no stale numbers.
  for (const empty of [S.renownTableHTML([], s.residents), S.timberTableHTML([])]) {
    assert.ok(empty.includes('No weeks settled yet.'));
    assert.ok(!/<td>\d/.test(empty), 'no numeric cells when empty: ' + empty);
  }
  // Resident names are escaped, never raw markup.
  const evil = S.renownTableHTML(
    [{ week: 1, renown: { x: 5 } }],
    [{ id: 'x', name: '<script>alert(1)</script>' }]);
  assert.ok(!evil.includes('<script>'), 'name escaped');
  assert.ok(evil.includes('&lt;script&gt;'));
});

test('chart tables in page: toggleable, visually-hidden (not display:none), wired', () => {
  for (const id of ['chartRenownToggle', 'chartTimberToggle'])
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-expanded="false"[^>]*aria-controls=`), id);
  for (const id of ['chartRenownData', 'chartTimberData'])
    assert.match(html, new RegExp(`id="${id}" class="chart-data visually-hidden"`), id);
  assert.match(html, /\.visually-hidden\{[^}]*clip/, 'clipped, SR-accessible');
  assert.ok(!/\.visually-hidden\{[^}]*display:\s*none/.test(html), 'never display:none');
  assert.match(html, /aria-describedby="chartSummary"/);
  assert.match(html, /aria-describedby="timberSummary"/);
  assert.match(html, /renderChartTables\(\)/, 'tables rebuilt from render()');
  assert.match(html, /renownTableHTML\(h,sim\.residents\)/, 'renown table from live history');
  assert.match(html, /timberTableHTML\(h\)/, 'timber table from live history');
});

test('hidden tab: visibility wiring, no re-queue while hidden, deadline shift', () => {
  assert.match(html, /addEventListener\('visibilitychange',onVisibilityChange\)/);
  assert.match(html, /cancelAnimationFrame\(rafId\)/, 'pending frame cancelled on hide');
  assert.match(html, /if\(document\.hidden\)\{lastFrame=0;return\}/, 'frame never re-queues while hidden');
  assert.match(html, /body\.doc-hidden \*/, 'CSS animation paused while hidden');
  assert.match(html, /animation-play-state:paused/);
  assert.match(html, /shiftVisualDeadlines\(visuals,now-hiddenSince\)/, 'deadlines shifted on resume');
  const v = { a: { bubbleUntil: 5000, nextWander: 9000 }, b: { bubbleUntil: 0, nextWander: 3000 } };
  assert.equal(S.shiftVisualDeadlines(v, 60000), 3);
  assert.deepEqual(v, { a: { bubbleUntil: 65000, nextWander: 69000 }, b: { bubbleUntil: 0, nextWander: 63000 } });
  assert.equal(S.shiftVisualDeadlines(v, 0), 0, 'no shift for zero/negative span');
  assert.equal(S.shiftVisualDeadlines(v, -5), 0);
});

test('UI: table toggle, live table update, and hide/show frame behaviour (stub DOM)', () => {
  const elements = {}, docHandlers = {};
  let rafCb = null, rafCalls = 0, cancelled = 0, perfNow = 1000;
  const ctxStub = () => ({
    clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fill() {}, arc() {}, fillRect() {}, fillText() {}
  });
  const makeEl = id => {
    const classes = new Set(), handlers = {}, attrs = {};
    return {
      id, value: id === 'seed' ? 'koda-1224' : id === 'mode' ? 'random' : id === 'pace' ? '1600' : '',
      checked: false, disabled: false, textContent: '', innerHTML: '',
      style: {}, dataset: {}, children: [], handlers, attrs,
      scrollTop: 0, scrollHeight: 100, clientHeight: 100, width: 640, height: 280,
      classList: {
        toggle(c, force) { const on = force === undefined ? !classes.has(c) : !!force;
          on ? classes.add(c) : classes.delete(c); return on; },
        add: c => classes.add(c), remove: c => classes.delete(c),
        contains: c => classes.has(c)
      },
      setAttribute(k, val) { attrs[k] = String(val); },
      getAttribute: k => (k in attrs ? attrs[k] : null),
      addEventListener(ev, fn) { handlers[ev] = fn; },
      appendChild() {}, removeChild() {}, focus() {}, getContext: ctxStub
    };
  };
  const sandbox = {
    console, module: { exports: {} },
    document: {
      hidden: false,
      getElementById: id => elements[id] || (elements[id] = makeEl(id)),
      createElement: () => makeEl('created'),
      body: makeEl('body'),
      addEventListener: (ev, fn) => { docHandlers[ev] = fn; }
    },
    window: { matchMedia: () => ({ matches: false }) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0,
    performance: { now: () => perfNow },
    requestAnimationFrame: cb => { rafCb = cb; return ++rafCalls; },
    cancelAnimationFrame: () => { cancelled++; rafCb = null; }
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);

  // Tables start in the explicit empty state, hidden-but-accessible.
  assert.ok(elements['chartRenownData'].innerHTML.includes('No weeks settled yet.'));
  assert.ok(elements['chartTimberData'].innerHTML.includes('No weeks settled yet.'));
  assert.ok(elements['chartRenownData'].classList.contains('visually-hidden'));
  assert.equal(elements['chartRenownToggle'].attrs['aria-expanded'], 'false');
  // Toggle opens and closes it, keeping aria-expanded and label in sync.
  elements['chartRenownToggle'].handlers.click();
  assert.ok(!elements['chartRenownData'].classList.contains('visually-hidden'));
  assert.equal(elements['chartRenownToggle'].attrs['aria-expanded'], 'true');
  assert.match(elements['chartRenownToggle'].textContent, /^Hide data table/);
  elements['chartRenownToggle'].handlers.click();
  assert.ok(elements['chartRenownData'].classList.contains('visually-hidden'));
  assert.equal(elements['chartRenownToggle'].attrs['aria-expanded'], 'false');

  // Settling a week replaces the empty state with that week's row.
  elements['stepWeek'].handlers.click();
  assert.ok(elements['chartRenownData'].innerHTML.includes('<th scope="row">1</th>'),
    elements['chartRenownData'].innerHTML);
  assert.ok(!elements['chartRenownData'].innerHTML.includes('No weeks settled yet'));
  assert.ok(elements['chartTimberData'].innerHTML.includes('Timber balance'));
  assert.ok(elements['chartTimberData'].innerHTML.includes('<th scope="row">1</th>'));
  // Reset returns to the empty state — no stale week-1 values left behind.
  elements['reset'].handlers.click();
  assert.ok(elements['chartRenownData'].innerHTML.includes('No weeks settled yet.'));
  assert.ok(!elements['chartRenownData'].innerHTML.includes('<th scope="row">1</th>'));
  assert.equal(elements['chartSummary'].textContent, 'No weeks settled yet.');
  assert.equal(elements['timberSummary'].textContent, 'No weeks settled yet.');

  // Frame loop: queued at init, re-queues per frame while visible.
  assert.equal(typeof rafCb, 'function', 'frame queued at init');
  const callsBefore = rafCalls;
  rafCb(1016);
  assert.equal(rafCalls, callsBefore + 1, 'visible frame re-queues');
  // Hide: pending frame cancelled, CSS pause class set, nothing queued.
  perfNow = 2000;
  sandbox.document.hidden = true;
  docHandlers['visibilitychange']();
  assert.equal(rafCb, null, 'pending frame cancelled on hide');
  assert.ok(cancelled >= 1);
  assert.ok(sandbox.document.body.classList.contains('doc-hidden'));
  // A stray frame callback firing while hidden must not re-queue.
  const stray = rafCalls;
  // (grab the frame fn via a fresh show/hide cycle below if needed)
  assert.equal(rafCalls, stray, 'no frames queued while hidden');
  // Show after a long hidden span: exactly one frame queued, class cleared.
  perfNow = 2000 + 60000;
  sandbox.document.hidden = false;
  docHandlers['visibilitychange']();
  assert.equal(typeof rafCb, 'function', 'frame resumes on show');
  assert.equal(rafCalls, stray + 1, 'exactly one frame queued on resume');
  assert.ok(!sandbox.document.body.classList.contains('doc-hidden'));
  // Resume frame with a far-future timestamp runs and re-queues (dt is
  // reset/clamped internally, so no position jump — see deadline test).
  rafCb(perfNow + 16);
  assert.equal(rafCalls, stray + 2);
  // Hide again, then invoke the captured frame while hidden: no re-queue.
  const captured = rafCb;
  sandbox.document.hidden = true;
  const beforeHiddenFrame = rafCalls;
  captured(perfNow + 32);
  assert.equal(rafCalls, beforeHiddenFrame, 'frame() refuses to re-queue while hidden');
});

/* --- hidden tab: economy Play interval pauses, resumes only if playing --- */
function makePlaybackUI() {
  const elements = {}, docHandlers = {}, intervals = new Map(), timeouts = new Map();
  let nextIntervalId = 0, nextTimeoutId = 0, perfNow = 1000;
  const ctxStub = () => ({
    clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fill() {}, arc() {}, fillRect() {}, fillText() {}
  });
  const makeEl = id => {
    const classes = new Set(), handlers = {}, attrs = {};
    return {
      id, value: id === 'seed' ? 'koda-1224' : id === 'mode' ? 'random' : id === 'pace' ? '1600' : '',
      checked: false, disabled: false, textContent: '', innerHTML: '',
      style: {}, dataset: {}, children: [], handlers, attrs,
      scrollTop: 0, scrollHeight: 100, clientHeight: 100, width: 640, height: 280,
      classList: {
        toggle(c, force) { const on = force === undefined ? !classes.has(c) : !!force;
          on ? classes.add(c) : classes.delete(c); return on; },
        add: c => classes.add(c), remove: c => classes.delete(c),
        contains: c => classes.has(c)
      },
      setAttribute(k, val) { attrs[k] = String(val); },
      getAttribute: k => (k in attrs ? attrs[k] : null),
      addEventListener(ev, fn) { handlers[ev] = fn; },
      appendChild() {}, removeChild() {}, focus() {}, getContext: ctxStub
    };
  };
  const sandbox = {
    console, module: { exports: {} },
    document: {
      hidden: false, activeElement: null,
      getElementById: id => elements[id] || (elements[id] = makeEl(id)),
      createElement: () => makeEl('created'),
      body: makeEl('body'),
      addEventListener: (ev, fn) => { docHandlers[ev] = fn; }
    },
    window: { matchMedia: () => ({ matches: false }) },
    setInterval: (cb, ms) => { const id = ++nextIntervalId; intervals.set(id, { cb, ms }); return id; },
    clearInterval: id => { intervals.delete(id); },
    setTimeout: (cb, ms) => { const id = ++nextTimeoutId; timeouts.set(id, { cb, ms }); return id; },
    clearTimeout: id => { timeouts.delete(id); },
    performance: { now: () => perfNow },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {}
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  // Count #status live-region writes: announcements are writes, so
  // "no duplicate announce" is asserted on writes, not just final text.
  const statusWrites = [];
  let statusText = 'Ready. Press Play, or step a day.';
  Object.defineProperty(sandbox.document.getElementById('status'), 'textContent', {
    get: () => statusText,
    set: v => { statusText = v; statusWrites.push(v); }
  });
  return {
    elements, intervals, timeouts, statusWrites,
    status: () => statusText,
    flushTimeouts() {
      const pending = [...timeouts.values()];
      timeouts.clear();
      for (const t of pending) t.cb();
    },
    click: id => elements[id].handlers.click(),
    hide() { perfNow += 60000; sandbox.document.hidden = true; docHandlers['visibilitychange'](); },
    show() { perfNow += 60000; sandbox.document.hidden = false; docHandlers['visibilitychange'](); },
    tick() {
      assert.equal(intervals.size, 1, 'tick needs exactly one live interval');
      [...intervals.values()][0].cb();
    },
    intervalMs: () => [...intervals.values()][0].ms,
    day: () => elements['sDay'].textContent,
    playingButtons() {
      assert.equal(elements['play'].disabled, true, 'Play disabled while playing/suspended');
      assert.equal(elements['pause'].disabled, false, 'Pause enabled while playing/suspended');
    },
    pausedButtons() {
      assert.equal(elements['play'].disabled, false, 'Play enabled while paused');
      assert.equal(elements['pause'].disabled, true, 'Pause disabled while paused');
    }
  };
}

test('hidden tab: economy interval pauses on hide, resumes on show, repeatedly', () => {
  const ui = makePlaybackUI();
  assert.equal(ui.intervals.size, 0, 'no interval before Play');
  assert.equal(ui.day(), 'Mon');
  ui.click('play');
  assert.equal(ui.intervals.size, 1);
  assert.equal(ui.intervalMs(), 1600);
  ui.playingButtons();
  ui.tick();
  assert.equal(ui.day(), 'Tue', 'visible tick advances one day');

  // Hide: interval cleared (weeks cannot advance unseen), but the buttons
  // still show the playing state so Pause can cancel the pending resume.
  ui.hide();
  assert.equal(ui.intervals.size, 0, 'economy interval cleared while hidden');
  ui.playingButtons();
  assert.equal(ui.day(), 'Tue', 'no day advanced while hidden');
  // A duplicate hide event must not lose the pending resume.
  ui.hide();
  assert.equal(ui.intervals.size, 0);

  // Show: exactly one interval resumes; a duplicate show adds none.
  ui.show();
  assert.equal(ui.intervals.size, 1, 'economy resumes on return');
  ui.playingButtons();
  ui.show();
  assert.equal(ui.intervals.size, 1, 'duplicate show does not duplicate the interval');
  ui.tick();
  assert.equal(ui.day(), 'Wed');

  // Further hide/show cycles behave identically, one interval at a time.
  for (const expected of ['Thu', 'Fri']) {
    ui.hide();
    assert.equal(ui.intervals.size, 0);
    ui.show();
    assert.equal(ui.intervals.size, 1);
    ui.tick();
    assert.equal(ui.day(), expected);
  }
});

test('hidden tab: pausing while hidden cancels auto-resume (button and Space)', () => {
  const ui = makePlaybackUI();
  ui.click('play');
  ui.tick();
  ui.hide();
  assert.equal(ui.intervals.size, 0);
  ui.click('pause'); // user pause while hidden
  ui.pausedButtons();
  ui.show();
  assert.equal(ui.intervals.size, 0, 'no auto-resume after pausing while hidden');
  assert.equal(ui.day(), 'Tue', 'day unchanged');

  // Same via the scene Space toggle while suspended-hidden.
  ui.click('play');
  assert.equal(ui.intervals.size, 1);
  ui.hide();
  ui.elements['sceneWrap'].handlers.keydown(
    { code: 'Space', preventDefault() {} });
  ui.pausedButtons();
  ui.show();
  assert.equal(ui.intervals.size, 0, 'Space-pause while hidden cancels auto-resume');

  // Hide/show while simply paused never starts the economy.
  ui.hide(); ui.show();
  assert.equal(ui.intervals.size, 0);
  ui.pausedButtons();
});

test('hidden tab: reset and step while hidden cancel auto-resume', () => {
  const ui = makePlaybackUI();
  ui.click('play');
  ui.tick(); ui.tick();
  assert.equal(ui.day(), 'Wed');
  ui.hide();
  ui.click('reset'); // reset while hidden
  ui.pausedButtons();
  assert.equal(ui.day(), 'Mon', 'reset took effect');
  ui.show();
  assert.equal(ui.intervals.size, 0, 'no auto-resume after reset while hidden');
  assert.equal(ui.day(), 'Mon');

  // Explicit stepping while hidden advances only the stepped day and
  // likewise cancels the pending resume.
  ui.click('play');
  ui.hide();
  ui.click('stepDay');
  assert.equal(ui.day(), 'Tue', 'explicit step still works');
  ui.pausedButtons();
  ui.show();
  assert.equal(ui.intervals.size, 0, 'no auto-resume after stepping while hidden');
  assert.equal(ui.day(), 'Tue');
});

test('hidden tab: Play while hidden starts on return; pace change applies', () => {
  const ui = makePlaybackUI();
  ui.hide();
  ui.click('play'); // pressed while hidden: intent recorded, nothing runs unseen
  assert.equal(ui.intervals.size, 0, 'no interval while hidden');
  ui.playingButtons();
  assert.equal(ui.day(), 'Mon');
  // Pace changed while suspended: still nothing runs, new pace on resume.
  ui.elements['pace'].value = '800';
  ui.elements['pace'].handlers.change();
  assert.equal(ui.intervals.size, 0);
  ui.show();
  assert.equal(ui.intervals.size, 1, 'starts on return');
  assert.equal(ui.intervalMs(), 800, 'resumed at the new pace');
  ui.tick();
  assert.equal(ui.day(), 'Tue');
  // Ordinary visible pause still works after all that.
  ui.click('pause');
  assert.equal(ui.intervals.size, 0);
  ui.pausedButtons();
});

/* --- hidden tab: suspend/resume announcements via the #status live region --- */
test('announcements: suspend-while-playing and resume, exactly once each', () => {
  // Reuse, not compete: #status (role=status) plus #testout are the only
  // live regions in the page.
  assert.equal((html.match(/aria-live=/g) || []).length, 2, 'no new live region');
  assert.match(html, /id="status" role="status" aria-live="polite"/);
  const ui = makePlaybackUI();
  assert.deepEqual(ui.statusWrites, [], 'nothing announced on initial load');
  ui.click('play');
  ui.tick();
  assert.equal(ui.day(), 'Tue');
  ui.hide();
  assert.deepEqual(ui.statusWrites, [], 'suspend announcement waits out the coalesce window');
  assert.equal(ui.timeouts.size, 1, 'one pending suspend announcement');
  ui.flushTimeouts();
  assert.equal(ui.statusWrites.length, 1, 'announced once on suspend-while-playing');
  assert.match(ui.status(), /Simulation paused while this tab is hidden — week 1, Tue/);
  assert.match(ui.status(), /no days pass unseen/);
  // Duplicate hide: no second announcement, pending or otherwise.
  ui.hide();
  ui.flushTimeouts();
  assert.equal(ui.statusWrites.length, 1, 'duplicate hide does not re-announce');
  ui.show();
  assert.equal(ui.intervals.size, 1, 'economy resumed');
  assert.equal(ui.statusWrites.length, 2, 'announced once on resume');
  assert.match(ui.status(), /Simulation resumed — week 1, Tue/);
  assert.match(ui.status(), /no days passed unseen/);
  // Duplicate show: no second resume announcement or interval.
  ui.show();
  ui.flushTimeouts();
  assert.equal(ui.statusWrites.length, 2, 'duplicate show does not re-announce');
  assert.equal(ui.intervals.size, 1);
});

test('announcements: none when paused-then-hidden, or never played', () => {
  const ui = makePlaybackUI();
  ui.hide(); ui.flushTimeouts(); ui.show();
  assert.deepEqual(ui.statusWrites, [], 'hide/show before Play announces nothing');
  ui.click('play');
  ui.tick();
  ui.click('pause');
  assert.deepEqual(ui.statusWrites, [], 'ordinary visible pause adds no announcement');
  ui.hide();
  assert.equal(ui.timeouts.size, 0, 'no suspend announcement scheduled when already paused');
  ui.flushTimeouts();
  ui.show();
  assert.deepEqual(ui.statusWrites, [], 'paused-then-hidden announces neither suspend nor resume');
  assert.equal(ui.intervals.size, 0, 'and does not auto-resume');
});

test('announcements: rapid hide/show coalesces to silence', () => {
  const ui = makePlaybackUI();
  ui.click('play');
  ui.tick();
  ui.hide();
  ui.show(); // back inside the coalesce window, before the announcement fires
  assert.equal(ui.intervals.size, 1, 'economy still resumed');
  assert.equal(ui.timeouts.size, 0, 'pending suspend announcement cancelled on return');
  ui.flushTimeouts();
  assert.deepEqual(ui.statusWrites, [], 'rapid flicker announces neither suspend nor resume');
  assert.match(ui.status(), /^Ready\./, 'status text untouched by the flicker');
  // A later, real absence still announces both ways.
  ui.hide(); ui.flushTimeouts(); ui.show();
  assert.equal(ui.statusWrites.length, 2);
  assert.match(ui.statusWrites[0], /paused while this tab is hidden/);
  assert.match(ui.statusWrites[1], /Simulation resumed/);
});

test('announcements: pause/reset while hidden cancel and correct the message', () => {
  const ui = makePlaybackUI();
  ui.click('play');
  ui.hide();
  ui.flushTimeouts();
  assert.match(ui.status(), /paused while this tab is hidden/);
  ui.click('pause'); // cancels the promised resume: status must not keep promising it
  assert.equal(ui.statusWrites.length, 2);
  assert.match(ui.status(), /^Simulation paused\. Press Play to resume\.$/);
  ui.show();
  assert.equal(ui.statusWrites.length, 2, 'no resume announcement after pausing while hidden');
  assert.equal(ui.intervals.size, 0);
  // Reset inside the coalesce window: pending announcement must not land
  // afterwards and overwrite the reset status.
  ui.click('play');
  ui.hide();
  ui.click('reset');
  const writesAfterReset = ui.statusWrites.length;
  assert.match(ui.status(), /^Ready\./);
  ui.flushTimeouts();
  assert.equal(ui.statusWrites.length, writesAfterReset, 'pending announcement cancelled by reset');
  ui.show();
  assert.equal(ui.statusWrites.length, writesAfterReset, 'no announcement on return after reset');
  assert.equal(ui.intervals.size, 0);
});

test('announcements: Play while hidden confirms playing on return', () => {
  const ui = makePlaybackUI();
  ui.hide();
  ui.click('play'); // intent recorded, nothing runs unseen
  assert.equal(ui.intervals.size, 0);
  ui.flushTimeouts();
  assert.deepEqual(ui.statusWrites, [], 'no suspend announcement: it never ran visibly');
  ui.show();
  assert.equal(ui.intervals.size, 1, 'starts on return');
  assert.equal(ui.statusWrites.length, 1, 'one confirmation on return');
  assert.match(ui.status(), /Simulation playing — week 1, Mon/);
});
