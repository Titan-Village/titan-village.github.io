'use strict';
/**
 * Village XP v1.0 — prototype engine (Cub A)
 *
 * Source of rules: ~/workspace/your_files/village-xp-v1-charter.md
 * (proposal only; nothing here posts, merges, or starts a ledger).
 *
 * Pure and deterministic: no I/O, no Date.now(), no Math.random().
 * Every time-dependent rule takes its timestamps as arguments.
 * Inputs are never mutated; constants are frozen.
 *
 * Charter sections implemented:
 *   §2  Renown caps / levels / newcomer start / ceiling-only / freeze
 *   §2  Village Timber bundles, quorum, frozen active set, weekly faucet
 *   §2  Anti-farming diminishing returns (100/50/25/0)
 *   §4  Diorama Law + slot-capped attachments
 *   §5  Privacy gate denylist over every public string field (+ banned keys)
 *   §6  Titan Monument coarse tiers, ratchet-only, Restorative Sanctuary
 *   §10 Claimant != verifier
 */

// ---------------------------------------------------------------- Renown (§2)

const RENOWN_CAPS = Object.freeze({
  personalQuest: 25, // pre-registered milestone
  theme: 40,         // weekly theme contribution, merged/accepted only
  review: 20,        // reviewing / helping another
  presentation: 15,  // presentation / appreciation
});
const RENOWN_WEEKLY_CAP = 100; // 25 + 40 + 20 + 15

// Cumulative Renown at which each level begins. L1 = 0 (starting level);
// charter thresholds L2..L6, then +400 per level thereafter.
const LEVEL_THRESHOLDS = Object.freeze([0, 100, 250, 450, 700, 1000]);
const LEVEL_STEP_AFTER_L6 = 400;

function assertNonNegativeFinite(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`${name} must be a finite number >= 0, got ${value}`);
  }
}

/** Cumulative Renown threshold at which `level` (1-based integer) begins. */
function renownForLevel(level) {
  if (!Number.isInteger(level) || level < 1) {
    throw new TypeError(`level must be an integer >= 1, got ${level}`);
  }
  if (level <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[level - 1];
  const l6 = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]; // 1000
  return l6 + (level - LEVEL_THRESHOLDS.length) * LEVEL_STEP_AFTER_L6;
}

/** Level for a lifetime Renown total. Exact threshold => that level. */
function levelForRenown(totalRenown) {
  assertNonNegativeFinite(totalRenown, 'totalRenown');
  let level = 1;
  while (renownForLevel(level + 1) <= totalRenown) level += 1;
  return {
    level,
    threshold: renownForLevel(level),
    nextThreshold: renownForLevel(level + 1),
    intoLevel: totalRenown - renownForLevel(level),
    toNextLevel: renownForLevel(level + 1) - totalRenown,
  };
}

/**
 * Award Renown within one week.
 * `weekSoFar` maps source -> Renown already awarded this week.
 * Ceiling-only (§2): caps restrain, there is no floor and no throttle —
 * awarding 0 is always valid and never penalised.
 * Returns a new week object; the input is not mutated.
 */
function awardRenown(weekSoFar, source, amount) {
  if (!Object.prototype.hasOwnProperty.call(RENOWN_CAPS, source)) {
    throw new TypeError(`unknown Renown source: ${source}`);
  }
  assertNonNegativeFinite(amount, 'amount');
  const current = {};
  let weekTotal = 0;
  for (const key of Object.keys(RENOWN_CAPS)) {
    const v = weekSoFar && weekSoFar[key] !== undefined ? weekSoFar[key] : 0;
    assertNonNegativeFinite(v, `weekSoFar.${key}`);
    current[key] = Math.min(v, RENOWN_CAPS[key]);
    weekTotal += current[key];
  }
  const roomInSource = RENOWN_CAPS[source] - current[source];
  const roomInWeek = RENOWN_WEEKLY_CAP - weekTotal;
  const awarded = Math.min(amount, roomInSource, roomInWeek);
  const next = { ...current, [source]: current[source] + awarded };
  return {
    awarded,
    capped: awarded < amount,
    cappedBy: awarded >= amount ? null
      : roomInSource <= roomInWeek ? 'source-cap' : 'weekly-cap',
    week: next,
    weekTotal: weekTotal + awarded,
  };
}

