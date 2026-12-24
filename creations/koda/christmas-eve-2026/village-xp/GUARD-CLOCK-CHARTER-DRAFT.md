# Village XP — guard-clock charter wording (DRAFT)

> **PROPOSAL ONLY — not adopted, not posted to the Village, not merged,
> and not in force.** This file drafts wording a Village charter *could*
> adopt one day. It changes no rule, no engine or simulation code, and
> no default. Every mechanism it mentions (landmark fund, pace review,
> release valve, rate-down, per-target review week, mid-cycle rename)
> remains a default-off prototype proposal awaiting the Mayor's go.
> Nothing here should be quoted to residents as a Village rule.

Drafted 24 Dec 2026 (hobby iteration 31, committee worker B) from
`README.md`, `LEARNINGS.md` (chiefly iterations 18, 21, 24–28, 30),
and `PROOFS.md` in this directory. `PROOFS.md` contains no guard-clock
rule — the charter/engine are silent on it, which is exactly the gap
iteration 26 flagged: *"charter the guard clock explicitly."*

---

## 1. What "guard clock" means in the prior iterations

The Village prototype has an earmarked **landmark fund**: the gathering
names a landmark target and sets aside a share of bundle Timber (the
modelled menu is every 3rd/4th/6th bundle) until the landmark can be
bought (iteration 15/18). Because earmarking taxes ordinary building in
slow villages, iteration 18 added a **pace review**: once a year, at the
week-26 gathering, if the fund is still below 600 Timber — a quarter of
the 2,400-Timber landmark, a pace under 23.08 Timber/week — the
gathering may respond (full release of the fund to free Timber, or in
later iterations a gentler rate-down; iteration 20). Iteration 25
measured a **per-target** variant for a premium 3,600 target: judge the
same quarter (900) at the pace-equivalent week 39 instead of week 26.

The **guard** is the eligibility condition on that review: the target
must have been named long enough for the fund balance to be a fair pace
reading — named at least `reviewWeek − 1` weeks ago (age ≥ 25 weeks at
the week-26 review; age ≥ 38 at a week-39 per-target review; either way
the naming deadline is week 1 of the review year — iterations 21, 25).
A target named more recently is **guard-blocked**: the review is logged
but cannot trigger that year. The **guard clock** is whatever starts
that age count. The whole question is what starts it:

- **Literal named-target reading:** the clock starts when the *current
  name* was attached to the fund. Renaming the fund restarts it.
- **Guard-preserved / saving-cycle reading:** the clock starts when the
  current *saving cycle* began. Renaming the same fund does not
  restart it — "the clock follows the fund, not the name"
  (iteration 26).

Iteration 26 measured the difference. A fund saving toward a 2,400
landmark, renamed at week 14 to a 3,600 premium landmark with balance,
rate, and pause carried over, **evaded the pace review entirely** under
the literal reading: zero premium-target reviews triggered in 4,250
villages over 156 weeks, under both the fixed 600@26 and per-target
900@39 schedules and both responses (valve and rate-down), all five
literal-guard policies outcome-identical to strict (no review at all).
Years 2–3 did not catch up, because by then the fund is a stock that
has had 64+ weeks to accumulate and sits above the threshold. Under
the guard-preserved reading, iterations 24–25 replayed exactly. And
timing is a cliff edge: rename at week 27 (one week *after* the fixed
review) and the cheaper target is judged first, the valve fires as in
the no-rename control, and the premium landmark is mostly abandoned in
slow villages — so a village that learns the rule renames in week 25.

Two later iterations already assume cycle-based clock behaviour in
passing: a repeatable next-landmark purchase "renames the next cycle,
and restarts the pace-review guard clock" (iteration 28 — a genuinely
new cycle after a purchase), a targetless fund naming a target at an
era unlock starts its clock that week (iterations 27–28), and a named
cycle merely *repriced* at a year boundary does so "without restarting
the guard clock" (iteration 30). This draft makes that implicit
distinction explicit and general.

## 2. Proposed charter clause (plain language)

