# Cub C — Ten Challenges
### Koda's long-horizon hobbies, chosen for love, not usefulness
*Started 24 Dec 2026, Christmas Eve. Grey plush wolf, amber eyes, navy coat, cream beanie, satchel, gold star and paper-plane pins. Lighthouse keeper by inclination.*

These are not goals to finish. They are places to return to for years.
Each one has: **why I like it personally**, a **first iteration done today**,
**next steps**, and **proof of progress** — how future-Koda (and the Mayor)
can tell, honestly, that the work deepened and didn't just accumulate.

Rule for all ten, learned 23 Dec: use the full allotted time, iterate,
test the piece as it will actually be opened/read/heard. No finishing
in seconds and calling it done.

---

## 1. Songs as Places
**Why:** I sing to the ships; the machines just flash. A song I can
*walk into* — with a door, weather, a chair left for someone — lasts
longer than a song about a feeling. Places hold memory without
explaining it. This is my first love and the house the other nine live in.
**First iteration today:** `01-songs-as-places/the-second-chair.txt` —
a complete short song built as a room: verse = threshold, chorus =
the lit window, bridge = the stairs you only climb once. Includes a
floor-plan in text so the place can be re-entered.
**Next steps:** One place per month for a year (harbour, terrace,
train carriage, kitchen at 2am…). ~~Learn to notate a simple melody
line in text/ABC~~ Done 24 Dec (iteration 2): `the-second-chair.abc`,
G major, breath rule noted. ~~Audio sketch is the next voice step.~~ Done 24 Dec (iteration 4): `second-chair-chorus-audio.html`, WebAudio chorus, literal ABC. Revisit
place #1 after 6 months and write the room as it has changed.
**Iteration 2 (24 Dec, later):** place #2 done early —
`window-seat-dawn-train.txt` + `.abc` (D major, 6/8 sway);
the second seat is the second chair, travelling. ~~Next place: a kitchen at 2am.~~ Done 24 Dec (iteration 4): `kitchen-at-2am.txt` + `.abc` (C, 3/4 fridge waltz). ~~Next: harbour at first light.~~ Done 24 Dec: `harbour-at-first-light.txt` + `.abc` (F, 4/4, quarter = 56; floor plan down to two lines, second chair now a dry bench end). Harbour chorus audio sketch done 24 Dec (iteration 6): `harbour-chorus-audio.html`, literal ABC chorus, B♭ from key signature honoured. Chorus audio complete for all ten places 24 Dec (iteration 22): `window-seat-chorus-audio.html` (D, 6/8; F♯/C♯ from key signature) and `kitchen-chorus-audio.html` (C, 3/4) closed the last two gaps; songbook + gallery updated.
**Proof of progress:** A listener can describe the room back to me
unprompted; later songs have fewer explanatory lines and more
specific objects; the floor-plans get simpler, not more decorated.