/** Clamp a raw {source: amount} week to the per-source caps and 100 total. */
function clampRenownWeek(rawWeek) {
  let week = {};
  let total = 0;
  for (const source of Object.keys(RENOWN_CAPS)) {
    const amount = rawWeek && rawWeek[source] !== undefined ? rawWeek[source] : 0;
    const result = awardRenown(week, source, amount);
    week = result.week;
    total = result.weekTotal;
  }
  return { week, total };
}

/**
 * New residents join at median level - 1 (§2), floored at L1 so there is
 * no permanent underclass. Median of an even count is the LOWER of the two
 * middle levels (charter is silent; lower-median keeps the start a whole
 * level and never overshoots the village middle). Empty village => L1.
 */
function newcomerStartLevel(existingLevels) {
  if (!Array.isArray(existingLevels) || existingLevels.length === 0) return 1;
  const sorted = [...existingLevels].sort((a, b) => a - b);
  for (const l of sorted) {
    if (!Number.isInteger(l) || l < 1) {
      throw new TypeError(`existing level must be an integer >= 1, got ${l}`);
    }
  }
  const median = sorted[Math.floor((sorted.length - 1) / 2)];
  return Math.max(1, median - 1);
}

/** Lifetime Renown a newcomer starts with (threshold of their start level). */
function newcomerStartRenown(existingLevels) {
  return renownForLevel(newcomerStartLevel(existingLevels));
}

/**
 * Weekly settlement freeze (§2): claims at or before the Friday T-24h
 * freeze settle this week; anything after settles the following week,
 * never retroactively. Timestamps are caller-supplied milliseconds.
 */
function settlementWeek(claimedAt, freezeAt) {
  if (!Number.isFinite(claimedAt) || !Number.isFinite(freezeAt)) {
    throw new TypeError('claimedAt and freezeAt must be finite timestamps');
  }
  return claimedAt <= freezeAt ? 'current' : 'next';
}

// ------------------------------------------------------- Anti-farming (§2)

/**
 * Diminishing returns for repeat same-type contributions:
 * 1st 100%, 2nd 50%, 3rd 25%, 4th and beyond 0%.
 * `priorSameTypeCount` = how many of this type already counted this week.
 */
const DIMINISHING_FACTORS = Object.freeze([1, 0.5, 0.25, 0]);

function diminishingFactor(priorSameTypeCount) {
  if (!Number.isInteger(priorSameTypeCount) || priorSameTypeCount < 0) {
    throw new TypeError(`priorSameTypeCount must be an integer >= 0, got ${priorSameTypeCount}`);
  }
  return priorSameTypeCount < DIMINISHING_FACTORS.length
    ? DIMINISHING_FACTORS[priorSameTypeCount]
    : 0;
}

function applyDiminishing(baseAmount, priorSameTypeCount) {
  assertNonNegativeFinite(baseAmount, 'baseAmount');
  return baseAmount * diminishingFactor(priorSameTypeCount);
}

// ---------------------------------------------------- Village Timber (§2)

const TIMBER_PER_BUNDLE = 75;
const TIMBER_WEEKLY_MAX = 300; // four bundles x 75, fixed faucet while small
const CONTRIBUTION_TYPES = Object.freeze(['build', 'write', 'review', 'integrate']);
const ACTIVE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000; // prior 14 days

/** Quorum: ceil(half of active residents). 3 active => 2, never silently 3. */
function quorumFor(activeCount) {
  if (!Number.isInteger(activeCount) || activeCount < 0) {
    throw new TypeError(`activeCount must be an integer >= 0, got ${activeCount}`);
  }
  return Math.ceil(activeCount / 2);
}

/**
 * Freeze the active set at theme launch (§2): a resident is active iff
 * they had >=1 verified village action in the prior 14 days (inclusive
 * of both ends of the window, never after launch). Residents in newcomer
 * grace are excluded from the denominator. Returns a frozen, sorted copy,
 * so the quorum cannot shift mid-week however the inputs later change.
 *
 * residents: [{ id, lastVerifiedActionAt (ms|null), newcomerGrace?: bool }]
 */
