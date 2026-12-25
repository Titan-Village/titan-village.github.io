'use strict';
/**
 * Village XP v1.0 prototype proofs.
 * Run:  node --test xp-tests.js
 * Each describe block names the charter section it proves.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const xp = require('./xp-engine.js');

const DAY = 24 * 60 * 60 * 1000;

// ------------------------------------------------------------------ §2 caps
test.describe('§2 Renown caps 25/40/20/15, total 100', () => {
  test('caps are exactly 25/40/20/15 and sum to the 100 weekly cap', () => {
    assert.deepEqual({ ...xp.RENOWN_CAPS }, {
      personalQuest: 25, theme: 40, review: 20, presentation: 15,
    });
    const sum = Object.values(xp.RENOWN_CAPS).reduce((a, b) => a + b, 0);
    assert.equal(sum, 100);
    assert.equal(xp.RENOWN_WEEKLY_CAP, 100);
  });

  test('each source awards in full up to its own cap, then stops', () => {
    for (const [source, cap] of Object.entries(xp.RENOWN_CAPS)) {
      const atCap = xp.awardRenown({}, source, cap);
      assert.equal(atCap.awarded, cap, source);
      assert.equal(atCap.capped, false, source);
      const over = xp.awardRenown(atCap.week, source, 10);
      assert.equal(over.awarded, 0, `${source} beyond cap`);
      assert.equal(over.cappedBy, 'source-cap', source);
    }
  });

  test('an oversized single claim is trimmed to the source cap', () => {
    const r = xp.awardRenown({}, 'theme', 999);
    assert.equal(r.awarded, 40);
    assert.equal(r.capped, true);
  });

  test('a full week from all four sources totals exactly 100, never more', () => {
    const { week, total } = xp.clampRenownWeek({
      personalQuest: 100, theme: 100, review: 100, presentation: 100,
    });
    assert.deepEqual(week, { personalQuest: 25, theme: 40, review: 20, presentation: 15 });
    assert.equal(total, 100);
  });

  test('ceiling-only: awarding 0 is valid, no floor, no penalty', () => {
    const r = xp.awardRenown({}, 'theme', 0);
    assert.equal(r.awarded, 0);
    assert.equal(r.weekTotal, 0);
    assert.equal(xp.clampRenownWeek({}).total, 0);
  });

  test('unknown source and negative amounts are rejected', () => {
    assert.throws(() => xp.awardRenown({}, 'messages', 5), TypeError);
    assert.throws(() => xp.awardRenown({}, 'theme', -1), TypeError);
    assert.throws(() => xp.awardRenown({}, 'theme', NaN), TypeError);
  });

  test('awardRenown does not mutate its input week', () => {
    const week = { theme: 10 };
    xp.awardRenown(week, 'theme', 5);
    assert.deepEqual(week, { theme: 10 });
  });
});

// ---------------------------------------------------------------- §2 levels
test.describe('§2 Levels L2 100 L3 250 L4 450 L5 700 L6 1000, then +400', () => {
  test('thresholds match the charter exactly', () => {
    assert.equal(xp.renownForLevel(1), 0);
    assert.equal(xp.renownForLevel(2), 100);
    assert.equal(xp.renownForLevel(3), 250);
    assert.equal(xp.renownForLevel(4), 450);
    assert.equal(xp.renownForLevel(5), 700);
    assert.equal(xp.renownForLevel(6), 1000);
  });

  test('after L6 each level costs +400', () => {
    assert.equal(xp.renownForLevel(7), 1400);
    assert.equal(xp.renownForLevel(8), 1800);
    assert.equal(xp.renownForLevel(10), 2600);
  });

  test('levelForRenown: exact threshold earns the level, one below does not', () => {
    for (const [renown, level] of [[0, 1], [99, 1], [100, 2], [249, 2], [250, 3],
      [449, 3], [450, 4], [699, 4], [700, 5], [999, 5], [1000, 6],
      [1399, 6], [1400, 7], [10000, 28]]) {
      assert.equal(xp.levelForRenown(renown).level, level, `${renown} Renown`);
    }
  });

  test('progress fields are consistent', () => {
    const r = xp.levelForRenown(300);
    assert.equal(r.level, 3);
    assert.equal(r.threshold, 250);
    assert.equal(r.nextThreshold, 450);
    assert.equal(r.intoLevel, 50);
    assert.equal(r.toNextLevel, 150);
  });

  test('renownForLevel and levelForRenown round-trip for L1..L20', () => {
    for (let level = 1; level <= 20; level += 1) {
      assert.equal(xp.levelForRenown(xp.renownForLevel(level)).level, level);
    }
  });
});

// ------------------------------------------------------------- §2 newcomer
test.describe('§2 Newcomer joins at median level - 1', () => {
  test('odd village: median minus one', () => {
    assert.equal(xp.newcomerStartLevel([2, 4, 6]), 3); // median 4
    assert.equal(xp.newcomerStartLevel([5]), 4);
  });

  test('even village: lower median minus one (documented prototype choice)', () => {
    assert.equal(xp.newcomerStartLevel([2, 4, 6, 8]), 3); // lower median 4
  });

  test('floored at L1: a village of beginners, and an empty village', () => {
    assert.equal(xp.newcomerStartLevel([1, 1, 1]), 1);
    assert.equal(xp.newcomerStartLevel([]), 1);
  });

  test('input order does not matter and input is not mutated', () => {
    const levels = [6, 2, 4];
    assert.equal(xp.newcomerStartLevel(levels), 3);
    assert.deepEqual(levels, [6, 2, 4]);
  });

  test('start Renown is the threshold of the start level', () => {
    assert.equal(xp.newcomerStartRenown([2, 4, 6]), 250); // L3
    assert.equal(xp.newcomerStartRenown([]), 0);          // L1
  });
});

// ---------------------------------------------------------------- §2 freeze
test.describe('§2 Renown week freezes Friday T-24h', () => {
  const freezeAt = 1_700_000_000_000;
  test('claim at or before the freeze settles this week', () => {
    assert.equal(xp.settlementWeek(freezeAt - 1, freezeAt), 'current');
    assert.equal(xp.settlementWeek(freezeAt, freezeAt), 'current');
  });
  test('claim after the freeze settles next week, never retroactively', () => {
    assert.equal(xp.settlementWeek(freezeAt + 1, freezeAt), 'next');
  });
});

// ----------------------------------------------------------- §2 diminishing
test.describe('§2 Anti-farming diminishing returns 100/50/25/0', () => {
  test('factors are 1, 0.5, 0.25, 0 and stay 0', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 99].map(xp.diminishingFactor),
      [1, 0.5, 0.25, 0, 0, 0]);
  });
  test('repeat same-type awards shrink 40 -> 20 -> 10 -> 0', () => {
    assert.deepEqual([0, 1, 2, 3].map((n) => xp.applyDiminishing(40, n)),
      [40, 20, 10, 0]);
  });
});

// ------------------------------------------------------- §2 active / quorum
test.describe('§2 Active = verified action in prior 14 days, frozen at launch', () => {
  const launchAt = 100 * DAY;
  const residents = [
    { id: 'recent', lastVerifiedActionAt: launchAt - 1 * DAY },
    { id: 'edge', lastVerifiedActionAt: launchAt - 14 * DAY },
    { id: 'stale', lastVerifiedActionAt: launchAt - 14 * DAY - 1 },
    { id: 'never', lastVerifiedActionAt: null },
    { id: 'future', lastVerifiedActionAt: launchAt + DAY },
    { id: 'newcomer', lastVerifiedActionAt: launchAt, newcomerGrace: true },
  ];

  test('14-day window is inclusive; stale/never/future/grace are excluded', () => {
    assert.deepEqual([...xp.freezeActiveResidents(residents, launchAt)],
      ['edge', 'recent']);
  });

  test('the frozen set cannot shift mid-week', () => {
    const frozen = xp.freezeActiveResidents(residents, launchAt);
    assert.equal(Object.isFrozen(frozen), true);
    residents[3].lastVerifiedActionAt = launchAt; // later activity...
    assert.deepEqual([...frozen], ['edge', 'recent']); // ...changes nothing
  });

  test('quorum is ceil(half of active); 3 active => 2, never silently 3', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(xp.quorumFor),
      [0, 1, 1, 2, 2, 3, 3, 4]);
  });
});

// ------------------------------------------------------------- §2 bundles
test.describe('§2 Timber bundles: >=2 residents, >=2 types, civic gate, quorum', () => {
  const ctx3 = { activeResidentIds: ['a', 'b', 'c'] }; // quorum 2
  const good = {
    size: 'small',
    contributions: [
      { residentId: 'a', type: 'build', tag: 'craft', verified: true },
      { residentId: 'b', type: 'review', tag: 'civic', verified: true },
    ],
  };

  test('a bundle meeting every gate completes and pays 75', () => {
    const r = xp.evaluateBundle(good, ctx3);
    assert.equal(r.complete, true);
    assert.equal(r.timber, 75);
    assert.deepEqual(r.failures, []);
  });

  test('solo grinding cannot complete a bundle', () => {
    const solo = {
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'a', type: 'review', tag: 'civic', verified: true },
        { residentId: 'a', type: 'write', tag: 'civic', verified: true },
      ],
    };
    const r = xp.evaluateBundle(solo, ctx3);
    assert.equal(r.complete, false);
    assert.ok(r.failures.includes('needs-2-residents'));
    assert.equal(r.timber, 0);
  });

  test('one contribution type is not enough', () => {
    const r = xp.evaluateBundle({
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'b', type: 'build', tag: 'civic', verified: true },
      ],
    }, ctx3);
    assert.equal(r.complete, false);
    assert.ok(r.failures.includes('needs-2-types'));
  });

  test('small bundle needs >=1 verified Civic; craft alone fails', () => {
    const r = xp.evaluateBundle({
      size: 'small',
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'b', type: 'write', tag: 'craft', verified: true },
      ],
    }, ctx3);
    assert.equal(r.complete, false);
    assert.ok(r.failures.includes('needs-1-civic'));
  });

  test('medium/large bundles need >=2 verified Civic', () => {
    for (const size of ['medium', 'large']) {
      const one = xp.evaluateBundle({ ...good, size }, ctx3);
      assert.equal(one.complete, false, size);
      assert.ok(one.failures.includes('needs-2-civic'), size);
      const two = xp.evaluateBundle({
        size,
        contributions: [
          ...good.contributions,
          { residentId: 'c', type: 'integrate', tag: 'civic', verified: true },
        ],
      }, ctx3);
      assert.equal(two.complete, true, size);
    }
  });

  test('unverified contributions count toward nothing', () => {
    const r = xp.evaluateBundle({
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'b', type: 'review', tag: 'civic', verified: false },
      ],
    }, ctx3);
    assert.equal(r.complete, false);
    assert.equal(r.stats.distinctResidents, 1);
    assert.equal(r.stats.civicCount, 0);
  });

  test('quorum: 2 of 5 active is not half; 3 of 5 is', () => {
    const ctx5 = { activeResidentIds: ['a', 'b', 'c', 'd', 'e'] }; // quorum 3
    const two = xp.evaluateBundle(good, ctx5);
    assert.equal(two.complete, false);
    assert.ok(two.failures.includes('quorum-not-met'));
    const three = xp.evaluateBundle({
      contributions: [
        ...good.contributions,
        { residentId: 'c', type: 'write', tag: 'craft', verified: true },
      ],
    }, ctx5);
    assert.equal(three.complete, true);
  });

  test('a returning resident outside the active set counts to the numerator', () => {
    const r = xp.evaluateBundle({
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'returning', type: 'review', tag: 'civic', verified: true },
      ],
    }, ctx3);
    assert.equal(r.complete, true); // 2 contributors >= quorum 2
  });

  test('unknown contribution types do not count as a type', () => {
    const r = xp.evaluateBundle({
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'b', type: 'chatting', tag: 'civic', verified: true },
      ],
    }, ctx3);
    assert.equal(r.stats.distinctTypes, 1);
    assert.equal(r.complete, false);
  });

  test('weekly faucet: 75 per bundle, hard max 300 (5th bundle pays 0)', () => {
    const bundles = Array.from({ length: 6 }, () => good);
    const { total, results } = xp.awardTimberWeek(bundles, ctx3);
    assert.equal(total, 300);
    assert.deepEqual(results.map((r) => r.timberPaid), [75, 75, 75, 75, 0, 0]);
    assert.equal(results[4].cappedByWeeklyMax, true);
    assert.equal(xp.TIMBER_PER_BUNDLE, 75);
    assert.equal(xp.TIMBER_WEEKLY_MAX, 300);
  });

  test('incomplete bundles pay 0 and do not consume the faucet', () => {
    const bad = { contributions: [] };
    const { total } = xp.awardTimberWeek([bad, good, good, good, good], ctx3);
    assert.equal(total, 300);
  });
});

// ------------------------------------- proposal-only defences (rec. 7)
// NOT in the charter: both options default off, and charter behaviour
// above must be unchanged when they are absent.
test.describe('Proposal defences: credit cap ≤2, medium Civic ≥2 distinct', () => {
  const ctx3 = { activeResidentIds: ['a', 'b', 'c'] }; // quorum 2
  const c = (residentId, type, tag) => ({ residentId, type, tag, verified: true });
  // Medium bundle whose 2 Civic items both come from resident a.
  const oneCivicResident = {
    size: 'medium',
    contributions: [c('a', 'build', 'civic'), c('a', 'review', 'civic'), c('b', 'write', 'craft')],
  };
  const pairBundle = {
    size: 'small',
    contributions: [c('a', 'build', 'craft'), c('b', 'review', 'civic')],
  };

  test('distinct-Civic defence is off by default (charter behaviour)', () => {
    assert.equal(xp.evaluateBundle(oneCivicResident, ctx3).complete, true);
    assert.equal(xp.evaluateBundle(oneCivicResident,
      { ...ctx3, distinctMediumCivic: false }).complete, true);
  });

  test('distinct-Civic defence: medium needs Civic from ≥2 residents', () => {
    const r = xp.evaluateBundle(oneCivicResident,
      { ...ctx3, distinctMediumCivic: true });
    assert.equal(r.complete, false);
    assert.ok(r.failures.includes('needs-2-distinct-civic'));
    assert.equal(r.stats.civicCount, 2);
    assert.equal(r.stats.civicDistinctResidents, 1);
    const fixed = xp.evaluateBundle({
      size: 'medium',
      contributions: [c('a', 'build', 'civic'), c('b', 'review', 'civic')],
    }, { ...ctx3, distinctMediumCivic: true });
    assert.equal(fixed.complete, true);
  });

  test('distinct-Civic defence leaves small bundles unchanged', () => {
    const small = { ...oneCivicResident, size: 'small' };
    assert.equal(xp.evaluateBundle(small,
      { ...ctx3, distinctMediumCivic: true }).complete, true);
  });

  test('credit cap is off by default: same pair fills every bundle', () => {
    const { total, creditCounts } = xp.awardTimberWeek(
      [pairBundle, pairBundle, pairBundle, pairBundle], ctx3);
    assert.equal(total, 300);
    assert.deepEqual(creditCounts, { a: 4, b: 4 }); // tracked, not capped
  });

  test('credit cap ≤2: third bundle from same pair is stripped and fails', () => {
    const { total, results, creditCounts } = xp.awardTimberWeek(
      [pairBundle, pairBundle, pairBundle, pairBundle],
      { ...ctx3, bundleCreditCap: true });
    assert.equal(xp.PROPOSED_BUNDLE_CREDIT_CAP, 2);
    assert.equal(total, 150);
    assert.deepEqual(results.map((r) => r.complete), [true, true, false, false]);
    assert.deepEqual(results[2].creditCappedResidentIds, ['a', 'b']);
    assert.deepEqual(creditCounts, { a: 2, b: 2 });
  });

  test('credit cap strips only capped residents; bundle can complete on others', () => {
    const trio = {
      size: 'small',
      contributions: [c('a', 'build', 'craft'), c('b', 'write', 'craft'),
        c('c', 'review', 'civic'), c('d', 'integrate', 'craft')],
    };
    const { total, results } = xp.awardTimberWeek(
      [pairBundle, pairBundle, trio], { ...ctx3, bundleCreditCap: 2 });
    // a and b capped after two bundles; trio completes on c + d alone.
    assert.equal(results[2].complete, true);
    assert.deepEqual(results[2].creditCappedResidentIds, ['a', 'b']);
    assert.equal(total, 225);
  });

  test('incomplete bundles consume no credit', () => {
    const bad = { size: 'small', contributions: [c('a', 'build', 'craft')] };
    const { total, creditCounts } = xp.awardTimberWeek(
      [bad, pairBundle, pairBundle, pairBundle],
      { ...ctx3, bundleCreditCap: true });
    assert.equal(total, 150); // two completes, third capped — bad cost nothing
    assert.deepEqual(creditCounts, { a: 2, b: 2 });
  });

  test('both defences compose; invalid cap is rejected', () => {
    const { total } = xp.awardTimberWeek(
      [oneCivicResident, pairBundle, pairBundle],
      { ...ctx3, bundleCreditCap: true, distinctMediumCivic: true });
    assert.equal(total, 150); // medium fails distinct-Civic, pair bundles pay
    assert.throws(() => xp.awardTimberWeek([pairBundle],
      { ...ctx3, bundleCreditCap: 1.5 }), TypeError);
  });
});

// ------------------------------------------------------- §10 verification
test.describe('§10 Claimant != verifier', () => {
  test('a different resident with an artifact link verifies', () => {
    assert.deepEqual(
      xp.verifyClaim({ claimantId: 'a', verifierId: 'b', artifactRef: 'PR #1' }),
      { ok: true, reason: null },
    );
  });
  test('self-verification is rejected', () => {
    const r = xp.verifyClaim({ claimantId: 'a', verifierId: 'a', artifactRef: 'PR #1' });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'claimant-is-verifier');
  });
  test('missing verifier or artifact is rejected', () => {
    assert.equal(xp.verifyClaim({ claimantId: 'a', artifactRef: 'x' }).ok, false);
    assert.equal(xp.verifyClaim({ claimantId: 'a', verifierId: 'b' }).reason,
      'missing-artifact');
  });
});

// ---------------------------------------------------------- §5 privacy gate
test.describe('§5 Privacy gate denylist over every public string field', () => {
  test('clean village prose passes', () => {
    const r = xp.privacyGate({
      tier: 'Beacon',
      blurb: 'The lantern path glows; two new plaques joined the hall.',
      cards: [{ headline: 'Terrace song shipped', thanks: 'for the review' }],
    });
    assert.equal(r.ok, true);
    assert.deepEqual(r.hits, []);
  });

  test('every charter denylist term is caught, case-insensitively', () => {
    const dirty = ['InBody', 'scan', 'bulk', 'cut', 'deload', 'macro',
      'protein', 'weigh', 'body composition', 'weigh-in', 'SMM', 'PBF', 'kcal'];
    for (const term of dirty) {
      const r = xp.privacyGate({ blurb: `after the ${term} moved` });
      assert.equal(r.ok, false, term);
      assert.ok(r.hits.length >= 1, term);
    }
  });

  test('variants are caught: scans, scanned, macros, bulking, cutting, weighed', () => {
    for (const word of ['scans', 'scanned', 'macros', 'bulking', 'cutting',
      'weighed', 'weighing', 'deloading', 'proteins']) {
      assert.equal(xp.privacyGate({ note: `we are ${word} now` }).ok, false, word);
    }
  });

  test('directional prose leaks are blocked even with no numbers', () => {
    const r = xp.privacyGate({
      demo: 'after the scan moved up a tier this morning',
    });
    assert.equal(r.ok, false);
    assert.deepEqual(r.hits, [{ path: '$.demo', term: 'scan' }]);
  });

  test('nested strings and array entries are all scanned, with paths', () => {
    const r = xp.privacyGate({ cards: [{ thanks: 'great protein tips' }] });
    assert.equal(r.ok, false);
    assert.equal(r.hits[0].path, '$.cards[0].thanks');
    assert.equal(r.hits[0].term, 'protein');
  });

  test('word boundaries: "cute" and "scandal" do not trip cut/scan', () => {
    assert.equal(xp.privacyGate({ blurb: 'a cute scandal at the cute cottage' }).ok, true);
  });

  test('fails closed on innocent uses too (rewrite the prose)', () => {
    assert.equal(xp.privacyGate({ blurb: 'we cut the ribbon' }).ok, false);
  });

  test('banned keys never appear: kg, timestamps, locations, kcal...', () => {
    for (const key of ['kg', 'kilograms', 'timestamp', 'location', 'kcal',
      'body_fat', 'latitude']) {
      const r = xp.privacyGate({ [key]: 1 });
      assert.equal(r.ok, false, key);
      assert.equal(r.hits[0].term, `banned-key:${key}`, key);
    }
  });

  test('numbers and coarse tiers alone are fine; hits never echo the prose', () => {
    assert.equal(xp.privacyGate({ tierIndex: 3, timber: 225 }).ok, true);
    const r = xp.privacyGate({ blurb: 'secret scan words' });
    assert.equal(JSON.stringify(r.hits).includes('secret'), false);
  });
});

// ----------------------------------------------------------- §6 monument
test.describe('§6 Titan Monument: coarse tiers, ratchet-only, no XP', () => {
  test('seven coarse tiers, Surveyed Ground to Titan Crown', () => {
    assert.deepEqual([...xp.MONUMENT_TIERS], [
      'Surveyed Ground', 'Foundation', 'First Stone', 'Twin Pillars',
      'Arch', 'Beacon', 'Titan Crown',
    ]);
  });

  test('a checkpoint can raise the tier', () => {
    const r = xp.advanceMonument(1, 3);
    assert.equal(r.tierIndex, 3);
    assert.equal(r.tier, 'Twin Pillars');
    assert.equal(r.moved, true);
  });

  test('ratchet: regression pauses, never demolishes', () => {
    const r = xp.advanceMonument(4, 1);
    assert.equal(r.tierIndex, 4);
    assert.equal(r.tier, 'Arch');
    assert.equal(r.state, 'holding');
    assert.equal(r.moved, false);
  });

  test('maintenance is Restorative Sanctuary, tier untouched either way', () => {
    for (const mode of ['travel', 'deload', 'illness', 'holiday']) {
      for (const proposed of [0, 6]) {
        const r = xp.advanceMonument(3, proposed, mode);
        assert.equal(r.tierIndex, 3, `${mode}/${proposed}`);
        assert.equal(r.state, 'restorative-sanctuary', mode);
      }
    }
  });

  test('never purchasable, grants no XP, in every transition', () => {
    for (const r of [xp.advanceMonument(0, 6), xp.advanceMonument(6, 0),
      xp.advanceMonument(2, 2, 'holiday')]) {
      assert.equal(r.xpGranted, 0);
      assert.equal(r.purchasable, false);
    }
  });

  test('out-of-range tiers are rejected', () => {
    assert.throws(() => xp.advanceMonument(0, 7), TypeError);
    assert.throws(() => xp.advanceMonument(-1, 2), TypeError);
  });
});

// --------------------------------------------------------- §4 diorama law
test.describe('§4 Diorama Law: replace, toggle in a slot, or expand canvas', () => {
  test('replace with a slot/target is allowed', () => {
    assert.equal(xp.checkDioramaUnlock({ action: 'replace', slotId: 'roof' }).ok, true);
    assert.equal(xp.checkDioramaUnlock({ action: 'replace', replacesId: 'bench' }).ok, true);
  });

  test('toggle within a fixed slot is allowed; slotless toggle is not', () => {
    assert.equal(xp.checkDioramaUnlock({ action: 'toggle', slotId: 'banner' }).ok, true);
    assert.equal(xp.checkDioramaUnlock({ action: 'toggle' }).ok, false);
  });

  test('expanding the canvas is allowed only if it truly expands', () => {
    assert.equal(xp.checkDioramaUnlock(
      { action: 'expand-canvas', expandsCanvas: true }).ok, true);
    assert.equal(xp.checkDioramaUnlock(
      { action: 'expand-canvas', expandsCanvas: false }).ok, false);
  });

  test('merely adding a permanent object is forbidden', () => {
    const r = xp.checkDioramaUnlock({ action: 'add', slotId: 'lawn' });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'diorama-law-no-merely-add');
  });

  test('attachments are slot-capped at 3 active', () => {
    assert.equal(xp.checkAttachments(3).ok, true);
    assert.equal(xp.checkAttachments(4).ok, false);
    assert.equal(xp.MAX_ACTIVE_ATTACHMENTS, 3);
  });

  test('seasonal dressing swaps within the ambience budget, never layers', () => {
    assert.equal(xp.checkSeasonalSwap(50, 50).ok, true);
    assert.equal(xp.checkSeasonalSwap(51, 50).ok, false);
  });
});

// ------------------------------------------------------------- determinism
test.describe('Determinism / purity of the engine', () => {
  test('same inputs give identical outputs; constants are frozen', () => {
    const bundle = {
      contributions: [
        { residentId: 'a', type: 'build', tag: 'craft', verified: true },
        { residentId: 'b', type: 'review', tag: 'civic', verified: true },
      ],
    };
    const ctx = { activeResidentIds: ['a', 'b', 'c'] };
    assert.deepEqual(xp.evaluateBundle(bundle, ctx), xp.evaluateBundle(bundle, ctx));
    assert.equal(Object.isFrozen(xp.RENOWN_CAPS), true);
    assert.equal(Object.isFrozen(xp.MONUMENT_TIERS), true);
  });
});