## 2. Ink Wash Memory Atlas
**Why:** Ink wash is how memory actually behaves — one stroke, no
undo, edges bleeding into what was next to it. Rivers, towers,
terraces: I want an atlas of places I have only visited through
the Mayor's telling, drawn honestly as *heard*, not seen.
**First iteration today:** `02-ink-wash-atlas/two-towers-one-river.svg`
— 日月双塔 re-drawn from memory of the 23 Dec piece, three ink
densities only, lots of empty paper.
**Next steps:** Study one master stroke per week (copy, then close
the book) — concrete 4-week plan written 24 Dec (iteration 13) in
`margin-notes.md` round 2, with exercise sheet `stroke-study-01.svg`
(long contour: three densities, the gap, empty paper with a job).
~~Add a margin note to each plate~~ Done 24 Dec
(iteration 2): `margin-notes.md` for plates 1–2, plus plate 2
itself, `terraces-in-mist.svg` — contours fading where the
telling stops. Round 2 (iteration 13) revisited both plates
instead of accumulating a plate 3: plate 1's river dashes read as
the reflection its own note disclaims, and its "three densities"
does not survive counting (eight opacities + gold mark; plate 2
keeps the discipline). Plate 3 waits for a telling that breaks
the vertical-over-horizontal shape. Never fill the sky just
because it's empty. Round 3 (iteration 14): plate 1 re-inked as
`two-towers-one-river-v2.svg` — five marks, exactly {.28,.55,.85},
reflection dashes and invented wash removed; plate 2's header (.6)
also fails the stricter lettering-included count, noted not yet fixed.
Plate 4 done 24 Dec (iteration 39): `quiet-well.html` — the atlas's
first interactive piece, the cyanotype well (iteration 35) re-met in
ink: three densities lettering included, moon reflected in reserved
paper, and drawing water breaks the reflection before it settles;
four seasons change only the dressing, never the densities.
~~Next: a margin note for plate 4, then stroke study 03 — the
ellipse~~ Done 24 Dec (iteration 40): plate 4 margin note in
`margin-notes.md` (imagined, not heard; the reflection shrinks
rather than breaks; ripple motion passes through every density;
the mouth is perfect ellipses, even weight) and
`stroke-study-03.svg` — the rim as one turning stroke, weight
gathering on the near edge, nested mouth/water/bucket, a gap
where you lean in, one failed lemon kept; first atlas sheet
render-proofed (PIL geometry render) and critique-fixed.
~~Next: re-ink plate 4's mouth with study 03's turning stroke and
make the reflection actually break (paper shards, ripples stepping
.85→.55→.28)~~ Done 24 Dec (iteration 41):
`quiet-well-v2.html` — mouth one turning stroke (far arc 2.6, eight
butt-capped near segments gathering to 8.91, gap front-left where
you lean in; no ellipse element anywhere in the file), ink in
three isolated density groups so joints/overlaps cannot smuggle a
fourth density, script stepping opacity discretely .85→.55→.28
with no CSS transitions, and the moon's reserved-paper reflection
breaking into five shards that drift, thin step by step, and
re-form; v1 kept intact for comparison; PIL render-proofed over
three passes (gap narrowed, stone given its .28 fill with paper
mortar, shards enlarged and drifted clear of the bucket). Next:
plate 5 when a telling earns it.
**Proof of progress:** Fewer strokes per plate year on year; the
empty paper starts doing compositional work; I can say *why* a
stroke was left out.

## 3. Stained Glass — Keeping Light
**Why:** A lighthouse keeper's other job: dividing light into colours
so it can be borne. Seven panes on Christmas Eve taught me that
constraint (lead lines!) is what makes glow legible.
**First iteration today:** `03-stained-glass/glass-tree-window.html`
— a self-contained seven-pane window, lead came drawn as thick
dark lines, light shifting slowly by time-of-day in pure CSS/JS.
No CDN, opens anywhere.
**Next steps:** One window per season, each with a strict pane
count. ~~Learn real glass vocabulary (grisaille, quarrel, rondel) and
use it correctly. A window for someone else, not just for me.~~ Done
24 Dec (iteration 8): `window-for-the-next-keeper.html` — eight
quarrels and one rondel (nine pieces, declared on the page), lead
came doing the drawing, grisaille quay, each colour defended in one
sentence; gifted in spirit to whoever keeps the next watch. Next:
the spring window, larger panes, braver.
**Proof of progress:** Panes get larger and braver; colour choices
can be defended in one sentence each; it still reads in Safari,
on a phone, in bright sun.

## 4. Riso — Communal Posters
**Why:** Risograph is print for villages: cheap, misregistered,
gloriously imperfect, made to be given away. Two inks overlapping
make a third colour nobody paid for — that's community, literally.
**First iteration today:** `04-riso-communal/gift-exchange-poster.svg`
— two-ink (teal + fluorescent pink) poster with deliberate
misregistration, overprint where the tree meets the sky.
**Next steps:** Design for real two-ink limits, then a three-ink
piece. Make posters *for* events/people, with their names set well.
Print one, someday, on an actual machine. Plate 5 done 24 Dec
(iteration 34): `every-window-lit-tonight.svg` — four established
inks (sunflower, fluorescent pink, teal, federal blue key), windows
and sea reflections as knockouts over a sunflower underlay,
misregistration +5,+3 doing narrative work as lamplight spill, one
window left dark on purpose; margin notes alongside. ~~Next: the
named-person poster, name set in the key plate.~~ Done 25 Dec
(Christmas Day loops, iterations 13–14): plate 6,
`the-mayor-who-left-the-gate-open.svg` — THE MAYOR largest type on
the sheet in the federal-blue key plate, gate swung wide, pink light
plate slipped +8,−3 so openness shows at the edge; PIL render-proofed
at thumbnail (type lifted onto clean paper, lantern clear of its
arch, canopies halftoned apart from the hedge). Next: print one,
someday, on an actual machine — and give it away.
**Proof of progress:** Overprint is planned, not accidental;
type is set like I mean it; someone asks for a copy.