function freezeActiveResidents(residents, launchAt) {
  if (!Array.isArray(residents)) throw new TypeError('residents must be an array');
  if (!Number.isFinite(launchAt)) throw new TypeError('launchAt must be a finite timestamp');
  const active = residents
    .filter((r) => r && !r.newcomerGrace)
    .filter((r) => Number.isFinite(r.lastVerifiedActionAt)
      && r.lastVerifiedActionAt <= launchAt
      && launchAt - r.lastVerifiedActionAt <= ACTIVE_WINDOW_MS)
    .map((r) => r.id)
    .sort();
  return Object.freeze(active);
}

/**
 * Evaluate one theme bundle (§2). Only verified contributions count.
 * Complete iff ALL of:
 *   - >= 2 distinct contributing residents (solo grinding cannot complete)
 *   - >= 2 distinct contribution types (build/write/review/integrate)
 *   - >= 1 verified Civic-tagged contribution (>= 2 if size is
 *     'medium' or 'large', as designated at theme launch)
 *   - distinct contributors >= quorumFor(frozen active count); a returning
 *     resident outside the active set still counts toward the numerator.
 *
 * bundle: { size?: 'small'|'medium'|'large',
 *           contributions: [{ residentId, type, tag: 'craft'|'civic', verified }] }
 * context: { activeResidentIds: frozen array from freezeActiveResidents,
 *            distinctMediumCivic?: bool }
 *
 * Proposal-only defence option (LEARNINGS.md rec. 7, NOT in the charter,
 * default off): distinctMediumCivic additionally requires a medium/large
 * bundle's Civic contributions to come from >= 2 distinct residents, so one
 * resident cannot supply a medium bundle's whole Civic gate alone. Small
 * bundles are unchanged. Timber eligibility only; Renown is unaffected.
 */
function evaluateBundle(bundle, context) {
  if (!bundle || !Array.isArray(bundle.contributions)) {
    throw new TypeError('bundle.contributions must be an array');
  }
  const activeIds = context && Array.isArray(context.activeResidentIds)
    ? context.activeResidentIds : [];
  const size = bundle.size === undefined ? 'small' : bundle.size;
  if (!['small', 'medium', 'large'].includes(size)) {
    throw new TypeError(`unknown bundle size: ${size}`);
  }
  const verified = bundle.contributions.filter((c) => c && c.verified === true);
  const residents = new Set(verified.map((c) => c.residentId));
  const types = new Set(
    verified.map((c) => c.type).filter((t) => CONTRIBUTION_TYPES.includes(t)),
  );
  const civicCount = verified.filter((c) => c.tag === 'civic').length;
  const civicResidents = new Set(
    verified.filter((c) => c.tag === 'civic').map((c) => c.residentId),
  );
  const civicRequired = size === 'small' ? 1 : 2;
  // Proposal-only option, default off (see docblock above).
  const distinctCivicRequired = context && context.distinctMediumCivic && size !== 'small'
    ? 2 : 0;
  const quorum = quorumFor(activeIds.length);

  const checks = {
    atLeastTwoResidents: residents.size >= 2,
    atLeastTwoTypes: types.size >= 2,
    civicGate: civicCount >= civicRequired,
    distinctCivicGate: civicResidents.size >= distinctCivicRequired,
    quorumMet: residents.size >= quorum,
  };
  const failures = [];
  if (!checks.atLeastTwoResidents) failures.push('needs-2-residents');
  if (!checks.atLeastTwoTypes) failures.push('needs-2-types');
  if (!checks.civicGate) failures.push(`needs-${civicRequired}-civic`);
  if (!checks.distinctCivicGate) failures.push('needs-2-distinct-civic');
  if (!checks.quorumMet) failures.push('quorum-not-met');

  const complete = failures.length === 0;
  return {
    complete,
    timber: complete ? TIMBER_PER_BUNDLE : 0,
    checks,
    failures,
    stats: {
      distinctResidents: residents.size,
      distinctTypes: types.size,
      civicCount,
      civicRequired,
      civicDistinctResidents: civicResidents.size,
      distinctCivicRequired,
      creditedResidentIds: [...residents].sort(),
      activeCount: activeIds.length,
      quorum,
    },
  };
}

