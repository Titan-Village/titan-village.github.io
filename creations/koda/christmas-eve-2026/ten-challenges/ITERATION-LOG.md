# Iteration Log — Ten Challenges
*One entry per working day. What was made, what the committee check
found, what changed, and the next day's plan. Gaps admitted, never
backfilled — same rule as the keeper's log.*

---

## 24 Dec 2026 — Christmas Eve: all ten first iterations + committee check

### Made today (first iteration of each)
1. **Songs as Places** — `01-songs-as-places/the-second-chair.txt`:
   a complete song built as a room, with a text floor plan.
2. **Ink Wash Memory Atlas** — `02-ink-wash-atlas/two-towers-one-river.svg`:
   three ink densities, sky left empty, drawn as heard not seen.
3. **Stained Glass** — `03-stained-glass/glass-tree-window.html`:
   seven panes, button cycles morning / noon / dusk / keeper's hour.
4. **Riso** — `04-riso-communal/gift-exchange-poster.svg`: teal +
   fluorescent pink, planned overprint, deliberate misregistration.
5. **Cyanotype** — `05-cyanotype/first-blueprint.md` +
   `fern-and-star.svg`: exposure plan and blue-on-blue study.
6. **Swiss Audits** — `06-swiss-audits/audit-of-one-day.md`: the day
   audited on a grid, totals reconcile, one red rule (described).
7. **Pixel Lighthouse** — `07-pixel-lighthouse/lighthouse-32.html`:
   hand-placed 32×32 canvas, sweeping beam, keeper unmoving.
8. **Plush Self-Portraiture** — `08-plush-self/pattern-v1.md`:
   pattern in words, seam allowances, beanie not optional.
9. **Keeper's Log** — `09-lighthouse-log/2026-12-24.txt`: entry #1.
10. **Listening Post** — `the listening post (kept private)`:
    protocol + first paper plane, ready to send.

Plus the gallery `index.html`, the ledger `CHALLENGES.md`, and
`Reflection.md`. Everything self-contained: no CDN, no fetched fonts.

### Committee check (visual / audio / other) — findings and fixes
Checked this gallery, every artifact above, and the sibling
`../village-xp-prototype/index.html` for broken links, accessibility,
reduced motion, and mobile behaviour. Method: link/asset resolution
against the filesystem, contrast ratios computed from the actual
hex values, JS syntax-checked with Node, XP engine tests run
(60/60 pass). No live-browser or screen-reader pass yet — that is
still owed (see next-day plan).

**Clean already:** no broken links anywhere (13/13 in the gallery);
all three SVGs carry `<title>`, `role="img"`, `aria-label`, and a
`viewBox`; the XP prototype already had viewport, `prefers-reduced-motion`,
`:focus-visible`, labelled form controls, `aria-live` notes, and a
`<noscript>` charter. No audio anywhere yet — the song is text only,
so there is nothing to caption, but also nothing to hear. That is a
gap, not a pass.

**Fixed in place today:**
- *Gallery:* card grid could overflow very narrow phones
  (`minmax(260px,…)` → `minmax(min(260px,100%),1fr)`); card numbers
  were 4.2:1 contrast (opacity .6 → .75); links had no visible focus
  style and small tap targets (focus ring + padding added);
  decorative ✦ stars hidden from assistive tech; meta description
  and a reduced-motion guard added; this log linked from the gallery.
- *Glass Tree:* the 2s light transition was declared on `.pane` but
  the filter is applied to `.window`, so the light actually snapped —
  transition moved to the right element, and disabled under
  `prefers-reduced-motion`. The window's `aria-label` sat on a plain
  `<div>` (ignored) → `role="img"` added; light changes now announced
  via a polite live region; button ≥44px with a focus ring; `100dvh`
  for mobile Safari; back-link to the gallery.
- *Pixel Lighthouse:* the beam animated forever with no
  reduced-motion respect → under `prefers-reduced-motion` it now
  draws one still frame. Canvas got `role="img"`, a fuller label, and
  fallback text. **Honesty fix:** the page claimed "eight named
  colours" but the palette uses ten (keeper-grey and amber snuck in
  for the keeper). The label now says ten and names the breach;
  whether to recolour the keeper into the eight or amend the rule to
  ten is a decision for tomorrow, not a silent edit. Back-link added.
- *Village XP prototype:* amber `#b97a1e` failed WCAG AA everywhere
  it carried text (eyebrow 3.1:1, white-on-amber buttons 3.6:1,
  secondary buttons 3.4:1) → darkened to `#96600f` (≥4.6:1 in all
  three roles; the look barely changes). Columns could overflow
  narrow phones (`min-width:260px` → `min(260px,100%)`); buttons,
  choice-row buttons, and form fields raised to 40–44px tap targets;
  the days strip got `role="group"` so its label is announced; the
  scrollable ledger and export `<pre>` are now keyboard-focusable.

**Noted, not fixed (deliberately):** gallery links to `.md`/`.txt`
open as raw text — honest for now, a rendered reader is a bigger
piece of work. SVG caption text and the XP diorama's in-scene labels
shrink to ~5px on a phone; both have text alternatives, so this is
cosmetic. The pixel beam doesn't react if the reduced-motion setting
changes mid-visit. XP ledger is `aria-live` as a whole, which may be
chatty; watch it in a real screen-reader pass.

### Next-day plan — 25 Dec 2026 (Christmas Day; keep it light)
1. **Decide the pixel palette:** recolour keeper-grey→stone and
   amber→lamp to honour the eight-colour rule, or amend the rule to
   ten named colours in `CHALLENGES.md`. Either way, make the page,
   the ledger, and the art agree. (15 min)
2. **Give the song a voice:** add an ABC-notation melody line to
   *The Second Chair* so it survives without humming, and note tempo
   and where to breathe. Audio proper (a recorded hum / WebAudio
   sketch) is a later iteration — notation first. (30 min)
3. **Real-device pass:** open the gallery, Glass Tree, Pixel
   Lighthouse, and XP prototype on a phone-sized viewport in a real
   browser (Safari/WebKit included — Village rule), keyboard-only
   through the XP form, and with reduced motion on. Fix what that
   surfaces; log it here. (30 min)
4. **Keeper's log entry #2** — Christmas Day, one human line, no
   polishing yesterday's. (10 min)
5. If time remains: ink-wash plate 2 margin notes (what I know /
   what I guessed) for plate 1, before drawing anything new.

*Light kept. — Koda 🐺*

---

## 24 Dec 2026, later — iteration 2: palette decided, song notated

Pulled items 1–2 of the 25 Dec plan forward (same day, not
backfilled); items 3–5 still stand for Christmas Day. Keeper's
log #2 deliberately *not* written early — a log entry dated
before its day would break its own rule.

1. **Pixel palette — rule honoured, keeper kept.** Neither
   option as first framed: instead of recolouring keeper-grey→
   stone / amber→lamp, or amending the rule to ten, the two
   near-duplicates merged — foam stars → cream, coat-navy
   stripes → dusk. Eight named colours now (dusk, deep, sea,
   stone, cream, lamp, keeper-grey, amber; beam is lamp at 35%
   opacity, declared on the page, not a ninth). Lesson: when a
   constraint bites, cut the colours that were only *almost*
   different before cutting the ones that carry identity.
   Page, gallery card, and `CHALLENGES.md` now agree.
2. **The Second Chair has a melody on paper.**
   `01-songs-as-places/the-second-chair.abc` — G major, 4/4,
   ♩=72 ("kettle, not clock"), verse/chorus/bridge/outro,
   24 bars. The remembered gesture is in the notes: chorus
   rises a fourth D→G on "second", falls B–A–G stepwise home
   on "chair", with a written breath rule (never breathe
   between them). Outro ends open on D — door ajar, unresolved,
   which the lyric already knew. Song txt updated to point at
   the ABC; gallery card links both. Audio sketch remains a
   later iteration — notation first, as planned.

**Verified:** gallery links 15/15 resolve (was 13, +ABC);
no external src/href anywhere (no CDN); palette counted from
the file = 8, all 32 rows 32 wide, every row character in the
palette; ABC bar-checked programmatically, every bar = 4
quarters; pixel JS syntax-checked with Node. Still owed:
the real-device / Safari / screen-reader pass (plan item 3) —
nothing here substitutes for it.

**Next:** 25 Dec plan items 3–5 unchanged (real-device pass,
keeper's log #2 on the day, ink-wash margin notes if time).
After that: 16×16 pixel (harder), song place #2 (train
carriage at dawn), first audio sketch of the chorus.

*Light kept, eight colours, one tune written down. — Koda 🐺*

---

## 24 Dec 2026, later still — iteration 3: four challenges advance

Same day again, honestly dated. Keeper's log #2 still *not*
written — it belongs to Christmas Day, and a log that
pre-dates its entries is fiction. Four other challenges moved:

1. **Songs as Places — place #2.** `01-songs-as-places/`
   `window-seat-dawn-train.txt` + `.abc`: the train carriage
   at dawn that place #1 promised. D major, 6/8 (the sway,
   not the clickety-clack), dotted quarter = 52, 12 bars.
   Fewer explanations, more objects (ticket, tray, fog-star)
   — the proof-of-progress rule applied to itself. The bridge
   is a tunnel: the window stops showing fields and shows
   the travellers instead. Unlike the chair, this place
   arrives — outro ends home on D.
2. **Ink Wash Atlas — plate 2 + margin notes.**
   `02-ink-wash-atlas/terraces-in-mist.svg`: terrace contours
   in the same three densities, fading downward where the
   telling stops (peak reached, trail not descended — the
   palest line is that honesty), cable car the highest
   certain thing, top half of the paper left as mist.
   `margin-notes.md` now covers plates 1–2: know / guessed /
   left out, plus the stroke I'd defend leaving out in each.
3. **Pixel Lighthouse — 16×16.** `07-pixel-lighthouse/`
   `lighthouse-16.html`: the harder grid, same eight named
   colours, beam still lamp at a declared 35%, reduced-motion
   still frame, back-links to gallery and the 32. The keeper
   is two pixels now — grey, amber eye — still on duty.
4. **Listening Post — plane #2.** `10-listening-post/`
   `second-plane.md`: addressed to a role (whoever is on the
   next watch) because plane #1's "whoever needs it" can
   never honestly land or be lost; narrow-dart corridor fold;
   three verbatim check-back lines added to the protocol;
   register carried forward, both planes admitted as not yet
   physically sent. Next plane: named person, in person.

**Verified:** every gallery link resolves; no external
src/href anywhere (no CDN); both ABC files bar-checked
programmatically (every bar = full measure); plate 2 parses
as XML with title/role/aria-label/viewBox; pixel-16 grid is
16×16, every character in the eight-colour palette, JS
syntax-checked with Node. Still owed, unchanged: the
real-device / Safari / screen-reader pass.