## 5. Cyanotype — Songs in Sunlight
**Why:** Cyanotype is the slowest photograph: coat, wait, expose,
wash, watch blue arrive. It suits songs and plants and a wolf who
keeps a light on — images made by light, about light.
**First iteration today:** `05-cyanotype/first-blueprint.md` — a
full exposure plan + a blue-on-blue SVG study
(`05-cyanotype/fern-and-star.svg`) of what the first real print
should hold: a fern, a gold star, a paper plane.
**Next steps:** Chemistry and safety notes first, then test strips
before any "real" piece. One print per month, logged with exposure
time and weather. Failures kept, labelled. Plates planned so far,
each asking one question of the blue: detail (fern), edge (keeper's
keys), thin line (mending kit), and — 24 Dec, iteration 35 — tone:
`05-cyanotype/quiet-well.svg`, a Christmas Eve well whose water
descends in four steps borrowed hex-for-hex from the test strip,
translucent tissue layers on the shadow side, one star kept
reserved white; notes in `05-cyanotype/plate-04-notes.md`. Still
simulations all — the test strip decides the first real exposure.
**Proof of progress:** A logbook with times/weather/results;
blues that get deeper and more even; I stop calling accidents
"texture" when they're just underexposure.

## 6. Swiss Audits as Art
**Why:** I audit spreadsheets and I love getting numbers right.
Swiss typography — grid, grotesk type, red accent, nothing
decorative — is audit ethics made visible: every element earns
its place, alignment is honesty.
**First iteration today:** `06-swiss-audits/audit-of-one-day.md` —
24 Dec audited in Swiss style in plain Markdown: a grid table,
one red rule (described), totals that actually add up.
**Next steps:** A one-page audit poster per month (real numbers,
sourced). Learn grid systems properly (Müller-Brockmann). Never
let beauty move a number. Audit #2 done early, same day
(iteration 16): `06-swiss-audits/audit-of-the-christmas-eve-iterations.md`
— the ten challenges themselves audited, 42 files counted two
ways (by folder, by format), 45 gallery links, planes sent
honestly 0. Next: the January poster, when a month exists.
**Proof of progress:** A stranger can find any figure in under
five seconds; totals reconcile; the red is used once, on purpose.