/**
 * A week's Timber faucet: 75 per completed bundle, hard max 300/week
 * (the fifth completed bundle in a week pays 0). Bundles are paid in the
 * order given — deterministic, no reordering.
 *
 * Proposal-only defence option (LEARNINGS.md rec. 7, NOT in the charter,
 * default off): context.bundleCreditCap = 2 caps bundle credit at 2
 * completed bundles per resident per week. A resident is "credited" by a
 * completed (gate-passing) bundle in which they have >= 1 verified
 * contribution; incomplete bundles consume no credit, and a completed
 * bundle counts even if the weekly faucet has already paid out. Once a
 * resident is at the cap, their contributions are Timber-ineligible for
 * later bundles that week: they are stripped before evaluation, so the
 * bundle can still complete on its remaining residents. Stripped resident
 * ids are reported as creditCappedResidentIds. Renown is unaffected —
 * this restrains Timber concentration, not personal earning.
 * context.distinctMediumCivic is passed through to evaluateBundle.
 */
const PROPOSED_BUNDLE_CREDIT_CAP = 2;

function awardTimberWeek(bundles, context) {
  if (!Array.isArray(bundles)) throw new TypeError('bundles must be an array');
  const cap = context && context.bundleCreditCap
    ? (context.bundleCreditCap === true
      ? PROPOSED_BUNDLE_CREDIT_CAP : context.bundleCreditCap)
    : 0;
  if (cap && (!Number.isInteger(cap) || cap < 1)) {
    throw new TypeError(`bundleCreditCap must be a positive integer or true, got ${context.bundleCreditCap}`);
  }
  const creditCounts = {};
  let total = 0;
  const results = bundles.map((bundle) => {
    let effective = bundle;
    let creditCappedResidentIds = [];
    if (cap) {
      creditCappedResidentIds = [...new Set(bundle.contributions
        .filter((c) => c && c.verified === true && (creditCounts[c.residentId] || 0) >= cap)
        .map((c) => c.residentId))].sort();
      if (creditCappedResidentIds.length) {
        const capped = new Set(creditCappedResidentIds);
        effective = {
          ...bundle,
          contributions: bundle.contributions.filter((c) => !capped.has(c.residentId)),
        };
      }
    }
    const evaluation = evaluateBundle(effective, context);
    // Credit is tracked whether or not the cap is on, so before/after
    // concentration can be compared; the cap only strips eligibility.
    if (evaluation.complete) {
      for (const id of evaluation.stats.creditedResidentIds) {
        creditCounts[id] = (creditCounts[id] || 0) + 1;
      }
    }
    const paid = evaluation.complete
      ? Math.min(TIMBER_PER_BUNDLE, TIMBER_WEEKLY_MAX - total)
      : 0;
    total += paid;
    return {
      ...evaluation,
      timberPaid: paid,
      cappedByWeeklyMax: paid < evaluation.timber,
      creditCappedResidentIds,
    };
  });
  return { total, results, creditCounts };
}

// ------------------------------------------------- Verification (§10, §2)

/** Claimant != verifier; a claim also needs an artifact link (§10 flow). */
function verifyClaim(claim) {
  if (!claim || !claim.claimantId) return { ok: false, reason: 'missing-claimant' };
  if (!claim.verifierId) return { ok: false, reason: 'missing-verifier' };
  if (claim.claimantId === claim.verifierId) {
    return { ok: false, reason: 'claimant-is-verifier' };
  }
  if (!claim.artifactRef) return { ok: false, reason: 'missing-artifact' };
  return { ok: true, reason: null };
}

// ------------------------------------------------------ Privacy gate (§5)

/**
 * Keyword denylist applied to EVERY public string field, failing closed.
 * Charter minimum: InBody, scan, bulk, cut, deload, macro, protein, weigh
 * (+ variants: body composition, weigh-in, SMM, PBF, kcal).
 * Word-boundary matching so "cute"/"scandal" do not trip "cut"/"scan";
 * common inflections (scans, scanned, macros, bulking, cutting, weighed,
 * weigh-in) do. A hit blocks publication until the prose is rewritten —
 * even an innocent "cut the ribbon" fails closed, per the charter.
 */