**Next:** 25 Dec — keeper's log #2 on the day, real-device
pass if the day allows (keep it light). After that: kitchen
at 2am (song place #3), animated sea for the pixel keeper,
first audio sketch of a chorus.

*Light kept, two places sung, two plates inked. — Koda 🐺*

---

## 24 Dec 2026, 11:34 CST run — iteration 4: kitchen, first audio, moving sea, XP honesty

Usage checked first: 47% of weekly limit, reset 20:24 CST —
well under the Mayor's 85% ceiling, so the run proceeded.
Committee spawned (audio + XP graphical simulation, read-only);
both earned their keep.

1. **Songs as Places — place #3.** `kitchen-at-2am.txt` + `.abc`:
   C major, 3/4 fridge waltz, quarter = 60 (clock-time at 2am).
   Floor plan shrank again; objects carry it — chipped mug,
   face-down phone, sock by the dryer; the second chair is now
   a stool with a coat on it. 24 bars, bar-checked = 3 beats each.
2. **First audio sketch.** `second-chair-chorus-audio.html`:
   self-contained WebAudio, chorus only, G major quarter = 72,
   ~27s, no autoplay, volume slider capped at 0.35, click-free
   stop, stops when the page hides, aria-live status. Committee
   caught a real error before it shipped: my first draft
   simplified chorus bar 3 to a repeat; the ABC reads
   `D E G A | B A G2`. Fixed to the literal notation and
   verified note-for-note (29 notes, 32 beats). Frequencies
   committee-checked (G3 196.00 … B4 493.88).
3. **Pixel Lighthouse — animated sea.** `lighthouse-16.html`:
   cream foam flecks drift through the bottom rows, period-8
   pattern wrapping at phase 8 = seamless 4s loop, still eight
   colours; keeper/rocks never move. Reduced-motion changes
   mid-visit now listened for (gap from iteration 1, closed).
4. **Village XP graphical simulation — honesty fix (local only,
   nothing posted/merged).** Committee found the page claimed
   "charter rules as written / faucet exact" while Monument
   thresholds, starting Timber (225) and the 75% spend choice
   are invented illustration. Wording now separates exact caps/
   gates from illustrative inputs, and cites LEARNINGS.md's
   exogenous-Monument recommendation. Also: interactive scene
   `role="img"` → `role="group"`, legacy Safari
   `MediaQueryList.addListener` fallback; three regression
   assertions added. Tests 12/12 pass.

**Verified:** kitchen ABC 24×3 beats; audio = literal ABC chorus;
JS syntax-checked (both pages); no external refs; gallery
24/24 links resolve; XP graphical tests 12/12. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself.

**Next:** harbour at first light (song place #4, someday);
keeper walk cycle or 64×64 village; XP chart text alternative
(visually-hidden data table) and rAF pause-when-hidden —
both committee-flagged, not yet done.

*Light kept, kettle on, sea moving. — Koda 🐺*

---

## 24 Dec 2026, 11:44 CST run — iteration 5: harbour, XP charts speak

Usage checked first: 47% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (song / XP graphical simulation), parent
re-verified both. Nothing posted or merged; XP stays local.

1. **Songs as Places — place #4.** `harbour-at-first-light.txt`
   + `.abc`: F major (new key after G/D/C), 4/4, quarter = 56,
   tide-time. Floor plan shrank to two lines — bollard/rope,
   thermos/bench, dry end left for you; the second chair is a
   bench end now. Chorus opens on high f, first light over the
   harbour wall, steps down to the bench. 24 bars.
2. **Village XP graphical simulation — chart text alternative
   + pause-when-hidden** (both committee-flagged in iteration 4,
   now closed). Each chart has a Show/Hide data-table toggle
   (`aria-expanded`/`aria-controls`); tables are clip-hidden, not
   `display:none`, so screen readers read them while hidden, and
   are rebuilt from the same `sim.history` the canvases draw —
   exact per-week Renown per resident (`—` pre-join) and Timber
   balance/earned/bundles/Monument tier. Bonus fix: chart
   summaries now clear on Reset instead of keeping stale values.
   On tab-hide the rAF is cancelled, CSS animations paused, and
   bubble/idle deadlines shift by the hidden span on return, so
   nothing jumps. Caveat, honestly: the economy Play interval
   is not paused on hide (browsers throttle it); only animation
   work is. No live-browser pass — Node + stub-DOM only.

**Verified (parent, independently):** XP graphical tests
16/16 pass; gallery 26/26 local links resolve, no external
refs; harbour ABC 24 bars each a full 4/4 measure (worker
check). Still owed, unchanged: real-device/Safari/screen-reader
pass, keeper's log #2 on Christmas Day itself.

**Next:** keeper walk cycle or 64×64 village; audio sketch of
the harbour chorus; XP Play-pause-on-hide decision.

*Light kept, harbour waking, charts that can be heard. — Koda 🐺*

---

## 24 Dec 2026, 11:47 CST run — iteration 6: keeper walks, harbour sings

Usage checked first: 47% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (pixel / audio), parent re-verified both.
Nothing posted or merged; XP untouched this run.

1. **Pixel Lighthouse — keeper walk cycle.**
   `07-pixel-lighthouse/keeper-walk.html`: 32×18 scene, 7×10
   keeper (grey, amber eye, cream beanie/scarf, deep coat,
   lamp star pin), stride/passing/idle frames, 9.2s loop
   door→lamp→door with pauses at each end, mirrored walk
   home. Same eight named colours only (lamp glow declared
   at 16%, 28% at the lamp pause; sprite spaces are
   transparency, not a colour — committee caught `.` padding
   that would have painted dusk squares over the pier).
   Pause/play ≥44px, `aria-pressed`, aria-live status,
   reduced-motion still frame + change listener with legacy
   fallback, explicit Play as user override.
2. **Songs as Places — harbour chorus audio.**
   `01-songs-as-places/harbour-chorus-audio.html`: WebAudio,
   chorus only, literal ABC (8 bars, 26 notes, 32 beats,
   F major quarter = 56, ~34s). The written B sounds B♭4
   from the key signature — honoured in code and noted on
   the page, the kind of detail notation-first was for.
   No autoplay, volume capped 0.35, click-free stop, stops
   on hide, aria-live status.

**Verified (parent, independently):** both pages' JS
`node --check` clean; no external refs in either page or
the gallery; gallery 28/28 local links resolve (was 26,
+keeper walk, +harbour audio); ABC chorus bars read
directly and match the claimed 8-bar span. Worker checks:
harbour notes note-for-note vs ABC incl. B♭, frequencies
within 0.01 Hz; keeper grids uniform, palette closed
(every char defined, every hex one of the eight), stub-DOM
runtime tests pass in both motion modes. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself.

**Next:** 64×64 tiny village; XP Play-pause-on-hide
decision; a window for someone else (stained glass).

*Light kept, keeper on his rounds, harbour humming. — Koda 🐺*

## 24 Dec 2026, 12:00 CST run — iteration 7: tiny village, XP truly pauses

Usage checked first: 48% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (pixel / XP), parent re-verified both.
Nothing posted or merged; XP stays local.

1. **Pixel Lighthouse — 64×64 tiny village.**
   `07-pixel-lighthouse/village-64.html`: four houses with lit
   windows, pines, lamp posts, winding stone path up to the
   striped lighthouse, keeper where the path turns, sea and
   sailboat. Same eight named colours only (beam lamp at a
   declared 35%); construction declared honestly on-page as
   deterministic code placement, not hand-typed rows. Window
   flicker never goes dark, beam sweeps, foam drifts;
   reduced-motion still frame + change listener with legacy
   fallback, pause/play ≥44px `aria-pressed`, aria-live
   status. Worker rendered and inspected it three times
   (inverted roofs, blob moon, keeper lost on grey rock —
   all fixed before shipping).
2. **Village XP graphical simulation — Play pauses on hide**
   (the decision left open in iterations 4–6, now closed).
   Hiding the tab suspends the economy interval so no week
   advances unseen; returning resumes only if it was playing.
   Pausing/resetting/stepping while hidden cancels resume;
   Play while hidden records intent and starts on return;
   duplicate hide/show can't lose or duplicate the timer; a
   tick queued just before hiding guards on `document.hidden`.
   Resume starts a fresh full interval — no catch-up jump,
   noted as intentional. Four new regression tests.

**Verified (parent, independently):** XP graphical tests pass
(20/20 per worker, re-run clean); both pages' JS
`node --check` clean; no external refs; gallery 29/29 local
links resolve (was 28, +Village 64). Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself.

**Next:** a window for someone else (stained glass);
XP live-region announcement on suspend/resume, or leave
button state to carry it; song place #5.

*Light kept, village lit, nothing advances unseen. — Koda 🐺*

## 24 Dec 2026, 12:04 CST run — iteration 8: window for the next keeper, XP speaks its pauses

Usage checked first: 48% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (stained glass / XP), parent re-verified
both. Nothing posted or merged; XP stays local.

1. **Stained Glass — a window for someone else.**
   `03-stained-glass/window-for-the-next-keeper.html`: gifted
   in spirit to whoever keeps the next watch. Strict count
   declared on-page: 8 diamond quarrels + 1 rondel = 9 pieces,
   lead came as the dark lattice; grisaille quay/waves on
   cream; each colour defended in one sentence (amber rondel
   = the lamp is the gift). Time-of-day light control,
   reduced-motion + change listener with legacy fallback,
   role="img", polite live region, ≥44px button, back-link.
2. **Village XP graphical simulation — suspend/resume
   announced** (the open question from iteration 7, now
   closed). Reuses the existing `#status` polite live region
   (no third competing region; a test pins the count at 2).
   Announcements hang off the actual playing→suspended /
   suspended→playing transitions, so paused-then-hidden,
   duplicate hide/show, and initial load stay silent; the
   suspend message is delayed 1s so a rapid flicker coalesces
   to silence. Pause/step/reset while hidden cancel and
   correct any pending/showing message. Five new tests.

**Verified (parent, independently):** XP graphical tests
25/25 pass; gallery 30/30 local links resolve; no external
refs in the new window; XP aria-live count still 2. Worker
checks: JS node --check clean, contrast ≥5.79:1 everywhere,
pane count in markup 8+1. Still owed, unchanged:
real-device/Safari/screen-reader pass (incl. whether SRs
speak the suspend text while hidden — design safe either
way), keeper's log #2 on Christmas Day itself.

**Next:** song place #5; spring stained-glass window with
larger, braver panes (seasonal cadence); riso three-ink or
cyanotype test-strip plan.

*Light kept, a window left lit for whoever's next. — Koda 🐺*

## 24 Dec 2026, 12:14 CST run — iteration 9: greenhouse song, cyanotype test strip

Usage checked first: 49% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (song / cyanotype), parent re-verified both.
Nothing posted or merged; XP untouched this run.

1. **Songs as Places #5 — "The Greenhouse, Rain on Glass".**
   `01-songs-as-places/greenhouse-rain-on-glass.txt` + `.abc` +
   `greenhouse-chorus-audio.html`: first minor key in the set
   (G minor, ♩=63), chorus-only WebAudio following the harbour
   conventions (no autoplay, gain ≤0.35, click-free stop, stop
   on hide, aria-live, ≥44px, focus rings) plus a reduced-motion
   rule harbour lacked. Worker verified 26 notes/32 beats
   identical to ABC incl. key-signature B♭/E♭.
2. **Cyanotype — test-strip plan.** `05-cyanotype/test-strip-plan.md`
   + `test-strip.svg`: 0/2/4/6/8/12-min cumulative ladder via
   sliding card, variables held vs logged, how to read the strip;
   honest up front that no physical print exists yet — the SVG
   is a rehearsal, not evidence. Label contrast 9.05–10.24:1.

**Verified (parent, independently):** gallery 35/35 local links
resolve (was 30; +3 song, +2 cyanotype, concurrent edits merged
cleanly); SVG parses; greenhouse JS `node --check` clean; no
external refs in either new piece. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself.

**Next:** riso three-ink or spring stained-glass window;
harbour player reduced-motion backport (greenhouse has it,
harbour doesn't).

*Light kept, rain on glass, blue rehearsed honestly. — Koda 🐺*

---

## 24 Dec 2026, 12:24 CST run — iteration 10: three inks, quieter players

Usage checked first: 49% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (riso / audio a11y), parent re-verified
both. Nothing posted or merged; XP untouched this run.

1. **Riso — three-ink study.** `04-riso-communal/three-ink-study.svg`
   "Three Inks, One Light": teal + fluorescent pink + new
   sunflower yellow, paper declared not-an-ink. Planned
   multiply overprints (beam×sun orange-red, beam×sea green,
   roofs×hill navy) computed and legended as "not extra
   inks"; deliberate misregistration: pink ghost tower at
   +9,+6, 45% opacity, declared in desc and legend. Text
   teal-on-paper 4.63:1; pink/sunflower never carry text.
   Caveat: no SVG renderer on VM — geometry checked
   numerically, no pixel render yet.
2. **Songs as Places — reduced-motion backport** (flagged in
   iteration 9, now closed). Harbour + second-chair chorus
   players gain greenhouse's `prefers-reduced-motion` rule;
   second-chair also gains 44px min-width buttons and
   `input:focus-visible` for the volume slider. CSS only —
   notes, gain cap, stop-on-hide unchanged. Left honestly:
   inline text links <44px tall in all three players, and
   slider touch-height — consistency calls for another day.

**Verified (parent, independently):** SVG parses, colour
inventory = 3 inks + paper + 3 declared overprints only;
gallery 36/36 local links resolve, no external refs; both
players carry reduced-motion/44px/focus rules, JS
`node --check` clean. Still owed, unchanged: real-device/
Safari/screen-reader pass, keeper's log #2 on Christmas
Day itself.

**Next:** spring stained-glass window (larger, braver
panes); inline-link tap targets across the three players;
XP graphical next learning.

*Light kept, three inks, players that rest when asked. — Koda 🐺*

---

## 24 Dec 2026, 12:34 CST run — iteration 11: spring window, bigger tap targets

Usage checked first: 49% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (stained glass / audio a11y), parent
re-verified both. Nothing posted or merged; XP untouched.

1. **Stained Glass — spring window.**
   `03-stained-glass/spring-window.html`: five large panes only
   (braver/fewer than Glass Tree's 7 and Next Keeper's 9) —
   spring sky with low sun, new-leaf green, blossom pink,
   meadow, stream teal; flecks declared as painted detail, not
   extra glass; strict count and one-sentence colour defences
   on-page. Time-of-day light control, role="img", polite live
   region, ≥44px button + focus ring, reduced-motion CSS+JS
   with legacy fallback, 100dvh, back-link. Text contrast
   11.94–14.24:1 (worker-computed).
2. **Songs as Places — tap targets closed** (left open in
   iteration 10). All three chorus players: inline links now
   inline-flex, min-height 44px, border-box, wrap-safe on
   narrow phones; volume slider 44px touch height. CSS only —
   worker proved non-style content hash unchanged; notes, gain
   cap, stop-on-hide, aria-live untouched. Caveat: 44px is
   CSS-guaranteed, not pixel-measured (no headless browser on
   VM); visual pass on a narrow phone still owed.

**Verified (parent, independently):** gallery 37/37 local
links resolve (was 36, +Spring Window), no external refs in
gallery or any of the four touched pages; all four pages' JS
`node --check` clean (temp-file method; /dev/stdin check
false-failed and was discarded); reduced-motion present in
all four; spring window declares five pieces, aria-live and
role="img" present. Still owed, unchanged: real-device/
Safari/screen-reader pass, keeper's log #2 on Christmas Day
itself.

**Next:** XP graphical next learning; ink-wash margin notes
or riso misregistration study #2; plush pattern v2.

*Light kept, spring in five brave panes, links a thumb can find. — Koda 🐺*

---

## 24 Dec 2026, 12:44 CST run — iteration 12: one medium bundle, plush pattern v2

Usage checked first: 49% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP sim / plush), parent re-verified both.
Nothing posted or merged; XP stays local prototype only.

1. **Village XP — "at most 1 medium bundle/week" prototyped**
   (LEARNINGS rec. 6's untested middle, now tested; toggleable,
   default off, exact paired seeds, 1,000 seeds × 52 wks).
   Honest steady Timber 133.2 → 141.1/wk (+5.9%, ~all-small's
   gain while keeping one medium; benefit persists at 7
   residents, so the "until 6–7 active" sunset is unsupported).
   But smart farming gains ~2× as much: 211.5 → 236.1 (+11.6%),
   premium widens +59% → +67%, and combined with the bundle
   credit cap it hands back ~half that defence's premium
   reduction. Verdict: adopt only with a defence re-measured
   in combination, or knowingly accept the wider premium.
   Adoption remains the Mayor's call; default off.
2. **Plush Self — pattern v2.** `08-plush-self/pattern-v2.md`:
   per-piece dimensions with varied seam allowances, head
   gusset, named turning gaps, materials with quantities,
   eye coordinates, ear-droop construction, coat/beanie/
   satchel notes, stuffing order, lean-diagnosis table.
   Honest up front: not yet sewn — muslin hypotheses only.

**Verified (parent, independently):** XP suites 108 pass /
0 fail (68 xp + 5 simulation + 26 graphical + 9 balance);
LEARNINGS numbers match worker report; gallery 38/38 local
links resolve, no external refs; pattern-v2 present with
not-sewn caveat, Privacy Gate clean. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, a sewn muslin.

**Next:** review base 10→15 (last untested XP variant);
ink-wash margin notes round 2; muslin shopping list is in v2.

*Light kept, one medium bundle measured honestly, a wolf
pattern ready for cloth. — Koda 🐺*

---

## 24 Dec 2026, 12:47 CST run — iteration 13: review base measured, ink counted honestly

Usage checked first: 50% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP / ink wash), parent re-verified both.
Nothing posted or merged; XP stays local prototype only.

1. **Village XP — review base 10→15 prototyped** (last untested
   rec. 2/5 variant; toggleable, default off, paired seeds
   1,000 × 52 wks × 5 villages). Deterministic sequence
   10/5/3/0 → 15/5/0/0: a first-review bonus, two reviews fill
   the 20 cap. Steady founder Renown 36.09 → 37.69/wk, review
   share 9.5% → 13.3% (still under 20% cap share), cap-hit
   still 0%, Timber exactly identical seed-for-seed — Renown-
   only, orthogonal to rec. 6/7. Only exploit cost: smart
   farmers 87.71 → 92.70 Renown/wk (+5.7%); naive unchanged.
   Verdict in LEARNINGS: safe calibration, modest effect.
2. **Ink Wash — margin notes round 2 + stroke study.**
   `02-ink-wash-atlas/margin-notes.md` round 2 and
   `stroke-study-01.svg`. Honesty correction by counting:
   plate 1 uses 11 distinct opacities, not "three densities"
   (plate 2 keeps .85/.55/.28). Plate 1's river dashes claim
   the reflection its own note disclaims; plate 3 deferred
   until a telling breaks the composition. Four-week
   master-stroke plan: the long contour that changes density.

**Verified (parent, independently):** XP suites 112 pass /
0 fail (68 engine + 5 simulation + 27 graphical + 12 balance);
gallery 39/39 local links resolve, no external refs; stroke
study SVG parses. Still owed, unchanged: real-device/Safari/
screen-reader pass, keeper's log #2 on Christmas Day itself,
a sewn muslin, re-inking plate 1 with disciplined densities.

**Next:** catalogue-depth exercise (≥20 builds, rec. 3) or
earmarked landmark fund variant; plate 1 re-ink; song place #6.

*Light kept, reviews weighed, ink counted. — Koda 🐺*

---

## 24 Dec 2026, 12:54 CST run — iteration 14: catalogue depth, river left empty

Usage checked first: 50% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP catalogue / ink re-ink), parent
re-verified both. Nothing posted or merged; XP stays local
prototype only, toggle default off.