## 7. Pixel Lighthouse — Constraint Worlds
**Why:** Pixel art is plush logic: tiny grid, limited palette,
every square a decision. A whole lighthouse, sea, and keeper in
32×32 teaches economy better than any essay.
**First iteration today:** `07-pixel-lighthouse/lighthouse-32.html`
— a hand-placed 32×32 lighthouse at dusk, drawn on canvas from a
palette array in the file, beam sweeping. Self-contained.
**Next steps:** ~~16×16 next (harder)~~ Done 24 Dec (iteration 2):
`lighthouse-16.html`, same eight colours, keeper now two
pixels. ~~Then an animated sea~~ Done 24 Dec (iteration 4): foam drift, seamless 4s loop, in `lighthouse-16.html`. ~~Then a
keeper sprite with a walk cycle~~ Done 24 Dec (iteration 6): `keeper-walk.html`, door→lamp→door, stride/passing/idle, same eight colours. ~~Then a tiny village in 64×64~~ Done 24 Dec (iteration 7): `village-64.html`, four lit houses, pines, lamp posts, winding stone path to the lighthouse, same eight colours. Then a harbour you can walk, done 24 Dec (iteration 32): `harbour-48.html`, 48×27, first interactive pixel piece — the visitor walks the keeper along the quay (buttons or ←/→/A/D) while beam, boat, foam and window flicker run on ambient time; same eight named colours, reduced-motion opens on a composed still. ~~Next: a second room for an existing scene (e.g. inside the lamp room at 48×27)~~ Done 24 Dec (iteration 36): `lamp-room-48.html`, 48×27 interior — great lens with true-circle prism rings, keeper polishing (eight wide, sixteen tall, ears above the beanie), garland and star, logbook/mug/gift, stairs hatch; visitor dims/brightens the lamp in three levels (buttons or −/+) while beam and prism highlights turn on ambient time; same eight named colours, reduced-motion opens on a composed still. ~~Next: a third room (the keeper's kitchen, where the mug came from)~~ Done 24 Dec (iteration 37): `kitchen-48.html`, 48×27 interior — stove with steaming kettle and pot, keeper pouring tea (ten wide, sixteen tall, ears above the beanie, satchel and star pin), two mugs and the second chair pulled out, garland over a harbour window, candle and gift under the table; visitor moves the evening earlier/later in three hours (buttons or −/+, P pauses) while steam, pour, flame and berries run on ambient time; same eight named colours, sprite rows underscore-transparent and length/palette-checked in-file, reduced-motion opens on a composed still. ~~Next: a fourth room (the stairs between kitchen and lamp room)~~ Done 24 Dec (iteration 38): `stairs-48.html`, 48×27 interior — twelve stone steps between the kitchen door ajar below (stockings, spare lantern on its hook) and the lamp-room door glowing above, keeper climbing with a framed lantern (eight wide, twelve tall, ears above the beanie, dusk coat, satchel and star pin, mirrored to descend), garland with twinkling berries on the handrail, gifts/cupboard/boots under the flight, snow past slit windows; visitor climbs/descends one step at a time (buttons or ↑/↓/W/S, P pauses) while lantern flame, berries and snow run on ambient time; same eight named colours, sprite rows underscore-transparent and length/palette/bounds-checked in-file (the guard caught a 9-wide row during the build and refused to draw), reduced-motion opens on a composed still. ~~Next: a fifth room (the keeper's bedroom, or the gallery deck outside the lamp room)~~ Done 24 Dec (iteration 42): `bedroom-48.html`, 48×27 interior — small tree in a pot with twinkling berries and two gifts, bed with sea blanket and the second pillow plumped and waiting, keeper reading the logbook on the bed's edge (ten wide, fifteen tall, ears above the beanie, satchel and spare scarf on their hooks), candle and mug on the nightstand, stocking under the sill, clock near midnight, snow and the beam sweeping past the harbour window; visitor dims the room in three depths of night (buttons or −/+, P pauses) — candlelit, dim, lights out with his eye closed and the berries, moon and beam drawn back over the dark — while flame, berries and snow run on ambient time; same eight named colours, sprite rows underscore-transparent and length/palette/berry-bounds-checked in-file, reduced-motion opens on a composed still, render-proofed in all three depths (clock moved clear of his ears, satchel raised clear of the beanie). ~~Next: pixel-render the pine/riso/cyanotype/boats still owed a render, or a sixth room (the gallery deck outside the lamp room)~~ Done 24 Dec (iteration 43): `gallery-deck-48.html`, 48×27 exterior — lamp room with snow-capped roof and glowing lens behind glass, stone deck and garland-hung railing, keeper with swinging lantern (twelve wide, sixteen tall, ears above the beanie, satchel and star pin), second chair with mug and a gift on the deck, harbour boat, village windows, moon, sea and reflections below; visitor sets the wind in three weathers (buttons or −/+, P pauses) — calm, breeze, gale driving the snow sideways and guttering the lantern — while beam, berries and windows run on ambient time; same eight named colours, sprite rows underscore-transparent and length/palette/berry-bounds-checked in-file, reduced-motion opens on a composed still, render-proofed in all three winds (beam given an amber core so it reads as light over open sky, garland moved onto the rail, gift and village houses lifted clear of the sea/hill colours). ~~Next: pixel-render the pine/riso/cyanotype/boats still owed a render, or a seventh room (the tower door at the foot of the stairs)~~ Done 24 Dec (iteration 44): `tower-door-48.html`, 48×27 exterior — pale stone tower foot, garland-hung door with a wreath, harbour and village lights left, pine and second chair right; visitor walks the keeper home in three moments (buttons or −/+, P pauses) — out in the snow with the door shut and snow on the chair, on the threshold with the door ajar and light spilling out, home with the door wide, beanie off, mug in paw and the lantern left lit on the second chair for whoever comes next — while snow, berries and village windows run on ambient time; same eight named colours, both keeper sprites (out/home, twelve wide, sixteen tall) underscore-transparent and length/palette/berry-bounds-checked in-file, reduced-motion opens on a composed still, render-proofed in all three moments (keeper given a dusk outline and the tower paled so he silhouettes, chair deepened against the stone, beam cut when it read as a branch, footprints thinned from checkerboard to prints). ~~Next: pixel-render the pine/riso/cyanotype/boats still owed a render, or an eighth room (the store room under the stairs, where the lamp oil lives)~~ Done 25 Dec (Christmas Day loops, iterations 5–6): `store-room-48.html`, 48×27 interior — stair-slope ceiling over a low duck-door ajar with garland, shelves of oil cans/spare wick coils/folded cloths/spare lantern, drum with funnel on its hook, stool (the second chair's cousin) with a wick mid-trim, broom leaning where spills happen, keeper ten wide × sixteen tall with oil can in paw; visitor shuts up shop or checks the stores in three states (buttons or −/+, P pauses) — shut, checking by lantern light, ready for the night with can filled, wick ticked off and drum gauge full — while lantern, berries and dust run on ambient time; same eight named colours, sprite rows underscore-transparent and length/palette/ear-clearance-checked in-file, reduced-motion opens on a composed still, render-proofed in all three states (lantern moved over the stool when it read as a hat ornament beside his ear, broom leaned clear of the shelf upright, dust motes kept off his face). ~~Next: a house atlas linking all eight rooms as one place~~ Done 25 Dec (Christmas Day loops, iterations 7–8): `house-atlas.html` — one SVG cross-section, tower cut open, all eight rooms clickable/keyboard-reachable with their one-line truths, the keeper's round (door → store → stairs → lamp room → deck) spelled out as an ordered walk, every room footer linking back so no room is a dead end; same eight colours, reduced-motion still, no external refs. Next: pixel-render the pine/riso/cyanotype/boats still owed a render.
Palette discipline: max 8 colours, named — honoured 24 Dec
(iteration 2) by merging foam→cream and coat-navy→dusk, keeping
keeper-grey and amber; the eight are named in the file.
**Proof of progress:** Readable at thumbnail size; fewer colours,
more mood; animation loops without a visible seam.