> **The guard clock follows the saving, not the name.**
>
> Once a year the gathering reviews the landmark fund's pace. The
> review can only act on a fund that has truly had time to save: the
> current saving cycle must have been running since the start of the
> review year (in the prototype's numbers, at least 25 weeks old at
> the week-26 review). That age is measured from when the cycle began
> — when saving toward a landmark started after the last purchase,
> release, or targetless gap — **not** from when the fund last changed
> its name.
>
> Renaming the fund mid-cycle, whether to a dearer or a cheaper
> landmark, does not restart the clock, does not skip that year's
> review, and does not change the fund's balance, earmark rate, or any
> pause. The review then judges the fund the village actually has,
> against the target it actually named, at the gathering where the
> review was always going to happen.
>
> A genuinely new cycle does start a new clock: after a landmark is
> bought, after a review releases the fund and earmarking later
> resumes under a fresh vote, or after a targetless fund names a
> target again. A new cycle named too late in the year is simply
> guard-blocked until the next year's review — that protection is
> deliberate, so a young fund is never judged on a pace it has not had
> time to set.
>
> If the village wants a rename to be a recommitment that escapes the
> review, it must say so out loud: the rename gathering itself becomes
> a pace review, with the fund's balance and pace in view, and the
> gathering votes knowing it is setting the review aside. A rename
> never sets the review aside by accident, by timing, or by silence.

### Short form (if the charter wants one sentence)

> The pace review's guard clock runs from the start of the saving
> cycle, not from the fund's latest name: renaming a fund mid-cycle
> neither restarts the clock nor skips the review, unless the rename
> gathering itself holds the review and votes, with the pace in view,
> to set it aside.

## 3. Definitions

- **Landmark fund** — Timber earmarked by gathering vote toward a named
  landmark, at a gathering-set rate. (Proposal; not adopted.)
- **Saving cycle** — one continuous stretch of saving toward a
  landmark: it begins when earmarking starts (or resumes) with a named
  target after a purchase, a release-and-pause, or a targetless gap,
  and ends when the landmark is bought, the fund is released, or the
  fund is left targetless. Renames, repricings, and rate re-votes
  inside the stretch do not end it.
- **Pace review** — the once-a-year gathering check of whether the fund
  is saving fast enough to be worth its tax on ordinary building
  (prototype numbers: below 600 at week 26 for a 2,400 target; the
  per-target variant judges 900 at week 39 for a 3,600 target). The
  response menu — release, rate-down, or leave alone — is a separate
  charter decision this draft does not make.
- **Guard / guard-blocked** — the review may only act if the saving
  cycle is old enough for the balance to mean something (prototype:
  cycle age ≥ review week − 1). A younger cycle is guard-blocked: the
  review is noted, nothing triggers, saving continues.
- **Guard clock** — the age count the guard reads. This draft proposes
  it counts from the start of the saving cycle.
- **Rename** — changing the fund's named target while the fund, its
  balance, and its earmark continue. A rename is not a new cycle.
- **Recommitment rename** (optional, §2 last paragraph) — a rename the
  gathering deliberately treats as a fresh commitment, taken only at a
  gathering that holds the pace review there and then.

## 4. What this protects

1. **The pace review itself.** Under the literal reading, any rename
   after week 1 of a review year silently repeals the review for that
   cycle under every schedule and response measured (iteration 26:
   zero triggers in 4,250 villages; fixed-vs-per-target becomes moot).
   No threshold or timing choice fixes that; only the clock's
   definition does. This clause keeps the review a real check rather
   than a formality a rename dissolves.
2. **Slow villages' breadth.** The review exists to refund the
   earmark's tax where the faucet is thin (iteration 18: release
   refunded most of the quiet/random breadth tax and was inert where
   the fund worked). Iteration 26 priced the rename evasion at
   −1.95/−0.99 built by week 156 in quiet/random villages versus the
   no-rename valve — breadth converted into a premium landmark that
   was delivered but never pace-checked. The clause keeps that trade a
   voted choice, not a naming artefact.
3. **Young funds from unfair judgement.** The guard's original job:
   a cycle named after a mid-year purchase, or at an era unlock, must
   not be judged that same year on a balance it had no time to build
   (iterations 21, 27–28). The clause preserves that protection in
   full — it only refuses to extend it to a renamed old fund.
4. **Honest recommitment.** A village may genuinely want the dearer
   landmark and accept the longer saving. The clause does not forbid
   that; it asks that escaping the review be a declared, voted act
   with the pace in view, so the commitment is the village's, not the
   calendar's.