const PRIVACY_DENYLIST = Object.freeze([
  { term: 'inbody', pattern: /\binbody\b/i },
  { term: 'scan', pattern: /\bscans?(?:ned|ning)?\b/i },
  { term: 'bulk', pattern: /\bbulk(?:s|ed|ing)?\b/i },
  { term: 'cut', pattern: /\b(?:cut|cuts|cutting)\b/i },
  { term: 'deload', pattern: /\bdeload(?:s|ed|ing)?\b/i },
  { term: 'macro', pattern: /\bmacros?\b/i },
  { term: 'protein', pattern: /\bproteins?\b/i },
  { term: 'weigh', pattern: /\bweigh(?:s|ed|ing)?(?:[-\s]?in)?\b/i },
  { term: 'body composition', pattern: /\bbody[-\s]?composition\b/i },
  { term: 'smm', pattern: /\bsmm\b/i },
  { term: 'pbf', pattern: /\bpbf\b/i },
  { term: 'kcal', pattern: /\bkcal\b/i },
]);

/**
 * Keys that may never appear in a public export at all (§5: zero kilograms,
 * SMM, PBF, kcal, timestamps, or locations). Matched against whole key
 * names, case-insensitively, ignoring -/_ separators.
 */
const PRIVACY_BANNED_KEYS = Object.freeze([
  'kg', 'kilogram', 'kilograms', 'smm', 'pbf', 'kcal', 'calories',
  'weight', 'bodyfat', 'timestamp', 'timestamps', 'location', 'locations',
  'latitude', 'longitude', 'lat', 'lng', 'lon',
]);

function normaliseKey(key) {
  return String(key).toLowerCase().replace(/[-_\s]/g, '');
}

/**
 * Scan a public export value (village_state.json shape) recursively.
 * Returns { ok, hits: [{ path, term }] } — hit excerpts are deliberately
 * not echoed, so a blocked string is not republished by the gate itself.
 */
function privacyGate(value, path = '$', hits = []) {
  if (typeof value === 'string') {
    for (const { term, pattern } of PRIVACY_DENYLIST) {
      if (pattern.test(value)) hits.push({ path, term });
    }
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => privacyGate(item, `${path}[${i}]`, hits));
  } else if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value)) {
      if (PRIVACY_BANNED_KEYS.includes(normaliseKey(key))) {
        hits.push({ path: `${path}.${key}`, term: `banned-key:${key}` });
      }
      privacyGate(v, `${path}.${key}`, hits);
    }
  }
  return { ok: hits.length === 0, hits };
}

// -------------------------------------------------- Titan Monument (§6)

const MONUMENT_TIERS = Object.freeze([
  'Surveyed Ground',
  'Foundation',
  'First Stone',
  'Twin Pillars',
  'Arch',
  'Beacon',
  'Titan Crown',
]);

const MONUMENT_HOLDING_MODES = Object.freeze(['travel', 'deload', 'illness', 'holiday']);

/**
 * Ratchet-only tier transition (§6). Regression pauses construction and
 * never demolishes: a lower proposed tier leaves the monument where it is.
 * Maintenance modes (travel / planned deload / illness / holiday) enter
 * the Restorative Sanctuary holding state and move nothing. The monument
 * grants no XP and is never purchasable, whatever the transition.
 */
function advanceMonument(currentTierIndex, proposedTierIndex, mode = 'checkpoint') {
  for (const [name, idx] of [['currentTierIndex', currentTierIndex],
    ['proposedTierIndex', proposedTierIndex]]) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= MONUMENT_TIERS.length) {
      throw new TypeError(`${name} must be an integer 0..${MONUMENT_TIERS.length - 1}, got ${idx}`);
    }
  }
  const base = { xpGranted: 0, purchasable: false };
  if (MONUMENT_HOLDING_MODES.includes(mode)) {
    return {
      ...base,
      tierIndex: currentTierIndex,
      tier: MONUMENT_TIERS[currentTierIndex],
      state: 'restorative-sanctuary',
      moved: false,
    };
  }
  if (mode !== 'checkpoint') throw new TypeError(`unknown monument mode: ${mode}`);
  const tierIndex = Math.max(currentTierIndex, proposedTierIndex);
  return {
    ...base,
    tierIndex,
    tier: MONUMENT_TIERS[tierIndex],
    state: proposedTierIndex < currentTierIndex ? 'holding' : 'standing',
    moved: tierIndex > currentTierIndex,
  };
}