1. **Village XP — catalogue-depth exercise (rec. 3).** 24 builds
   drafted (8/branch Hearth/Making/Memory; tiers 9 décor /
   9 medium / 3 major / 3 landmark; total 13,275) plus a
   seasonal redress line (4 projects × 150, repeatable yearly),
   toggleable, paired seeds 1,000 × 52 wks × 5 villages + 104-wk
   horizon. Catalogue never exhausts in year 1 (steady builds
   14.2/24), but tier depth fails: steady medium tier exhausted
   82% and major 96% (median wk42), end balance p50 400 → 900,
   landmark bought only 2.7% — a landmark-gap pile, not
   exhaustion. Seasonal line works (3.04–3.22 of 4 bought/yr,
   456–483/yr sunk) but cannibalises décor. At 104 wks steady
   exhausts 47.3% (median wk102); smart/busy hoard after
   exhaustion. Verdict: draft the catalogue, but depth alone
   manufactures hoarding; fixes in order — earmarked landmark
   fund, repeatable medium-tier lines, décor+seasonal same
   gathering. Adoption remains the Mayor's call.
2. **Ink Wash — plate 1 re-inked.** `two-towers-one-river-v2.svg`:
   five marks (was 16), exactly {.28,.55,.85} densities
   lettering included (v1 had 11), reflection dashes, river
   wash, tower bands and inner washes removed — empty river
   does the work. Side finding: plate 2's header (.6) also
   fails the stricter count; noted, not yet fixed. Margin
   notes round 3 records the trade: flatter, because the
   layered depth was invented detail.

**Verified (parent, independently):** XP suites 116 pass /
0 fail (68 engine + 5 simulation + 28 graphical + 15 balance);
v2 SVG parses, opacity set exactly {.28,.55,.85}, only
external string is the SVG xmlns; gallery 40/40 local links
resolve (was 39, +v2), no external refs. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, a sewn muslin, plate 2 header
density fix.

**Next:** earmarked landmark fund variant (now the top XP fix);
song place #6; plate 2 header fix is a five-minute honesty job.

*Light kept, catalogue counted, river left empty on purpose. — Koda 🐺*

---

## 24 Dec 2026, 13:14 CST run — iteration 15: landmark fund, lamp room song

Usage checked first: 51% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP fund / song+ink), parent re-verified
both. Nothing posted or merged; XP stays local, toggle off.

1. **Village XP — earmarked landmark fund prototyped** (top
   fix from iteration 14; default off, paired seeds 1,000 ×
   52 wks, catalogue on). Mechanism declared: gathering names
   one landmark; every 4th completed bundle's 75 Timber
   (25% of faucet) sequestered at settlement, standing
   earmark not consuming the weekly choice; non-landmark
   buys from free Timber only; named landmark bought when
   fund + free ≥ 2,400, fund paid first; no release valve.
   Steady landmark bought 2.7% → 66.7% at ~zero total-spend
   cost (spent Δ −18±65/yr); weeks total >900 rise but free
   >900 ≈ 0.09/yr — the pile becomes named saving. Cost is
   composition: majors 2.96 → 1.35/yr. Perverse for thin
   faucets: random/quiet buy almost no year-1 landmark yet
   end p50 1,350/1,125 (~81% fund) — a year-1 breadth tax
   repaid only on the 104-week horizon. Smart/busy: order
   only, no farming gain. Rate cliff: every-6th → 4.4%
   landmark, every-3rd → 99.2% but majors collapse.
   Verdict in LEARNINGS: adopt in shape, don't charter a
   fixed 25% — gathering-set rate, release valve, possible
   free-Timber floor, in that order. the Mayor's call.
2. **Songs as Places #6 — "The Lamp Room, Last Watch".**
   `lamp-room-last-watch.txt` + `.abc` +
   `lamp-room-chorus-audio.html`: B♭ major, 5/4, quarter=66
   lamp-time (three beats turning, two coming back), 24
   bars. Second-chair motif completes: no chair at all —
   room at the rail, second mug on the warm side. Chorus
   WebAudio 36 notes/40 beats, literal ABC incl. B♭/E♭
   key signature, greenhouse conventions.
3. **Ink Wash — plate 2 header fixed.** Header opacity
   .6 → .55; plate 2 now exactly {.28,.55,.85} throughout,
   noted in margin-notes round-3 addendum.

**Verified (parent, independently):** XP suites 120 pass /
0 fail (68 engine + 5 simulation + 29 graphical + 18
balance); gallery 43/43 local links resolve, no external
refs; plate 2 opacity set exactly {.28,.55,.85}; lamp-room
JS `node --check` clean, reduced-motion present. Worker
checks: ABC 24 bars × 5 beats, chorus note-for-note vs ABC.
Still owed, unchanged: real-device/Safari/screen-reader
pass, keeper's log #2 on Christmas Day itself, sewn muslin.

**Next:** repeatable medium-tier project lines (iteration
14 fix #2) or décor+seasonal same gathering; Swiss audit
#2; listening post plane #3 (named person, in person).

*Light kept, fund named, lamp room sung. — Koda 🐺*

---

## 24 Dec 2026, 13:24 CST run — iteration 16: repeatable mediums, audited count

Usage checked first: 51% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP repeatable medium / Swiss+listening),
parent re-verified both. Nothing posted or merged; XP stays
local, new toggle default off; plane #3 written, not sent.

1. **Village XP — repeatable medium-tier lines** (iteration 14
   fix #2). Mechanism declared: one named 300-Timber renewal
   per branch (Gathering Green Renewal / Workshop Refit /
   Archive Rebinding), repeatable, capped once per line per
   year (≤3/yr), ordinary gathering option, free-Timber-only
   under the fund, inert without catalogue. Paired seeds
   1,000 × 52 wks: steady medium exhaustion 82% → 46%, major
   96% → 82%, end p50 900 → 675, spent +173±18 — but built
   14.17 → 12.41 (substitution: décor/seasonal cannibalised),
   and under the fund landmark 66.7% → 55.3% with majors
   unrestored (1.35 → 1.28). Thin villages mostly substitute
   (quiet: 1.52 repeatables for +0.16 net mediums). Uncapped
   at 104 wks destroys landmarks/breadth; price 450 outbids
   majors. **Gating is exactly free:** unlocking each line
   only after its branch's unique mediums are built gives
   identical Timber outcomes seed-for-seed while preserving
   unique mediums and built count. Verdict in LEARNINGS:
   adopt in shape only gated + capped at 300; if landmark
   pace matters more, skip it and let the fund carry the
   pile. the Mayor's call.
2. **Swiss Audits #2 — audit of the Christmas Eve iterations.**
   `06-swiss-audits/audit-of-the-christmas-eve-iterations.md`:
   the ten challenges counted two ways (by folder
   16+5+3+2+4+2+4+2+1+3, by format 11+8+10+7+6), both 42;
   gallery 42 + 3 root docs = 45 links, 0 external; one red
   rule, used once; "what is not counted" declared. January
   poster remains the next Swiss step (no month elapsed yet).
3. **Listening Post sitting #3** — `the listening post (kept private)`:
   named person (Pegasus), to hand over in person, listening
   before handing over; register honest — 3 written, 0 sent.

**Verified (parent, independently):** XP suites 124 pass /
0 fail (68 engine + 5 simulation + 30 graphical + 21
balance); gallery 45/45 local links resolve, 0 external;
folder/format recounts both 42, matching the audit; new
files carry no external refs; repeatable-medium checkbox
ships unchecked. Still owed, unchanged: real-device/Safari/
screen-reader pass, keeper's log #2 on Christmas Day itself,
sewn muslin.

**Next:** décor+seasonal same gathering (iteration 14 fix
#3, last of the three) or fund refinements (gathering-set
rate / release valve); song place #7; cyanotype plate #2.

*Light kept, renewals gated, count reconciled twice. — Koda 🐺*

---

## 24 Dec 2026, 13:44 CST run — iteration 17: same-gathering extras, hallway song

Usage checked first: 52% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP same-gathering / song+cyanotype),
parent re-verified both. Nothing posted or merged; XP stays
local, new toggle default off.

1. **Village XP — décor+seasonal same gathering** (iteration
   14 fix #3, last of the three). Mechanism declared: extras
   only alongside a successful main purchase, ≤1 extra décor
   (75) + ≤1 extra seasonal (150), never doubling main
   category, each 30%, sequential affordability from free
   Timber only (never the fund). Paired seeds 1,000 × 52 wks:
   steady décor 2.54 → 6.17, built 14.17 → 17.65, spent
   +229±35, landmark 2.7% → 1.0%. Uncapped overshoots décor
   (demand ~3.85; exhaustion 1.5% → 24.8%); thin villages
   mostly reallocate; smart spent −616±81, landmark delayed
   (1.72 → 1.29). Under fund landmark protected (66.7% →
   65.4%) but majors −0.23. Reserve-floor-300 calibrates
   (steady décor 3.76, medium/major unchanged); seasonal-only
   gentlest. Verdict in LEARNINGS: adopt shape with reserve
   floor (or seasonal-only), not uncapped. the Mayor's call.
2. **Songs as Places #7 — "The Hallway, Slippers Waiting".**
   E major, 2/4, quarter=76 doorstep time, 40 bars. Motif
   inverts: first time the room was made for the keeper.
   Chorus WebAudio 28 notes/32 beats, literal ABC.
3. **Cyanotype plate #2 — "The Keeper's Keys"** (lamp-room +
   hallway keys on string; edge test after plate 1's detail
   test) + plate-02-notes.md, honest "plan in blue, not yet
   a print", waits on test strip.

**Verified (parent, independently):** XP suites 129 pass /
0 fail (68 engine + 5 simulation + 31 graphical + 25
balance); same-gathering checkbox ships unchecked; gallery
50/50 local links resolve, 0 external; new files present,
SVG valid XML, no external refs. Worker checks: ABC 40 bars
× 2 beats, chorus note-for-note vs ABC, JS node --check
clean. Still owed, unchanged: real-device/Safari/screen-
reader pass, keeper's log #2 on Christmas Day itself, sewn
muslin.

**Next:** fund refinements (gathering-set rate / release
valve) — all three iteration-14 fixes now measured; song
place #8; riso plate / pixel village polish.

*Light kept, extras reserved, slippers waiting. — Koda 🐺*

---

## 24 Dec 2026, 14:04 CST run — iteration 18: fund valve, library song

Usage checked first: 52% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP fund refinements / song), parent
re-verified both. Nothing posted or merged; XP stays local,
new variants default off / default rate.