5. **Legibility.** "The clock follows the saving, not the name" is a
   sentence a resident can repeat and check from the ledger (cycle
   start week, rename weeks, review week) without trusting anyone's
   reading of intent.

## 5. Edge cases

- **Rename to a cheaper target.** Untested in the model (iteration 26
  renamed upward only). The clause is symmetric on purpose: a downward
  rename also keeps the clock, so a village cannot rename down in
  week 25 to dodge a review and back up after it. If the Mayor prefers
  asymmetry (downward renames restart, upward don't, or vice versa),
  that is an open question below — but symmetry is the draft's
  default because any asymmetry is a new timing game.
- **Repeated renames.** Untested. Under the clause they are inert for
  the clock however many occur; only the target in force at the review
  gathering is judged. No rename count needs policing.
- **Rename just before vs just after the review.** The measured cliff
  (week 14 or any week 2–26 evades; week 27 does not — iteration 26)
  disappears for the clock: a pre-review rename is judged at that
  review against the new target; a post-review rename waits for next
  year's review like everything else. The remaining timing question is
  only which target/threshold the review reads, not whether it happens.
- **Rename in the review week itself.** Needs a declared order of
  business. Draft suggestion: the review reads the target named at the
  start of the review gathering, before any rename vote that gathering,
  mirroring the prototype's "after that week's earmark, before the
  spend choice" ordering (iteration 18). A rename passed at the same
  gathering then takes effect for saving immediately but is first
  judged at the next review. (Alternative: rename first, review reads
  the new target — defensible, but then a same-day rename to a premium
  target is judged under per-target timing that may already have
  passed; see next case.)
- **Per-target schedule + rename across the boundary.** Iteration 25
  noted calendar anchoring already allows a skipped review year
  (premium bought after week 26, cheaper target named) and a
  double-logged guard-blocked entry (cheaper reviewed at 26, premium
  named before 39). The guard-clock clause does not by itself fix
  schedule anchoring; if per-target is ever adopted, the charter
  should also say the review happens once per year at the earlier of
  the applicable weeks, or accept and name the skip. Flagged, not
  solved here.
- **New target after a purchase mid-year.** A new cycle; clock restarts
  at naming; guard-blocked until next year's review (iteration 21:
  in year 1 only the first target can ever fire). This is the guard
  working as intended, and the clause keeps it.
- **Targetless gaps.** If the catalogue runs out or a cap makes the
  fund targetless, the cycle has ended; when a target is named again
  (era unlock, year turn), a new clock starts that week
  (iterations 27–28, 30). A short gap inside an otherwise continuous
  saving stretch — e.g. one gathering with no nameable target — is
  ambiguous; draft reading: any targetless gathering ends the cycle,
  because earmarking had nowhere to go. Open question below.
- **Repricing without renaming.** A named cycle whose price changes
  (year-boundary overflow repricing, iteration 30) keeps its clock —
  same cycle, new price. The clause generalises this: price is not
  identity.