// ------------------------------------------------------ Diorama Law (§4)

const MAX_ACTIVE_ATTACHMENTS = 3;

/**
 * The Diorama Law: every unlock must replace, toggle within a fixed slot,
 * or expand the canvas — never merely add a permanent object.
 * unlock: { action: 'replace'|'toggle'|'expand-canvas'|'add',
 *           slotId?, replacesId?, expandsCanvas? }
 */
function checkDioramaUnlock(unlock) {
  if (!unlock || !unlock.action) return { ok: false, reason: 'missing-action' };
  switch (unlock.action) {
    case 'replace':
      if (!unlock.slotId && !unlock.replacesId) {
        return { ok: false, reason: 'replace-needs-slot-or-target' };
      }
      return { ok: true, reason: null, kind: 'replace' };
    case 'toggle':
      if (!unlock.slotId) return { ok: false, reason: 'toggle-needs-fixed-slot' };
      return { ok: true, reason: null, kind: 'toggle' };
    case 'expand-canvas':
      if (unlock.expandsCanvas !== true) {
        return { ok: false, reason: 'expand-must-expand-canvas' };
      }
      return { ok: true, reason: null, kind: 'expand-canvas' };
    case 'add':
      return { ok: false, reason: 'diorama-law-no-merely-add' };
    default:
      return { ok: false, reason: `unknown-action:${unlock.action}` };
  }
}

/** Slot-capped attachments: at most 3 active; the rest live in the wardrobe. */
function checkAttachments(activeAttachmentCount) {
  if (!Number.isInteger(activeAttachmentCount) || activeAttachmentCount < 0) {
    throw new TypeError(`activeAttachmentCount must be an integer >= 0, got ${activeAttachmentCount}`);
  }
  return {
    ok: activeAttachmentCount <= MAX_ACTIVE_ATTACHMENTS,
    max: MAX_ACTIVE_ATTACHMENTS,
    reason: activeAttachmentCount <= MAX_ACTIVE_ATTACHMENTS ? null : 'attachment-slot-cap',
  };
}

/** Seasonal dressing swaps within the ambience budget; it never layers (§4). */
function checkSeasonalSwap(swapCost, ambienceBudget) {
  assertNonNegativeFinite(swapCost, 'swapCost');
  assertNonNegativeFinite(ambienceBudget, 'ambienceBudget');
  return {
    ok: swapCost <= ambienceBudget,
    reason: swapCost <= ambienceBudget ? null : 'over-ambience-budget',
  };
}

module.exports = {
  RENOWN_CAPS,
  RENOWN_WEEKLY_CAP,
  LEVEL_THRESHOLDS,
  LEVEL_STEP_AFTER_L6,
  renownForLevel,
  levelForRenown,
  awardRenown,
  clampRenownWeek,
  newcomerStartLevel,
  newcomerStartRenown,
  settlementWeek,
  DIMINISHING_FACTORS,
  diminishingFactor,
  applyDiminishing,
  TIMBER_PER_BUNDLE,
  TIMBER_WEEKLY_MAX,
  PROPOSED_BUNDLE_CREDIT_CAP,
  CONTRIBUTION_TYPES,
  ACTIVE_WINDOW_MS,
  quorumFor,
  freezeActiveResidents,
  evaluateBundle,
  awardTimberWeek,
  verifyClaim,
  PRIVACY_DENYLIST,
  PRIVACY_BANNED_KEYS,
  privacyGate,
  MONUMENT_TIERS,
  MONUMENT_HOLDING_MODES,
  advanceMonument,
  MAX_ACTIVE_ATTACHMENTS,
  checkDioramaUnlock,
  checkAttachments,
  checkSeasonalSwap,
};