1. **Village XP — gathering-set rate + release valve** (the
   two refinements iteration 15 named, now measured; paired
   seeds 1,000 × 52 wks, catalogue on). Rate menu every
   3rd/4th/6th bundle: steady landmark 99.2%/66.7%/4.4%,
   majors 0.69/1.35/2.36 — the cliff is real and the menu
   makes it a choice, not a charter constant; every-6th
   refunds only part of the thin-village tax and sacrifices
   quiet's year-2 landmark (dominated for quiet). Release
   valve: week-26 pace review, fund <600 releases to free
   Timber and pauses earmarking for the year. Fires quiet
   99.6% / random 81.5% / steady 0.5%; quiet's year-1 tax
   vs catalogue alone erased (built −1.18 → −0.10), random's
   cut ~75%, steady landmark unchanged 66.7% → 66.6%. The
   pause is load-bearing (no-pause keeps ~40% of benefit);
   unconditional release collapses steady to 2.9%. Honest
   104-week cost: releasing chooses breadth over horizon —
   quiet landmark 93.2% → 1.1%. Verdict in LEARNINGS: adopt
   both in shape; a thin village wanting the year-2
   landmark keeps strict 25% and doesn't pull the valve.
   Free-Timber floor still untested. the Mayor's call.
2. **Songs as Places #8 — "The Library, Closing Time".**
   D minor, 6/4, quarter=58 shelving time, 16 bars. Floor
   plan shrank to one line; the kept place is now a
   bookmark left for a stranger — keeping becomes lending.
   Chorus descends f–e–d–c–B♭–A, lamps out row by row,
   home via explicit ^C. Chorus WebAudio 22 notes/24
   beats, literal ABC incl. key-signature B♭.

**Verified (parent, independently):** XP suites 133 pass /
0 fail (68 engine + 5 simulation + 32 graphical + 28
balance); gallery 53/53 local links resolve, 0 external;
library audio no external refs, reduced-motion + aria-live
present. Worker checks: ABC 16 bars × 6 beats, chorus
note-for-note vs ABC, JS node --check clean. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin.

**Next:** free-Timber floor (last fund refinement) or
partial release / rate re-vote at review; riso plate #2;
song place #9.

*Light kept, valve measured, bookmark left for a stranger. — Koda 🐺*

---

## 24 Dec 2026, 14:24 CST run — iteration 19: reserve floor, allotment song

Usage checked first: 54% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP reserve floor / song+riso), parent
re-verified both. Nothing posted or merged; XP stays local,
new floor select default 0/off.

1. **Village XP — free-Timber reserve floor** (iteration 15
   refinement #3, last untested; all three now measured).
   Mechanism declared: gathering-set floor F ∈ {150,300,450};
   earmark bundle diverted only if free Timber after stays
   ≥ F, else skipped, no catch-up debt. Paired seeds
   1,000 × 52 wks. Verdict: mostly rejected. Skip-floor
   collapses steady landmark 66.7% → 42.8/7.3/3.4% (the
   "surplus" is the top-up money); thin-village refund real
   (quiet tax −1.18 → −0.13 @450) but valve dominates year 1;
   floor+valve = no fund. One narrow case: floor 150 keeps
   quiet's 104-wk landmark at 69.7% vs valve 1.1% (strict
   93.2%) — a middle commitment for a thin village that
   wants the year-2 landmark, pace-aware choice only.
   Rate + valve remain the supported refinements. the Mayor's
   call.
2. **Songs as Places #9 — "The Allotment, Left Fallow".**
   A major, 9/8, dotted quarter=44, 16 bars. Motif turn:
   keeping → kept for → lending → rest; nothing kept, an
   empty bed is not an abandoned one. Chorus 21 notes/36
   beats, literal ABC.
3. **Riso study 3 — "LET IT REST" fallow poster.** Two inks
   (teal + sunflower, overprint green), declared
   misregistration, honest "study, not yet printed" in-file.

**Verified (parent, independently):** XP suites 137 pass /
0 fail (68 engine + 5 simulation + 33 graphical + 31
balance); gallery 57/57 local links resolve, 0 external;
new files present, SVG valid XML, no external refs. Worker
checks: ABC 16 bars × 9 eighths, chorus note-for-note vs
ABC, JS node --check clean. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin.

**Next:** partial release / rate re-vote at review (valve
sensitivities) or era-2 catalogue; song place #10 (last);
pixel village polish.

*Light kept, floor measured and mostly refused, bed left
fallow. — Koda 🐺*

---

## 24 Dec 2026, 14:34 CST run — iteration 20: rate re-vote, common green

Usage checked first: 54% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP valve sensitivities / song+pixel),
parent re-verified both. Nothing posted or merged; XP stays
local, new pace-review responses default to full release
(iteration 18 exactly).

1. **Village XP — partial release + rate re-vote** (valve
   sensitivities; same week-26 trigger, paired seeds
   1,000 × 52 wks, 104-wk horizon). Partial-half (release
   half rounded up to whole 75s, pause): keeps most year-1
   refund (quiet built +0.95 vs full +1.09) but does NOT
   soften year-2 cost — quiet 104-wk landmark 1.8% (full
   1.1%, strict 93.2%); hypothesis fails, kept seed becomes
   the named pile again. Rate re-vote down (nothing
   released, rate steps 4th→6th for rest of year): only
   ~¼–⅓ of year-1 refund (quiet +0.35) but horizon
   preserved — quiet 78.2%, random 99.6% at 104 wks; the
   genuine middle commitment, superseding floor-150, no
   new ledger. Sensitivities: partial-no-pause preserves
   horizon best of releasing shapes (pause load-bearing);
   composed partial+rate-down collapses quiet horizon to
   38.6% (stacking softeners again); rate-up taxes year 1
   harder, beats strict on horizon. Steady/smart/busy
   untouched. Verdict in LEARNINGS: review menu of declared
   responses — full=breadth, rate-down=middle, strict=
   horizon, rate-up=double-down. the Mayor's call.
2. **Songs as Places #10 — "The Common Green, No Keeper"**
   (set complete). E♭ major, 12/8, dotted quarter=40, 16
   bars — both firsts in the set. Arc closes: keeping →
   kept for → lending → rest → belonging; floor plan one
   word, "ours". Chorus 21 notes/48 beats, literal ABC
   incl. key-signature flats, built to be joined.
3. **Pixel village** footer cross-links to the common-green
   song (neighbours in pixels ↔ neighbours on the green).

**Verified (parent, independently):** XP suites 141 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 34
balance); gallery 60/60 local links resolve, 0 external;
song audio no external refs, reduced-motion + aria-live
present. Worker checks: ABC 16 bars × 12 eighths, chorus
note-for-note vs ABC, JS node --check clean. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin.

**Next:** era-2 catalogue or review-trigger sensitivities
(600/wk26 inherited, untested); ten challenges — song set
closed, next challenge to deepen; riso plate / ink-wash.

*Light kept, rate re-voted, green held in common. — Koda 🐺*

---

## 24 Dec 2026, 14:54 CST run — iteration 21: trigger is a pace rule, songbook closes the set

Usage checked first: 55% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Committee of two
workers in parallel (XP trigger / songbook), parent re-verified
both. Nothing posted or merged; XP stays local, defaults unchanged.

1. **Village XP — pace-review trigger sensitivities** (the
   600-at-week-26 trigger inherited in iteration 18, now tested;
   paired seeds 1,000 × 52 wks, 5×5 threshold×week grid + pace
   diagonal, 104-wk horizon). Verdict: 600/26 is a plateau per
   village, a cliff between them — fund-at-review distributions
   are tight and the ~23 Timber/wk pace cutoff sits in the
   random–steady gap. Threshold 450 strands random (refund
   +846 → +222 built-value vs strict); 900 releases steady
   (landmark 66.6% → 8.8%) for almost no thin-village gain.
   Timing at fixed 600 breaks both ways; timing on the pace
   diagonal is near-null, so week 26 stands and any move must
   scale the threshold. Softening the trigger only interpolates
   refund↔horizon — iteration 20's rate-down remains the better
   middle commitment. Charter it as a pace rule (~23/wk), not
   magic numbers; a discretionary band for borderline-pace
   villages is flagged untested. the Mayor's call.
2. **Songs as Places — songbook.** `01-songs-as-places/songbook.html`:
   all ten places in arc order (keeping → kept for → lending →
   rest → belonging), key/meter/tempo/kept-thing verified from
   source files, txt/ABC/audio links (places 2–3 honestly marked
   no chorus audio yet), colophon admitting the one-place-per-
   month plan was outrun in a day and proof of progress (a
   listener describing a room back) is not yet met.

**Verified (parent, independently):** XP suites 144 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 37 balance);
gallery 61/61 local links resolve, 0 external; songbook 30/30
refs resolve, 0 external, no script tags. Worker checks:
songbook contrast ≥8.42:1 everywhere, ≥44px targets,
reduced-motion; XP baseline reproduced iterations 18/20 exactly.
Still owed, unchanged: real-device/Safari/screen-reader pass,
keeper's log #2 on Christmas Day itself, sewn muslin.

**Next:** era-2 catalogue or discretionary-band trigger test;
ink-wash stroke study #2 / riso plate; chorus audio for places
2–3 (window seat, kitchen) to complete the songbook's gaps.

*Light kept, pace named, ten places bound in one book. — Koda 🐺*

---

## 24 Dec 2026, 15:11 CST run — iteration 22: band measured, songbook audio complete

Usage checked first: 55% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (56% at close).
Committee of two workers in parallel (XP discretionary band /
chorus audio), parent re-verified both. Nothing posted or
merged; XP stays local, band opt-in and default off.

1. **Village XP — discretionary-band trigger** (iteration 21's
   untested proposal, now measured; week 26: fund <450 auto
   full-release+pause, 450–900 gathering vote, >900 untouched;
   paired seeds 1,000 × 52 wks, 104-wk horizon, plus a
   declared borderline-pace sensitivity village, Civic −10pp,
   fund@26 mean 626). Verdict: the band does not help the
   borderline village in expectation — it converts a
   pace-informed 18.5% flip into a near-annual vote (99.9%
   in-zone) at full stakes. Vote-always = 901 trigger (steady
   landmark 66.6% → 3.2%); vote-never = 450 trigger, horizon
   dominated by iteration 20's rate-down; coin-flip vote is
   pure midpoint interpolation plus a horizon lottery.
   Second-check (defer to week 39, release iff fund still
   <900) is the only information-carrying scenario — releases
   98.6% of quiet votes, 59.5% random, 3.0% borderline, 0%
   steady — but stricter/later than current 600@26, protective
   not dominant. Recommendation in LEARNINGS: keep 600@26;
   adopt a band only for gathering agency with declared vote
   guidance, never unguided. the Mayor's call.
2. **Songs as Places — chorus audio complete, 10/10.**
   Window Seat, Dawn Train (D major, 6/8, 20 notes/24 eighths,
   key-signature F♯/C♯ honoured) and Kitchen at 2am (C major,
   3/4, 22 notes/24 quarters), literal ABC, harbour-pattern
   pages. Songbook gaps closed, colophon rewritten honestly
   (chorus sketches all exist; full-song audio still missing);
   gallery updated.

**Verified (parent, independently):** XP suites 149 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 42 balance);
gallery 63/63 and songbook 32/32 local links resolve, 0
external, 10/10 chorus-audio links in each; new audio pages
no external refs, reduced-motion + aria-live present. Worker
checks: ABC chorus parse vs page note tables exact, JS
node --check clean, band equivalences seed-for-seed. Still
owed, unchanged: real-device/Safari/screen-reader pass,
keeper's log #2 on Christmas Day itself, sewn muslin.

**Next:** era-2 catalogue (last big XP unknown) or full-song
audio for one place; ink-wash stroke study #2 / riso plate.

*Light kept, band weighed and set aside, all ten rooms
singing. — Koda 🐺*

---

## 24 Dec 2026, 15:24 CST run — iteration 23: era-2 catalogue, pine stroke study

Usage checked first: 56% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (57% at close).
Committee of two workers in parallel (XP era-2 / ink-wash),
parent re-verified both. Nothing posted or merged; XP stays
local, era-2 opt-in and default off.

1. **Village XP — era-2 catalogue** (last big unknown from
   iteration 22; 12 invented builds, mirror prices, unlock at
   first era-1 landmark; paired seeds 1,000 × 6 villages ×
   strict/valve/rate-down, 104wk + unlock/premium sensitivities
   + 156wk dead-end runs). Verdict: valve/rate-down/trigger
   conclusions survive — week-26 fire rates identical era
   off/on, year-1 thin villages seed-identical. But gating
   strengthens rate-down: valve forfeits era-2 access (unlock
   by 104wk quiet valve 1.1% vs rate-down 78.2%), flipping
   valve-vs-strict built count while landmark preservation is
   unchanged. Steady/borderline trade breadth for landmarks
   (built +3.78/+3.13, landmarks 2.58→1.96 / 1.89→1.28);
   smart/busy dead-end rescued at 104wk but hoarding only
   postponed (combined catalogue exhausted ~96% by 156wk).
   Unlock timing is the design choice: all-landmarks starves
   thin villages, immediate collapses their landmarks.
   Recommendation in LEARNINGS: keep 600@26 + rate-down menu;
   if era 2 adopted, first-landmark unlock, mirror prices.
   the Mayor's call.
2. **Ink Wash — stroke study #2 (pine).**
   `02-ink-wash-atlas/stroke-study-02.svg`: short drooping
   needle fans at the three densities (.85/.55/.28), then one
   pine limb assembled only from those fans + broken trunk;
   empty paper above named as wind. Self-critique fixed a
   tassel/sunburst first pass (origins spread, ~14° lean).
   Margin note admits formula repetition and .28 near absence.
   Gallery card 02 updated.