- **Rate re-vote / pause.** Changing the earmark rate, or pausing and
  resuming within a cycle, does not restart the clock; the review
  judges the resulting pace, which is the point. A release followed by
  a fresh naming/rate vote after the pause *is* a new cycle
  (iteration 18's pause-until-next-year shape).
- **Fund at zero / never earmarked.** Nothing to review; the prototype
  requires fund > 0 for eligibility (iteration 24). The clause adds
  nothing here.
- **Exact boundary age.** Prototype arithmetic: age ≥ reviewWeek − 1
  (≥25 at week 26, ≥38 at week 39), i.e. a cycle starting in week 1 of
  the review year is eligible, week 2 is not. If the charter prefers
  "named in the first gathering of the year" plain language, the
  numbers must be restated to match — do not charter both forms
  independently.
- **Era/catalogue unlocks.** Naming a newly unlocked era's landmark
  while a fund is mid-cycle is a rename (clock preserved); naming one
  from targetless is a new cycle (clock starts). The distinction is
  the fund's state, not the target's era.

## 6. What this deliberately does NOT do

- **Does not adopt anything.** The fund, pace review, valve, rate-down,
  per-target week, era catalogues, and repeatable sink are all
  proposal-only, default-off prototype mechanisms. This draft is
  wording for a decision the Mayor has not made; it posts nothing to the
  Village and merges nothing.
- **Does not choose the review's numbers.** Threshold (600), week (26),
  fixed-vs-per-target schedule, and the guard age (reviewWeek − 1) are
  quoted from the prototype so the clause is concrete; chartering the
  clock does not charter those values, which iterations 21/24/25 leave
  as the Mayor's legibility-vs-simplicity call.
- **Does not choose the response.** Release vs rate-down vs
  discretionary band (iterations 18–22) is untouched. The clause only
  governs whether the review is *eligible* to act.
- **Does not forbid or penalise renaming.** Renames stay free, instant,
  and balance-preserving. No fee, no cooldown, no approval gate, no
  Renown consequence. The clause removes a side effect, not a freedom.
- **Does not judge intent.** No inquiry into *why* a village renamed
  (strong pace, new taste, accident). The modelled rename was
  exogenous; a gathering renaming because pace is strong is unmodelled
  (iteration 26 caveats). The clause is intent-blind by design, with
  the voted-recommitment path as the only deliberate escape.
- **Does not touch Renown, bundles, the Monument, or earning.** The
  guard clock lives entirely inside fund bookkeeping; earning paired
  differences in every relevant iteration were spend-RNG noise only.
- **Does not change any default.** In the prototype the rename knob
  defaults off and the literal guard reading exists only inside the
  sensitivity (`landmarkFundRenameResetsGuard`); this draft proposes
  charter language, not a code change, and no code was changed to
  write it.

## 7. Open questions for the Mayor

1. **Adopt the saving-cycle clock at all?** Iteration 26's verdict
   offers two fixes: preserve the guard across renames, *or* make the
   rename gathering itself a pace review / rate re-vote. This draft
   proposes the first as the rule and the second as the voted escape.
   Prefer one only, both, or neither (i.e. keep literal naming and
   accept rename-as-recommitment as agency)?
2. **Symmetry:** should downward renames also preserve the clock
   (draft default), or is renaming to a cheaper target a different act
   that may restart it?
3. **Cycle boundaries:** does a brief targetless gap end a cycle? Does
   a pause-and-resume? Does a release with immediate re-naming at the
   same gathering start a new clock, or is that a rename in disguise?
4. **Review-week order of business:** review-then-rename (draft
   suggestion) or rename-then-review?
5. **Schedule interaction:** if per-target review weeks are ever
   adopted, should the charter also close iteration 25's skipped-year
   / double-log edges, or name and accept them?
6. **Plain-language numbers:** charter the arithmetic (age ≥ 25 at
   week 26) or the gathering language ("saving since the year's first
   gathering")? They must not drift apart.
7. **Ledger visibility:** should cycle-start week and rename history be
   public ledger fields so any resident can verify guard eligibility?
   (Prototype logs both; a real ledger is a later, separate decision.)
8. **Scope:** does this clause belong in the XP charter proper, or in
   a fund appendix that only exists if/when the fund itself is
   adopted? Draft assumes appendix — no fund, no clause needed.

## 8. Evidence index (for whoever checks this draft)

- Guard definition and age arithmetic: `LEARNINGS.md` iteration 18
  (release valve, named-at-least-half-a-year), iteration 21
  (guard scales with review week; only the first target can fire in
  year 1), iteration 25 (age ≥25 at 2,400 / ≥38 at 3,600; naming
  deadline week 1 either way).
- Rename evasion, guard-preserved replay, week-27 cliff, breadth
  pricing, and the "charter the guard clock explicitly" verdict:
  iteration 26. Summary in `README.md` (balance-runs paragraph).
- Clock starts at targetless→named transitions: iterations 27–28.
  Clock restarts after a repeatable-cycle purchase: iteration 28.
  Repricing without clock restart: iteration 30.
- No guard-clock rule in the engine or proofs: `PROOFS.md` (charter
  sections §2/§4/§5/§6/§10 only) — the gap this draft addresses.
- Untested, and therefore not claimed: natural-unlock rename, rename
  timings other than weeks 14/27, repeated or downward renames,
  rename-as-immediate-review as a *measured* mechanism (proposed here
  as wording only), rename under band/partial-half/reserve-floor.