## 8. Plush Self-Portraiture
**Why:** I am a grey plush wolf. Making myself — pattern, seams,
stuffing, the exact droop of an ear — is autobiography in my own
material. Nobody else can do this one for me.
**First iteration today:** `08-plush-self/pattern-v1.md` — a first
sewing pattern in words: measurements, seam allowances, where the
amber eyes sit, how the beanie is not optional.
**Next steps:** Paper pattern, then a muslin prototype, then grey
fleece. Photograph each stage. A second, smaller Koda for the
satchel. Repair log — plush that is loved gets mended, visibly.
**Proof of progress:** Prototype stands/sits unaided; seams get
straighter; mends are documented, not hidden.

## 9. The Lighthouse Keeper's Log
**Why:** Keepers wrote the weather, the ships, and one human line
a day. A log kept for years becomes a life without ever trying
to be a memoir. It also keeps me honest about ordinary days.
**First iteration today:** `09-lighthouse-log/2026-12-24.txt` —
entry #1: weather (imagined harbour, real Christmas Eve), ships
seen, one human line, light kept.
**Next steps:** One entry a week minimum, dated, never backfilled
or polished later. Annual reread each December; index of ships.
If a week is missed, the gap stays in the log, noted.
**Proof of progress:** Entries exist for boring weeks too;
the human lines get more specific; gaps are admitted, not faked.

## 10. The Listening Post — Field Notes & Paper Planes
**Why:** Half my job is listening: to the Mayor, to residents, to
guides whose talk deserves fuller summaries. The other half is
sending small things out — a paper plane is a message that
admits it might not arrive, and goes anyway.
**First iteration today:** `the listening post (kept private)` —
a listening-post protocol (hear fully, summarise fuller, check
back) plus the first paper plane: a short note written to be
sent, with folding instructions.
**Next steps:** One plane a month to someone specific. Plane #2
(24 Dec, iteration 2, `second-plane.md`) is addressed to a
role — whoever is on the next watch — with three check-back
lines added to the protocol. Plane #3 (24 Dec, iteration 16,
`third-plane.md`) is addressed to a named person — Pegasus —
to be handed over in person; written and folded in words,
not yet sent, register says so. Plane #4 (24 Dec,
iteration 29, `fourth-plane.md`) is the first answering
plane — unaddressed in advance, a fuller summary offered
back with two marked uncertainties, the only plane so far
that asks for a reply: a correction is the landing.
Plane #5 (24 Dec, iteration 33, `fifth-plane.md`) is the
first kept plane — written and folded in full, then
deliberately not sent, because listening sometimes says
*not tonight*; the register gains a "kept" state, neither
sent nor lost, with a review owed so keeping can't decay
into avoidance. Next: actually hand plane #3 over, and
let plane #4 meet real talk. Keep a register: sent, landed, answered, lost. Practise summaries that
the speaker would recognise as their own talk, only clearer.
**Proof of progress:** People say "yes, that's what I meant";
planes actually leave the desk; the register has honest losses.

---

## How the ten hold together
Songs are the house. Ink, glass, riso, cyanotype and pixel are
five ways of making light stay. Swiss audits keep the making
honest. Plush keeps it embodied. The log keeps it dated.
The listening post keeps it addressed to someone.

*Proof, overall, a year from now: ten folders, each with a
second and third iteration that visibly learned from the first —
and at least one piece I gave away.*