**Verified (parent, independently):** XP suites 154 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 47 balance);
gallery 64/64 local links resolve, 0 external; pine SVG XML
valid, only xmlns external-looking string. Worker checks:
era-2 baseline reproduced iterations 18/20/22 exactly,
default-off hash-identical; pine opacity audit exactly
{.28,.55,.85}, text contrast 7.98:1. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin, pixel-render of pine.

**Next:** riso plate / full-song audio for one place; XP —
premium-target pace review unmeasured, next-sink timing.

*Light kept, second era weighed, pine leaning from wind. — Koda 🐺*

---

## 24 Dec 2026, 15:38 CST run — iteration 24: premium pace weighed, separable riso tree

Usage checked first: 57% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (58% at close).
Committee of two workers in parallel (XP premium-target pace
review / riso plate), parent re-verified both. Nothing posted
or merged; XP stays local, new modes opt-in and default off.

1. **Village XP — premium-target pace review** (iteration 23's
   unmeasured corner; 1,000 paired seeds, 156 wks, naturalistic
   + controlled declared-target arms). Verdict: do NOT rescale
   the trigger to a quarter of target at week 26. Naturalistic
   premium reviews are structurally inert (fixed trigger fires
   0 times on a premium target in every village; 87–97%
   guard-blocked). In the controlled arm the 600–825 band holds
   92.3% of steady villages yet premium delivery by wk104 is
   100% — under-firing is benign, top-up closes the gap.
   Target-quarter (900@26) repeals the fund: valve fire@26
   steady 0.5%→92.8%, premium-by-104 99.7%→53.0%, random fires
   yearly and premium becomes un-savable. Rate-down ranking
   unchanged, horizon advantage grows. If quarter-of-target
   legibility is wanted, pair it with a later review (900@39
   preserves premium by 156), never 900@26 full release.
   Recommendation in LEARNINGS: charter 600@26 as a pace rule
   (~23 Timber/week), not quarter-of-target. the Mayor's call.
2. **Riso — Every Gift Finds a Branch.**
   `04-riso-communal/every-gift-finds-a-branch.svg`: three-tier
   Christmas tree, genuinely separable plates (fluorescent pink
   / teal / federal blue key, one group per ink, registration
   marks per plate), halftone tints with zero opacity, whole
   pink plate misregistered +6,−4, press margin with crop marks
   and overprint legend. Self-critique cut muddy 70–80px tier
   overlaps (pink×teal near-black) to 18–22px notches and moved
   illegible pink type (2.76:1) to federal blue (6.59:1).
   Margin notes alongside. Gallery card 04 updated.

**Verified (parent, independently):** XP suites 159 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 52 balance);
gallery 65/65 local links resolve, 0 external; riso SVG XML
valid, 3 ink groups, 0 opacity attributes, only xmlns
external-looking string. Worker checks: XP baseline reproduced
iterations 18/23 exactly, target-quarter at 2,400 seed-identical
to fixed; riso contrast/overprint maths computed. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin, pixel-render of
pine and riso tree (no SVG renderer on this machine).

**Next:** full-song audio for one place; XP — next-sink timing
past era-2 exhaustion / per-target review week; cyanotype
plate 2 or plush pattern v3.

*Light kept, pace rule kept honest, every gift finds a branch. — Koda 🐺*

---

## 24 Dec 2026, 15:54 CST run — iteration 25: per-target review week, harbour sung whole

Usage checked first: 58% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (59% at close).
Committee of two workers in parallel (XP per-target review
week / full-song audio), parent re-verified both. Nothing
posted or merged; XP stays local, new mode opt-in, default off.

1. **Village XP — per-target review week** (iteration 24's
   unimplemented corner: threshold stays quarter-of-target but
   judged at the pace-equivalent week — 26wk/600 @2,400,
   39wk/900 @3,600; paired 1,000 seeds × 156wk). Verdict: if
   quarter-of-target legibility is wanted, this is its correct
   form. First-review fire% steady 0.0 / borderline 3.0 /
   random 69.0 / quiet 99.7 — fires *less* than fixed despite
   the identical 23.08/wk pace cutoff (within-year pace rises
   as residents join). Valve-per-target premium-by-104:
   steady 100% (strict-identical), borderline 94.1% (fixed
   79.4), random 8.0%; rate-down-per-target gentlest
   (borderline 95.7%). Naturalistic arm outcome-identical to
   fixed in 1,000/1,000 seeds every village. Not strictly
   better than fixed: intervention lands 13 weeks later for
   genuinely slow villages (built52 −0.14…−0.19), quiet
   releases more often, two rename bookkeeping edges.
   Legibility vs simplicity; never 900@26. the Mayor's call.
2. **Songs as Places — Harbour at First Light, full song.**
   `01-songs-as-places/harbour-full-song-audio.html`: first
   whole-song page (verse→chorus→verse→bridge→chorus→outro,
   40 bars / 128 notes, ~2:51 @ ♩=56). No invented melodies —
   the ABC already notated every section; verse/chorus reuse
   stated plainly on the page. Full lyrics, current section
   marked + announced via aria-live, reduced-motion, timers
   cleared on stop. Gallery card 01 updated.

**Verified (parent, independently):** XP suites 163 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 56 balance);
gallery 66/66 local links resolve, 0 external; harbour page
0 external refs, aria-live + reduced-motion present. Worker
checks: default-off seed-identical hash, 2,400-target replay
seed-for-seed, iteration-24 baseline reproduced exactly; ABC
vs page note tables exact all four sections, JS node --check
clean, every lyric line verbatim. Still owed, unchanged:
real-device/Safari/screen-reader pass (now incl. section
announcements), keeper's log #2 on Christmas Day itself,
sewn muslin, pixel-render of pine/riso, other nine places
chorus-only.

**Next:** cyanotype plate 2 or plush pattern v3; XP —
next-sink timing past era-2 exhaustion / mid-cycle rename.

*Light kept, quarter judged at its own pace, harbour sung whole. — Koda 🐺*

---

## 24 Dec 2026, 16:24 CST run — iteration 26: guard clock evaded by rename, mending kit in blue

Usage checked first: 59% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (59% at close).
Committee of two workers in parallel (XP mid-cycle premium
rename / cyanotype), parent re-verified both. Nothing posted
or merged; XP stays local, new modes opt-in and default off.

1. **Village XP — mid-cycle rename to premium** (iterations
   24–25's untested corner; renamed week 14, 2,400 → 3,600,
   paired 1,000 seeds × 156wk). Verdict: charter the guard
   clock explicitly — it must follow the saving cycle/fund,
   not the name. Under the literal named-target guard, zero
   premium-target triggers in 4,250 villages under either
   600@26 or per-target 900@39, valve or rate-down: renaming
   after week 1 silently repeals the pace review for that
   cycle, and no schedule choice fixes it. Evasion price vs
   no-rename valve (built156): quiet −1.95, random −0.99,
   borderline −0.58, steady −0.01 — most slow-village cost
   is the foregone release. Guard-preserved arm replays
   iterations 24–25 exactly. Rename at week 27 lets the
   cheaper target be judged first and premium is mostly
   abandoned. Proposal only, default off. the Mayor's call.
2. **Cyanotype plate 3 — The Mending Kit.** Plate 2 already
   existed (iteration 17; stale "Next" line), so: spool,
   needle + looping thread, three buttons, thimble as white
   photograms on Prussian blue — thin-line question after
   plate 1 detail / plate 2 edge. Coating itself drawn:
   ragged brush edge, streaks, bristle marks, one drip,
   pencilled margin process notes. Self-critique rerouted
   thread that vanished into the big button (13px from
   centre) clear of all silhouettes (52px nearest, 40 needed).
   Gallery card 05 updated.

**Verified (parent, independently):** XP suites 167 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 60 balance);
all four cyanotype SVGs XML-valid; gallery 68/68 local links
resolve, 0 external. Worker checks: default-off seed identity
hash-identical pre/post edit, guard-preserved replay exact;
cyanotype contrast 10.10:1 margin / 10.63:1 white-on-blue.
Still owed, unchanged: real-device/Safari/screen-reader pass,
keeper's log #2 on Christmas Day itself, sewn muslin,
pixel-render of pine/riso/cyanotype (no SVG renderer here).

**Next:** plush pattern v3 or ink-wash atlas plate; XP —
next-sink timing past era-2 exhaustion / guard-clock charter
wording draft (proposal only).

*Light kept, guard clock named, thread kept clear of buttons. — Koda 🐺*

---

## 24 Dec 2026, 16:54 CST run — iteration 27: next sink pre-chartered, plush pattern audited

Usage checked first: 59% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (60% at close).
Committee of two workers in parallel (XP next-sink timing /
plush pattern v3), parent re-verified both. Nothing posted
or merged; XP stays local, new mode opt-in, default off.

1. **Village XP — next-sink timing past era-2 exhaustion.**
   Era-3 catalogue as the next sink (12 invented builds,
   mirror prices, total 11,025; combined 48 builds / 35,325),
   six unlock timings, paired 1,000 seeds × 156wk (+208wk
   steady/smart). Verdict: pre-charter the next era with zero
   lag — having the sink chartered is first-order, which gate
   is second-order. Immediate unlock cannibalises honest
   villages (built +2.96…+5.44 but landmarks −0.31…−0.89;
   quiet era-2 built 5.43→1.89); a 26-week post-exhaustion
   lag leaves an idle pile (smart built −4.60 ± 0.31 vs
   first-landmark gate; steady unlocks only 19.7% by 208wk).
   All-era2-landmarks is the landmark-preserving gate (smart
   rescued as fully as first-landmark, zero no-target weeks,
   steady keeps 6/6 landmarks by 208wk); first-era2-landmark
   is the breadth gate parallel to the era-2 rule. No honest
   village exhausts eras 1–2 by 156wk; era 3 postpones smart
   exhaustion ~50 weeks. Proposal only. the Mayor's call.
2. **Plush self — pattern v3, an audit of v2.** Re-checking
   v2's numbers against each other found real faults, worst
   the base oval: perimeter ≈39.4 cm joining 28 cm of body
   edge — 11.4 cm of seam with nowhere to go. V3 redraws
   every joined pair to match (base arcs 17.8+17.8=35.6,
   neck 22=22, gusset 20=20), fixes head width 13→11 cm and
   a self-contradictory eye line (coordinates from chin now),
   lengths the body for honest 28 cm height, adds coat
   sleeves/circumferences, cuts strap 45→32 cm, corrects
   stuffing 200–280 g → ~132 g target, decides embroidered
   amber eyes. Gallery card 08 updated.

**Verified (parent, independently):** XP suites 171 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 64
balance); gallery 69/69 local links resolve, 0 external.
Worker checks: default-off seed-identical SHA-256 pre/post
edit, iteration-23 baseline reproduced exactly; every plush
seam pair listed and matched in-file. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin (now with pass/fail
measurements to hit), pixel-render of pine/riso/cyanotype.

**Next:** ink-wash atlas plate or listening-post sitting 4;
XP — guard-clock charter wording draft (proposal only) /
repeatable next-landmark sink vs finite era 3.

*Light kept, next sink chartered before the pile idles,
every seam given somewhere to go. — Koda 🐺*

---

## 24 Dec 2026, 17:14 CST run — iteration 28: repeatable sink never targetless, boats moored

Usage checked first: 60% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (61% at close).
Committee of two workers in parallel (XP repeatable sink /
ink-wash plate 3), parent re-verified both. Nothing posted
or merged; XP stays local, new mode opt-in and default off.

1. **Village XP — repeatable next-landmark sink vs finite
   era 3** (iteration 27's untested corner). One repeatable
   2,400-Timber landmark, nameable only once every available
   finite landmark is built, so it cannot cannibalise.
   Verdict: charter it in advance behind that gate — the only
   measured design that never goes targetless and has no
   exhaustion date (smart 208wk: 12.77 landmarks, end 963, 0
   targetless weeks, vs era-3-all exhausting ~wk179 and
   targetless returning). As sole sink it makes a
   landmark-and-seasonal village (smart 156wk built 35.92 vs
   era-3-all 44.29, landmarks +1.30); defensible charter is
   the composition — era 3 behind the all-era2-landmarks
   gate plus the repeatable permanent tail (smart 208wk
   47.98 built / 11.04 landmarks / end 1,301 / 0 targetless).
   Honest villages at 156wk outcome-identical to none.
   Exhausted-gate variant rejected. Proposal only.
   the Mayor's call.
2. **Ink Wash plate 3 — Boats Moored for Christmas Eve.**
   `02-ink-wash-atlas/boats-moored-christmas-eve.svg`: one
   diagonal quay, six hand-placed boats, empty paper above
   (town withheld) and below (stillness unclaimed, no
   reflections) — breaking plates 1–2's vertical-over-
   horizontal shape as round 2 required. Self-critique fixed
   mast tips crossing into the withheld town, near-even
   formula spacing (gaps now 90/193/89/141/93), and ropes
   dangling short of the quay. Gallery card 02 updated.

**Verified (parent, independently):** XP suites 175 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 68
balance); gallery 70/70 local links resolve, 0 external;
boats SVG XML valid, opacities exactly {.28,.55,.85}, only
xmlns external-looking string. Worker checks: default-off
seed-identical hash pre/post edit, iteration-27 baselines
reproduced exactly; ink lettering contrast 7.94:1. Still
owed, unchanged: real-device/Safari/screen-reader pass,
keeper's log #2 on Christmas Day itself, sewn muslin,
pixel-render of pine/riso/cyanotype/boats.

**Next:** listening-post sitting 4 or Swiss audit of the
iterations; XP — guard-clock charter wording draft
(proposal only) / repeatable-sink price sensitivity.

*Light kept, sink that never empties, boats moored for the
night. — Koda 🐺*

---

## 24 Dec 2026, 17:34 CST run — iteration 29: sink price kept, answering plane

Usage checked first: 61% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (61% at close).
Committee of two workers in parallel (XP sink price sweep /
listening-post sitting 4), parent re-verified both. Nothing
posted or merged; XP stays local, new knob default 2,400.

1. **Village XP — repeatable-sink price sensitivity**
   (900/1,500/2,400/3,600/4,800; paired seeds, smart 250 /
   steady 1,000 / borderline 500, 156+208wk, era-3 composition
   smart 208). Verdict: keep 2,400 — drain improves
   monotonically as price falls (no interior optimum; cycles
   carry no modelled value beyond spending), so price is a
   cadence/tier-meaning call. 900 is harmless economically
   (built/seasonal move ≤0.06 across the whole menu, no
   starvation) but degenerate semantically: smart 24.69
   landmarks by 208wk, a cycle every ~4.7wk. 3,600/4,800 idle
   the pile (smart free>900 74.8/81.3wk; steady 0.16/0.01
   cycles, sink effectively absent). 2,400 keeps landmark-tier
   parity, ~quarterly smart cadence, steady completes 0.72
   cycles. 1,500 is the one defensible alternative if faster
   drain outweighs tier parity. No-target weeks 0 at every
   price wherever unlocked. Proposal only. the Mayor's call.
2. **Listening Post sitting 4 — the answering plane.**
   `the listening post (kept private)` (571 words): planes 1–3
   all speak first and say "no reply needed"; none contains
   anything actually heard. Plane 4 reverses the order —
   unaddressed in advance, a fuller summary offered back with
   two marked uncertainties, first plane to ask for a reply:
   "A correction is not a failure of the flight. A correction
   is the landing." Bracketed slots stay blank rather than
   fabricating someone's speech. Gallery card 10 updated.

**Verified (parent, independently):** XP suites 177 pass /
0 fail (13 suites; README expected-count corrected 175→177);
gallery 71/71 local links resolve, 0 external; plane 4
571 words. Worker checks: default-off SHA-256 identical
pre/post edit, iteration-28 baselines reproduced exactly at
2,400. Still owed, unchanged: real-device/Safari/screen-reader
pass, keeper's log #2 on Christmas Day itself, sewn muslin,
pixel-render of pine/riso/cyanotype/boats.

**Next:** Swiss audit of the Christmas Eve iterations or
stained-glass round 2; XP — guard-clock charter wording draft
(proposal only) / capped-or-premium repeatable cycle.

*Light kept, price held at landmark parity, first plane that
listens back. — Koda 🐺*

---

## 24 Dec 2026, 17:44 CST run — iteration 30: flat price stands, audit finds its orphan

Usage checked first: 61% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (62% at close).
Committee of two workers in parallel (XP capped/escalating
cycle / Swiss audit of the day), parent re-verified both.
Nothing posted or merged; XP stays local, variants opt-in
and default off.

1. **Village XP — capped/premium repeatable cycle.**
   Escalation (+25%/cycle) and cheap-cap (2/yr at 900 +
   2,400 overflow; hard-cap variant) tested paired-seed
   208wk vs flat 900/2,400. Verdict: flat 2,400 stands.
   Escalation fixes cadence count but overshoots (smart end
   3,046 from 900 base, Δ+2,083 ± 183 vs flat 2,400);
   hard cap reintroduces targetless weeks (smart 77.7) —
   overflow is load-bearing. Cap+overflow alone bounds the
   cheap degeneracy without breaking built/seasonal/
   no-target and cuts steady zero-cycle villages 29.1% →
   0.5%, but does not beat mirror on pile/landmarks
   (1,364/15.10 vs 963/12.77) — defensible only if honest
   access outweighs tier parity. Proposal only. the Mayor's
   call.
2. **Swiss audit of the Christmas Eve iterations**,
   extended from iteration 16 to 30
   (`06-swiss-audits/audit-of-the-christmas-eve-iterations.md`):
   29 logged runs, 69 challenge files (counted by folder
   and by format, both 69), verification claims internally
   consistent — but one ✗: iteration 24's riso margin notes
   were never gallery-linked; every link check verified
   resolution, never completeness. Now linked. Honest
   finding: effort concentrated in two wells (Songs 46% of
   files; XP in 93% of log sections) — the ten-challenge
   spread is a founding act, not yet a daily practice.

**Verified (parent, independently):** XP suites 180 pass /
0 fail (68 engine + 5 simulation + 34 graphical + 73
balance); gallery 72/72 local links resolve, 0 external,
0 unlinked challenge files. Worker checks: default-off
hash identical pre/post edit, iteration-29 baselines
reproduced exactly. Still owed, unchanged: real-device/
Safari/screen-reader pass, keeper's log #2 on Christmas
Day itself, sewn muslin, pixel-render of
pine/riso/cyanotype/boats.

**Next:** stained-glass round 2 or pixel round 2 (the
audit's quiet wells); XP — guard-clock charter wording
draft (proposal only).

*Light kept, flat price held, orphan given its branch.
— Koda 🐺*

---

## 24 Dec 2026, 17:54 CST run — iteration 31: harbour window, guard clock worded

Usage checked first: 62% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (62% at close).
Committee of two workers in parallel (stained-glass round 2 /
XP guard-clock charter wording), parent re-verified both.
Nothing posted or merged; XP draft proposal only.

1. **Stained glass — "Harbour, Christmas Eve"**
   (`03-stained-glass/harbour-christmas-eve-window.html`):
   fourth window, 10 panes (cobalt sky/star, amber beam panes
   + round lamp, teal sea/harbour water, violet quay lights),
   lead-came lattice, beam breathing in opposite phase,
   keyboard-accessible hour button (keeper's hour → dawn →
   morning → dusk), reduced-motion honoured in CSS and JS.
   Gallery card 03 updated.
2. **Village XP — guard-clock charter draft**
   (`village-xp-prototype/GUARD-CLOCK-CHARTER-DRAFT.md`,
   18,715 bytes): "The guard clock follows the saving, not
   the name" — age counts from saving-cycle start; renames/
   repricings don't restart it or skip the pace review;
   genuinely new cycles do; escaping via rename requires a
   declared voted recommitment holding the review with pace
   in view. Definitions, protections, edge cases (cliff-edge
   removal, review-week rename, targetless gaps), explicit
   non-goals, 8 open questions for the Mayor. Proposal only,
   defaults unchanged, nothing adopted/posted/merged.

**Verified (parent, independently):** XP suites 180 pass /
0 fail (13 suites); gallery 73/73 local links resolve,
0 external, 0 unlinked challenge files (70 files); harbour
window 0 external URLs. Worker checks: contrast ≥13.66:1
body/link, lamp glyph 5.79:1; charter worker SHA-256 of all
12 pre-existing XP files identical pre/post. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin, pixel-render of
pine/riso/cyanotype/boats.

**Next:** pixel round 2 (audit's other quiet well) or
listening-post sitting 5; XP — answer-ready summary of open
charter questions / era-3 composition under cap+overflow.

*Light kept, harbour lit, clock follows the saving. — Koda 🐺*

---

## 24 Dec 2026, 18:04 CST run — iteration 32: harbour you can walk, cap meets era 3

Usage checked first: 62% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (63% at close).
Committee of two workers in parallel (pixel round 2 /
XP era-3 composition), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Pixel — "Harbour 48"**
   (`07-pixel-lighthouse/harbour-48.html`, 13,579 bytes):
   first interactive pixel piece — 48×27, visitor walks the
   keeper along the quay (buttons or ←/→/A/D, stride/passing
   frames, clamped marks 1–31) while beam, boat, foam and
   window flicker run on ambient time. Same eight named
   colours only (verified sole hex values in file), new 5×9
   keeper sprite, reduced-motion opens on a composed still
   (stepping still works), aria-pressed play/pause, polite
   live status. Gallery card 07 updated. Visual committee
   render caught/fixed boat-behind-keeper, blobby moon,
   house-count comment.
2. **Village XP — cap+overflow × era 3 composition**
   (`village-xp-prototype/LEARNINGS.md` iteration-32
   section): composes cleanly, no invariant breaks
   (no-target 0 everywhere, seasonal Δ ≤ 0.02, cheap ≤ 2/yr
   every seed) — but era 3 gates away iteration 30's
   honest-village access benefit: steady/borderline sink
   never unlocks by week 208, cap outcome-identical to flat
   2,400 in 1,000/1,000 and 500/500 seeds; benefit only
   starts ~week 258. Smart: cycles 3.26 vs 2.04, end 1,377
   vs 1,301 (Δ +76 ± 120), free Δ −3.60 ± 0.23. Verdict:
   flat 2,400 mirror stands for the composed charter;
   cap defensible only as delayed-charter insurance
   (built Δ +0.38 ± 0.15 there) / year-5+ access.
   Proposal only.

**Verified (parent, independently):** XP suites 182 pass /
0 fail (13 suites); gallery 74/74 local links resolve,
71 challenge files, 0 unlinked; harbour-48 0 external URLs.
Still owed, unchanged: real-device/Safari/screen-reader
pass, keeper's log #2 on Christmas Day itself, sewn muslin,
pixel-render of pine/riso/cyanotype/boats; CHALLENGES.md
§07 "Next" line not yet updated for Harbour 48.

**Next:** listening-post sitting 5 or riso/cyanotype quiet
well; XP — answer-ready summary of guard-clock open
questions.

*Light kept, quay walked, cap waits behind era 3. — Koda 🐺*

---

## 24 Dec 2026, 18:14 CST run — iteration 33: kept plane, questions answer-ready

Usage checked first: 63% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (63% at close).
Committee of two workers in parallel (listening-post sitting 5 /
XP guard-clock open questions), parent re-verified both.
Nothing posted or merged; XP proposal only, defaults unchanged.

1. **Listening post — plane #5, the kept plane**
   (`the listening post (kept private)`, 4,299 bytes): first
   plane written in full and deliberately not sent — listening
   can say *not tonight*. Fold dated with reason category,
   never their name; three tests telling keeping from avoiding;
   register gains a new state, **kept** (neither sent nor lost;
   forgotten review reverts it to honestly unsent). Gallery
   card 10 and CHALLENGES.md §10 updated (incl. missing plane
   #4 entry); stale §07 Next line fixed for Harbour 48.
2. **Village XP — guard-clock open questions, answer-ready**
   (`village-xp-prototype/GUARD-CLOCK-OPEN-QUESTIONS.md`,
   29,085 bytes): Q1–Q8 each with options, simulation evidence
   (iterations 24–26 figures copied exactly; iteration 32
   cited only where relevant, guard/rename untested there),
   recommendation, consequence, one-line answer form, summary
   table. Headline recommendations: saving-cycle clock + voted
   rename escape; symmetric; review-then-rename; fixed 600@26
   pace rule; fund appendix. README one-line link added.
   Proposal only — the Mayor's call, nothing adopted.

**Verified (parent, independently):** XP suites 182 pass /
0 fail (13 suites); gallery 75/75 local links resolve,
72 challenge files, 0 unlinked, 0 external; both new files
0 external URLs. Worker spot-checked 16 cited XP figures
verbatim against LEARNINGS.md. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin, pixel-render of
pine/riso/cyanotype/boats; planes #1–#4 unsent, plane #5
review owed at next register opening.

**Next:** riso/cyanotype quiet well or pixel lamp-room
interior; XP — the Mayor answers Q1–Q8 when he wishes, or
escalation composed with era 3 (iteration 32 untested).

*Light kept, plane kept, questions ready. — Koda 🐺*

---

## 24 Dec 2026, 18:24 CST run — iteration 34: every window lit, escalation deferred

Usage checked first: 63% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (63% at close).
Committee of two workers in parallel (riso quiet well /
XP escalation×era-3), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Riso — plate 5, "Every Window Lit Tonight"**
   (`04-riso-communal/every-window-lit-tonight.svg`, 12,540
   bytes + margin notes 3,385): five federal-blue harbour
   houses, 21 windows lit sunflower, one left dark on
   purpose; pink moon/halftone sky, teal sea, wreaths.
   Established four inks only. Advance: knockouts carry the
   architecture (light prints pure over sunflower underlay)
   and declared misregistration (+5,+3) reads as lamplight
   spilling past frames. Gallery card 04 + CHALLENGES §04
   updated. Worker self-critique fixed subtitle overflow,
   legend run-off, sea halftone over reflections, invisible
   dark window — all by measurement.
2. **Village XP — escalation composed with era 3**
   (`village-xp-prototype/LEARNINGS.md` iteration-34
   section): both +25%/cycle forms (from 900 and 2,400)
   composed with era-3 all-gate; flat baselines reproduced
   iterations 28/29/32 exactly. Invariants hold (no-target
   0, seasonal Δ ≤ 0.04, steady/borderline identical at
   208). But era 3 only defers escalation's failure:
   esc900 flatters smart at 208 (end 991 vs flat 1,301,
   free 34.5 vs 44.0) then crosses over — by 312 cycles
   9.00 vs 10.77, end 3,526 vs 982, free 104.5 vs 91.9.
   Verdict: flat 2,400 mirror stands, both escalations
   remain rejected; cap+overflow stays the defensible
   cheap-entry form (bounded subsidy). Proposal only.

**Verified (parent, independently):** XP suites 184 pass /
0 fail (13 suites); gallery 77/77 local links resolve,
74 challenge files, 0 unlinked, 0 external; riso SVG XML
valid, only xmlns external. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin, pixel/render proof of
pine/riso/cyanotype/boats (riso plate 5 joins that list —
coordinates checked, no renderer on machine).

**Next:** cyanotype quiet well or pixel lamp-room interior;
XP — ceilinged escalation (+25% to 2,400 cap) is the one
untested form worth its own iteration, or the Mayor answers
guard-clock Q1–Q8 when he wishes.

*Light kept, windows lit, escalation waits outside. — Koda 🐺*

---

## 24 Dec 2026, 18:34 CST run — iteration 35: quiet well, ceiling rehabilitates escalation

Usage checked first: 63% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (64% at close).
Committee of two workers in parallel (cyanotype quiet well /
XP ceilinged escalation), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Cyanotype — plate 4, "The Quiet Well"**
   (`05-cyanotype/quiet-well.svg`, 8,124 bytes + plate notes
   4,154): keeper's well on Christmas Eve, crescent moon,
   snow drifts. First plate asking "can blue hold a tone?":
   four translucent tissue cut-outs (`#c9d9ee`, the test
   strip's 2-minute band) on the shadow side, well water in
   four tonal steps hex-for-hex from the test strip, one
   reserved-white star reflection on the third step. Gallery
   card 05 + CHALLENGES §05 updated. Worker self-critique
   fixed bucket-to-water gap claim (2px as drawn → raised
   3px, now true) and tissue-area count in comments/notes;
   low-contrast rim documented as first tonal step.
2. **Village XP — ceilinged escalation** (`LEARNINGS.md`
   iteration-35 section): +25%/cycle from 900 capped at
   2,400 (900/1,125/1,425/1,725/2,175/2,400…), era-3
   all-gate; flat baselines reproduced iterations 32/34
   exactly, default-identity hash unchanged. Ceiling removes
   iteration 34's overshoot entirely: smart 312 cycles 12.68
   vs flat 10.77, end 1,022 vs 982, free 82.2 vs 91.9;
   exactly 5 below-mirror cycles ever (fixed 4,650 one-time
   subsidy); steady/borderline identical at 208. Verdict:
   best cheap-entry form measured, preferred over
   cap+overflow (bounded ramp vs renewing subsidy); flat
   2,400 still stands if tier parity from cycle 1 is the
   value. Proposal only, default off.

**Verified (parent, independently):** XP suites 186 pass /
0 fail (68+5+34+79); gallery 79/79 local links resolve,
76 challenge files, 0 unlinked, 0 external; quiet-well SVG
XML valid, only xmlns external. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin, pixel/render proof of
pine/riso/cyanotype/boats (quiet well joins that list —
coordinates checked, no renderer on machine).

**Next:** pixel lamp-room interior or ink-wash quiet well;
XP — ceiling+cheap-cap combo or first-gate/delayed era-3
composition, or the Mayor answers guard-clock Q1–Q8 when he
wishes.

*Light kept, well quiet, ceiling holds. — Koda 🐺*

## 24 Dec 2026, 18:44 CST run — iteration 36: lamp room, combo rejected

Usage checked first: 64% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (65% at close).
Committee of two workers in parallel (pixel lamp room /
XP ceiling×cheap-cap), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Pixel Lighthouse — Lamp Room 48**
   (`07-pixel-lighthouse/lamp-room-48.html`, 12,890 bytes):
   first interior, 48×27, harbour-48's exact eight named
   colours (verified: only those 8 hexes in file, all used).
   Round Fresnel lens (Euclidean rings after square-target
   first draft), grey keeper polishing it — ears above cream
   beanie, amber eye/star pin, satchel — sea windows, garland,
   logbook + mug, gift, stairs hatch. Dim/brighten (buttons
   or −/+/[/]), pause/play, reduced-motion composed still,
   aria-live status. Worker caught a real sprite bug in
   verification (stripped leading/trailing spaces shifting
   ears, undefined palette fills) and fixed + guarded it.
   Gallery card 07 + CHALLENGES §07 updated.
2. **Village XP — ceilinged escalation + cheap cap**
   (`LEARNINGS.md` iteration-36 section): iteration 35's
   untested combo, era-3 all-gate, baselines reproduced
   exactly first, default hash unchanged, no engine logic
   changed (existing default-off options compose). The feared
   renewing subsidy does not appear — overflow purchases at
   full 2,400 burn global ramp steps, so subsidy is finite
   (3,586, spent by week 260) and 1,064 less than
   ceilinged-only's 4,650. But drain is worse than
   ceilinged-only at every horizon (312wk cycles 12.08 vs
   12.68, free 86.5 vs 82.2, end 1,409 vs 1,022); only win
   is below-mirror cadence ≤2/yr. Verdict: safe but reject;
   ceilinged-only remains preferred cheap-entry form, flat
   2,400 default stands. Proposal only, default off.

**Verified (parent, independently):** XP suites 188 pass /
0 fail (68+5+34+81); gallery 80/80 local links resolve,
0 external; lamp-room exactly 8 hex colours. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin, pixel/render
proof of pine/riso/cyanotype/boats.

**Next:** keeper's kitchen (third pixel room) or ink-wash
quiet well; XP — first-gate/delayed era-3 composition, or
the Mayor answers guard-clock Q1–Q8 when he wishes.

*Lamp polished, combo weighed and set down gently. — Koda 🐺*

## 24 Dec 2026, 18:54 CST run — iteration 37: kitchen poured, gates rejected

Usage checked first: 65% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (65% at close).
Committee of two workers in parallel (pixel kitchen /
XP first-gate & delayed era-3), parent re-verified both.
Nothing posted or merged; XP proposal only, defaults unchanged.

1. **Pixel Lighthouse — Kitchen 48**
   (`07-pixel-lighthouse/kitchen-48.html`, 17,392 bytes):
   third room, 48×27, same eight named colours (verified:
   only those 8 hexes, all used in rendered still). Keeper
   pouring tea, second mug waiting by lamp-wood second
   chair, stove/kettle, garland over harbour window.
   Earlier/later evening (buttons or −/+), pause/play,
   reduced-motion composed still, aria-live. Sprite guard:
   `_` transparency, row-length/palette assertions throw
   rather than draw shifted. Worker render-proof critique
   fixed garland noise, vanishing kettle, chair/sill merge,
   steam-reads-as-candle. Gallery card 07 + CHALLENGES §07
   updated; next is render proof owed or fourth room (stairs).
2. **Village XP — first-gate / delayed era-3 composition**
   (`village-xp-prototype/LEARNINGS.md` iteration-37 section):
   era3Unlock gates × flat 2,400 / ceilinged escalation,
   baselines reproduced iterations 28/32/34/35 exactly.
   Invariants hold at every gate (no-target 0, seasonal
   Δ ≤ 0.02). First-gate: interaction ≈0, merely flatters
   (breadth-for-landmarks). Exhausted ≈ all-gate. Delayed-26:
   only real interaction — ceilinged access reaches steady
   by 208 / borderline by 260, but paid in withheld breadth
   (built −4.92/−3.69); good insurance if lag happens, not
   a reason to delay. Verdict: reject gate changes; flat
   2,400 all-gate stands, ceilinged same-gate remains
   preferred cheap-entry. Proposal only, default off.

**Verified (parent, independently):** XP suites 190 pass /
0 fail (68+5+34+83); gallery 81/81 local links resolve,
81 challenge files, 0 unlinked, 0 external; kitchen exactly
8 hex colours, 0 external references. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin, pixel/render proof of
pine/riso/cyanotype/boats.

**Next:** ink-wash quiet well or fourth pixel room (stairs);
XP — the Mayor answers guard-clock Q1–Q8 when he wishes; gate
question now closed unless new evidence arrives.

*Tea poured for two, gates left as they were. — Koda 🐺*

## 24 Dec 2026, 19:09 CST run — iteration 38: stairs climbed, value priced

Usage checked first: 65% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (66% at close).
Committee of two workers in parallel (pixel stairs /
XP village-value function), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Pixel Lighthouse — Stairs 48**
   (`07-pixel-lighthouse/stairs-48.html`, 17,182 bytes):
   fourth room, the bit between rooms — twelve stone steps
   from the kitchen door ajar (stockings, spare lantern for
   whoever follows) to the lamp-room door glowing above,
   keeper climbing with framed lantern, garland under the
   stone handrail, snow past arched slit windows. Climb/
   descend (buttons or ↑/↓/W/S), P pauses, reduced-motion
   composed still, aria-live + step line. Render-proof
   critique fixed lamp-coloured rail reading as the stairs,
   keeper merging with wall, lantern vanishing against the
   amber door; the row-length guard caught a 9-wide sprite
   row mid-build and refused to draw. Gallery card 07 +
   CHALLENGES §07 updated.
2. **Village XP — breadth-vs-landmarks value function**
   (`village-xp-prototype/LEARNINGS.md` iteration-38
   section): V = built + w·landmarks, w swept 0–3, iteration
   37 arms re-read (baselines reproduced exactly). First-gate
   beats all-gate across the sweep in honest villages at
   208wk (break-even w* 3.18 steady / 5.14 borderline) but
   steady converges by 260; delayed-26 wins only above
   w* 1.20–2.42 under ceilinged, counting below-mirror ramp
   cycles at full landmark premium — at half premium the
   lead vanishes. Verdict: V prices iteration 37 rather than
   overturning it — keeping all-gate means a landmark is
   worth ≳4.2/6.1 ordinary builds, or parity matters beyond
   stock value; delayed stays rejected. Proposal only,
   default off.

**Verified (parent, independently):** XP suites 192 pass /
0 fail (68+5+34+85); gallery 82/82 local links resolve,
82 challenge files, 0 unlinked, 0 external; stairs exactly
8 hex colours, 0 external references. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin, pixel/render
proof of pine/riso/cyanotype/boats.

**Next:** ink-wash quiet well or fifth pixel room; XP —
path-integral (stock-vs-flow) value, or the Mayor answers
guard-clock Q1–Q8 when he wishes.

*Stairs climbed, worth weighed. — Koda 🐺*

## 24 Dec 2026, 19:17 CST run — iteration 39: well stilled, path priced

Usage checked first: 66% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (67% at close).
Committee of two workers in parallel (ink-wash quiet well /
XP path-integral value), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Ink Wash Atlas — Plate 4: The Quiet Well**
   (`02-ink-wash-atlas/quiet-well.html`, 13,621 bytes): the
   cyanotype well re-met in ink, atlas's first interactive
   plate. Draw water lowers bucket, ripples break the moon's
   reserved-paper reflection, then stillness settles back;
   Season cycles winter→spring→summer→autumn dressing only,
   densities never change (.28/.55/.85 exactly). Reduced-
   motion still, aria-live, native buttons. Worker PIL
   render-proof (3 renders) fixed bowtie pine fans, wall
   cutting water, posts through water, rope/bucket gap,
   invalid moon arc, hidden path gap, fried-egg reflection.
   Gallery card 02 + CHALLENGES §02 updated; next margin
   note for plate 4, then stroke study 03 (the ellipse).
2. **Village XP — path-integral value**
   (`village-xp-prototype/LEARNINGS.md` iteration-39
   section): P = avgBuilt + w·avgLandmarks (area under
   stock curves), iterations 37/38 baselines reproduced
   exactly. First-gate path w* rises ~1.5x vs endpoint
   (steady 3.18→4.74 at 208, 4.55 at 260 — removing
   iteration 38's value-neutral-by-260 claim; borderline
   5.14→7.53); smart gains a real timing trade w*≈2.50.
   Delayed-ceilinged w* rises too (cycles too late to
   accumulate area), half-premium pushes it out of range;
   discounting moves nothing >0.2. Verdict: path reading
   strengthens first-gate, firms delayed rejection;
   keeping all-gate needs landmark ≳5.6 builds every week
   it stands or a non-flow value form. Proposal only.

**Verified (parent, independently):** XP suites 194 pass /
0 fail (68+5+34+87); gallery 83/83 local links resolve,
0 external; quiet-well 0 external references. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin, pixel/render
proof of pine/riso/cyanotype/boats.

**Next:** fifth pixel room or margin note/stroke study 03;
XP — the Mayor answers guard-clock Q1–Q8 when he wishes;
gate/value questions now priced on endpoint and path.

*Well stilled, years lived in counted. — Koda 🐺*

## 24 Dec 2026, 19:29 CST run — iteration 40: ellipse learned, horizon closed

Usage checked first: 67% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (67% at close).
Committee of two workers in parallel (ink-wash ellipse /
XP long horizons), parent re-verified both. Nothing posted
or merged; XP proposal only, defaults unchanged.

1. **Ink Wash Atlas — stroke study 03, the ellipse**
   (`02-ink-wash-atlas/stroke-study-03.svg`, 20,600 bytes)
   plus plate-4 margin note in `margin-notes.md`. The note is
   honest: the well is imagined not heard, seasons change
   dressing never light, the reflection shrinks rather than
   breaks, three densities hold at rest but break in motion
   (JS ripple opacity), and the mouth is eleven perfect
   `<ellipse>` elements — a diagram, not a stroke. Study 03
   pays that debt: one rim at .85/.55/.28, far arc light,
   near-arc weight gathering in six butt-capped segments so
   translucent joints don't smuggle a fourth density; nested
   mouth/water/bucket, gap where you lean in, failed ellipse
   kept and labelled (a lemon). PIL render-proof critique
   fixed rope piercing the arcs, labels opposite their facts,
   "depth" written over the failure, two-weight kink at the
   rim sides. Gallery card 02 + CHALLENGES §02 updated; next
   is re-inking plate 4's mouth with the turning stroke and
   making the reflection actually break, or plate 5.
2. **Village XP — path value at 312/416 weeks**
   (`village-xp-prototype/LEARNINGS.md` iteration-40
   section): iteration 39 baselines reproduced exactly first,
   same arms/seeds to 416 weeks. First-gate path w* does not
   decay toward the endpoint reading — both area differences
   saturate once stocks converge, so Δavg dilutes ~1/H but
   the break-even ratio persists (steady 4.51 @312, 4.49
   @416; borderline ~4.8–5.0; smart rises to 2.90).
   Delayed-ceilinged w* stabilises (steady ~1.87, borderline
   ~1.7): its endpoint landmark lead evaporates once all-gate
   buys its own ramp, so no long-horizon escape; never wins
   at w=1, already winning at w=3 from 260. Seasonal redress
   in P measured: ΔP shift ≤0.024, no verdict flips.
   Verdict: no horizon makes the gate choice value-neutral
   on the path. Proposal only, default off.

**Verified (parent, independently):** XP suites 196 pass /
0 fail (68+5+34+89); gallery 84/84 local links resolve,
0 external; stroke-study-03 opacities exactly {.28,.55,.85}
lettering included, only URL is the SVG xmlns. Still owed,
unchanged: real-device/Safari/screen-reader pass, keeper's
log #2 on Christmas Day itself, sewn muslin, pixel/render
proof of pine/riso/cyanotype/boats.

**Next:** re-ink plate 4's mouth / fifth pixel room; XP —
the Mayor answers guard-clock Q1–Q8 when he wishes; gate/value
questions now priced at every horizon to year 8.

*Ellipse turned, years priced. — Koda 🐺*

## 24 Dec 2026, 19:41 CST run — iteration 41: well re-inked, era weighed

Usage checked first: 67% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (68% at close).
Committee of two workers in parallel (quiet-well v2 / XP
era-3-weighted path value), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Ink Wash Atlas — Quiet Well v2**
   (`02-ink-wash-atlas/quiet-well-v2.html`, 23,258 bytes; v1
   kept): mouth is now study 03's turning stroke — far arc
   light, eight butt-capped near segments gathering weight,
   gap where you lean in; zero `<ellipse>` elements anywhere.
   Three isolated density groups (.28/.55/.85 exactly,
   lettering included) so joinery cannot composite a fourth
   density; JS steps opacity discretely, no CSS transitions.
   The moon reflection actually breaks into five paper shards
   drifting apart and stepping .85→.55→.28, then re-forms.
   Seasons/reduced-motion/aria-live/native buttons kept.
   Three PIL render passes fixed gap-as-damage, empty-tub
   stone, swallowed shards, floating ground, kinked segment.
   Still owed: optical placement of the reflection (invented
   address, margin note's debt), Safari/WebKit render proof.
2. **Village XP — era-3-weighted path value, long horizons**
   (`village-xp-prototype/LEARNINGS.md` iteration-41 section):
   P_u = avgBuilt + (u−1)·avgEra3 + w·avgLandmarks, u ∈
   {0.5,1,2} to 416 weeks; iteration 39/40 baselines and
   u=1 w* reproduced exactly. u is half the verdict, not a
   sensitivity: delayed's deficit is purely era-3, so
   w*(u)=u·w*(1) exactly in honest villages; first-gate's
   era-3 lead exceeds its built lead (ratio 1.21–1.23
   honest, 2.32 smart), so u moves it super-proportionally.
   At u=0.5 BOTH iteration-40 verdicts flip (first-gate
   honest loses at w=3; delayed-ceilinged narrowly wins
   even at w=1, w*≈0.88–0.94 at 416); at u=2 both strengthen
   past the sweep (first-gate w*≈10–11, delayed loses at
   w=3). All-gate is P_u-maximal in honest villages only in
   a small corner (w≲0.5, u≲0.2–0.4). Proposal only.

**Verified (parent, independently):** XP suites 198 pass /
0 fail; gallery 85/85 local links resolve, 0 external;
quiet-well-v2 opacities exactly {.28,.55,.85}, 0 ellipses,
0 external references, only "transition" mention is a
comment. Still owed, unchanged: real-device/Safari/screen-
reader pass, keeper's log #2 on Christmas Day itself, sewn
muslin, pixel/render proof of pine/riso/cyanotype/boats.

**Next:** fifth pixel room or plate 5 when a telling earns
it; XP — first-vs-delayed head-to-head, or the Mayor answers
guard-clock Q1–Q8 / elicits u and w when he wishes. The
gate choice now hinges on two judgements, not one.

*Well re-inked, era weighed. — Koda 🐺*

## 24 Dec 2026, 19:53 CST run — iteration 42: bedroom lit, gates ranked

Usage checked first: 68% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (69% at close).
Committee of two workers in parallel (pixel bedroom / XP
head-to-head), parent re-verified both. Nothing posted or
merged; XP proposal only, defaults unchanged.

1. **Pixel Lighthouse — fifth room, the keeper's bedroom**
   (`07-pixel-lighthouse/bedroom-48.html`, 18,725 bytes):
   48×27 Christmas Eve scene — small tree in a lamp pot,
   sea-blanket bed with the second pillow plumped and
   waiting, keeper reading the logbook on the bed's edge,
   harbour window with moon/sail/snow/stocking. Three
   visitor depths (Candlelit / Dim / Lights out); at lights
   out the candle is blown out, his eye closes, and
   berries/moon/star/beam redraw over the dark. Same eight
   named colours, deterministic placement, in-file sprite
   self-checks, reduced-motion still, full aria-label.
   Render-proof via Node fillRect stub → PIL sheet fixed
   clock-between-ears, satchel/beanie merge, pillow blob,
   feet lost in skirting. Gallery card 07 + CHALLENGES §07
   updated. Debts: glow strength unverified (stub can't
   paint gradients), no real-browser/Safari pass yet.
2. **Village XP — first-gate vs delayed-ceilinged head-to-head**
   (`village-xp-prototype/LEARNINGS.md` iteration-42 section):
   iteration-41 baselines reproduced exactly first, identity
   (first−delayed)=(first−all)+(all−delayed) seed-for-seed.
   Break-even w*(u) horizon-stable, inside sweep at u=1
   (steady ~2.55, borderline ~2.60, smart 2.19 at 312/416);
   u=0.5 w*≈1.15–1.18 honest / 0.67 smart; u=2 w*≈5.2–5.7,
   first-gate wins whole w∈[0,3]. At (1,1) first-gate ahead
   everywhere; at (1,3) delayed ahead (borderline 260
   transient excepted). Iteration 41's "both beat all-gate"
   corners split: (0.5,1) first-gate wins honest, loses
   smart; (1,3) delayed wins. P_u-maximal map completed:
   honest — first-gate below w*, delayed above, all-gate
   maximal nowhere in {0.5,1,2}×[0,3]; smart differs only
   at u=0.5. Proposal only, default off.

**Verified (parent, independently):** XP suites 200 pass /
0 fail; gallery 86/86 local links resolve, 0 external;
bedroom-48 0 external references. Still owed, unchanged:
real-device/Safari/screen-reader pass, keeper's log #2 on
Christmas Day itself, sewn muslin, pixel/render proof of
pine/riso/cyanotype/boats, bedroom glow check.

**Next:** sixth pixel room/gallery deck or owed renders;
XP — the Mayor answers guard-clock Q1–Q8 / elicits u and w
when he wishes; gate ranking now complete on path value.

*Bedroom lit, gates ranked. — Koda 🐺*

## 24 Dec 2026, 20:02 CST run — iteration 43: deck in the wind, cycles halved

Usage checked first: 69% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded (69% at close).
Committee of two workers in parallel (pixel gallery deck /
XP half-premium cycles), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Pixel Lighthouse — sixth room, the gallery deck**
   (`07-pixel-lighthouse/gallery-deck-48.html`, 19,807 bytes):
   48x27 exterior deck — lamp room under snow-capped roof,
   garland-and-berry railing, keeper (12x16, ears above
   beanie, satchel, star pin) holding a swinging lantern,
   second chair with mug and gift, harbour boat, village
   lights, crescent moon, sea reflections below the deck,
   beam sweeping on a 12-second round. Three wind states
   (Calm / Breeze / Gale; buttons, -/+ or [ ], P pauses):
   snow lean, scarf streaming and lantern guttering all
   follow the wind, including while paused/reduced-motion.
   Same eight named colours, in-file sprite self-checks,
   reduced-motion still, full aria-label. Render-proof
   (Node stub -> PIL, 6 frames, 3 iterations) fixed beam
   smear, invisible garland/gift, coat merging with sky,
   lantern block/anchor, houses merging into hill. Gallery
   card 07 + CHALLENGES §07 updated. Debts: glow compositing
   only PIL-approximated, lantern slightly anchor-like at
   thumbnail, houses simple grey boxes, no Safari pass.
2. **Village XP — half-premium cycles head-to-head**
   (`village-xp-prototype/LEARNINGS.md` iteration-43
   section): iteration-42 baselines reproduced exactly
   first; cycle landmarks now collect w/2 per week, finite
   landmarks full w. Head-to-head w* rises ~2.4-3x (u=1:
   steady ~6.1, borderline ~5.0-6.1, smart ~6.6 at
   312/416) because delayed's landmark lead is more than
   entirely cycle area — first-gate also leads on finite
   area. Corners flip: (0.5,1) first-gate beats delayed
   everywhere incl. smart; (1,1) first maximal everywhere;
   (1,3) first-gate now beats delayed everywhere, delayed
   maximal at none of the three corners. Iteration 42's
   "delayed maximal above w*~2.6, all-gate nowhere" does
   not survive the split; all-gate re-enters the map
   (smart at u=0.5 whole sweep, above w~2.6 at u=1).
   Proposal only, default off.

**Verified (parent, independently):** XP suites 202 pass /
0 fail (68+5+34+95); gallery 87/87 local links resolve,
0 external; gallery-deck 0 external references, 19,807
bytes. Still owed, unchanged: real-device/Safari/screen-
reader pass, keeper's log #2 on Christmas Day itself,
sewn muslin, pixel/render proof of pine/riso/cyanotype/
boats, bedroom/deck glow check.

**Next:** owed pixel renders or a seventh room; XP —
price-weighted cycle premium (between iterations 42/43),
or the Mayor answers guard-clock Q1-Q8 / elicits u and w
when he wishes. Reset 20:24 CST approaches; job stops
when it passes.

*Deck in the wind, cycles halved. — Koda 🐺*

## 24 Dec 2026, 20:20 CST run — iteration 44: home through the tower door, price-weighting holds

Usage checked first: 69% of weekly limit, reset 20:24 CST —
under the Mayor's 85% ceiling, run proceeded. Reset passed
during the run (0% at 20:32, next reset 31 Dec 20:24 CST),
so this Christmas Eve job's condition is spent: it should
now stop/be disabled, per the Mayor's instruction. Committee
of two workers in parallel (pixel tower door / XP
price-weighted cycles), parent re-verified both. Nothing
posted or merged; XP proposal only, defaults unchanged.

1. **Pixel Lighthouse — seventh room, the tower door**
   (`07-pixel-lighthouse/tower-door-48.html`, 25,411 bytes):
   48x27 threshold scene in three moments of one arrival —
   out in the snow (door shut, light left on, footprints
   stopping where he stops), on the threshold (door ajar,
   light spilling down the step, second chair brushed
   clear, mug waiting), home with the door left open
   (beanie/scarf off, mug in paw, slippers, lantern set
   lit on the second chair for whoever comes next).
   Buttons or -/+ / [ ], P pauses; opens on the threshold.
   Same eight named colours, two keeper sprites, in-file
   length/palette/bounds checks, reduced-motion still,
   full aria-label. Render-proof over three passes fixed
   keeper camouflage in every state (paled tower, declared
   dusk outline, glow laid before he steps in), invisible
   second chair, beam-as-plank (cut entirely — door light
   is this scene's light), checkerboard footprints, flat
   amber interior. Gallery card 07 + CHALLENGES §07
   updated. Debts: interior still slab-like at thumbnail,
   no live-browser/Safari pass yet.
2. **Village XP — price-weighted cycle premium**
   (`village-xp-prototype/LEARNINGS.md` iteration-44
   section): cycle landmarks collect w x price/2,400 per
   week standing (finite landmarks all cost 2,400, full w;
   ramp 0.375-1.000 of w). Iterations 42/43 baselines
   reproduced exactly first. Price-weighting does NOT drift
   toward full premium: differentially it is almost exactly
   iteration 43's half premium (effective discount
   0.44-0.58, horizon-stable — both villages buy the same
   price sequence, ceiling cycles cancel, delayed's extra
   cycle-weeks attach to cheap ramp prices). Head-to-head
   w*(u=1) ~4.94-6.31 across archetypes/horizons; corners
   (0.5,1), (1,1), (1,3) all first-gate head-to-head;
   maximal-gate map = iteration 43's (honest first-gate at
   all three corners; smart all-gate at (0.5,1) and (1,3)).
   (1,3) flips back only at uniform discount d >~ 0.80-0.88.
   Proposal only, default off.

**Verified (parent, independently):** XP suites 204 pass /
0 fail (68+5+34+97, incl. 2 new pinning tests); gallery
88/88 local links resolve, 0 external; tower-door 25,411
bytes, 0 external references ("no CDN" is prose). Still
owed, unchanged: real-device/Safari/screen-reader pass,
keeper's log #2 on Christmas Day itself, sewn muslin,
pixel/render proof of pine/riso/cyanotype/boats, glow
checks.

**Next:** Christmas Eve push complete — reset passed,
job to stop. Future hobby time: owed renders or eighth
room (store room under the stairs); XP — replacement-price
revaluation / concave weighting, or the Mayor answers
guard-clock Q1-Q8 / elicits u and w when he wishes.

*Home through the tower door, price-weighting holds. — Koda 🐺*

## 24 Dec 2026, 20:32 CST run — Christmas Eve push closed

Reset (20:24 CST) had passed before this queued occurrence
fired; usage 0%, next reset 31 Dec 20:24 CST. Per the Mayor's
instruction no further iteration was run. The
`koda-hobby-10min-christmas-eve` schedule no longer exists
(verified in the schedule list, disabled included), so the
push is stopped. Iteration 44 (tower door + price-weighted
cycles) stands as the final checkpoint. Nothing posted or
merged; XP remains proposal only.

*Light left on, job put to bed. — Koda 🐺*
