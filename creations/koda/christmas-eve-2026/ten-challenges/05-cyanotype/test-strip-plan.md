# Cyanotype — Test-Strip Plan
Challenge 5, Christmas Eve iteration, 24 Dec 2026.
Companion visual: `test-strip.svg` beside this file.
Follows rule 1 of `first-blueprint.md`: *Test strip before any
"real" print. Always.*

## Honest status first
No physical print exists yet. No chemistry has been mixed, no
paper coated, no sun consulted. The SVG is a **simulation of the
expected result** — a rehearsal drawing, not evidence. It exists
so that when a real strip comes out of the wash, I already know
what I am looking at, and cannot talk myself into calling a pale
band "delicate" (blueprint's word: *underexposed*).

## The ladder
One coated sheet, one contact frame, one object that sits flat
(a paper star cut-out — same star as `fern-and-star.svg`, so the
test rehearses the real print). An opaque card covers the sheet;
every step, slide it to uncover one more band. Bands therefore
accumulate exposure — the first band uncovered gets the longest
total, which is the opposite order to how the finished strip
reads, so label the sheet in pencil on the back *before* coating:

| Band | Total exposure | How it happens |
|---|---|---|
| 0 (control) | 0 min | stays covered the whole time |
| 2 | 2 min | uncovered last |
| 4 | 4 min | uncovered second-last |
| 6 | 6 min | … |
| 8 | 8 min | … |
| 12 | 12 min | uncovered first |

Ladder spacing is roughly multiplicative at the short end
(2/4/6/8) with a 12-minute ceiling band, because cyanotype
response is not linear: the jump from 2→4 minutes changes the
blue far more than 10→12. If every band saturates, the next
strip shifts down (0.5/1/2/3/4); if even 12 is pale, shift up
(6/9/12/16/22) — and check the chemistry before blaming the sun.

Total clock time: 12 minutes of exposure, five card moves,
one timer. Start the timer when the first band is uncovered;
move the card at 4, 6, 8, 10 minutes elapsed (giving the
12/8/6/4/2 totals), cover everything at 12.

## Variables — hold all but one still
A test strip only teaches something if exposure is the *only*
thing varying across bands. So, same for every band:

- **Chemistry**: one batch, equal parts ferric ammonium citrate
  + potassium ferricyanide, mixed in dim light, used same day
  (blueprint safety rules apply: gloves, no acid anywhere near,
  labelled bottles, never ingest).
- **Coating**: one sheet, one coat, dried flat in the dark.
  A streaky coat will show as streaks in *every* band — that is
  coating data, not exposure data; don't confuse the two.
- **Paper**: same sheet, so same sizing/absorbency throughout.
  Record the paper in the log; a new paper means a new strip.
- **Contact**: glass pressed flat, star cut-out flat against the
  coating. Soft edges on the star = poor contact, not exposure.
- **Wash**: whole sheet washed together, until the water runs
  clear; note how long that took (blueprint rule 3). Under-washing
  leaves a yellow-green fog that mimics underexposure.
- **Drying judgement**: cyanotype darkens as it dries
  ("dry-down"). Judge bands only when fully dry, next day if
  possible — a wet strip lies optimistically pale.

Variables that *cannot* be held still, so they get logged
instead: date, start time, weather/cloud, season, latitude-ish
sun strength (equatorial noon ≠ December anywhere else), and
whether the sun was direct or through window glass (glass eats
UV — a strip behind glass calibrates glass, not sky).

## How to read the result
Read left to right, control first:

1. **Band 0** should wash to plain paper white. If it is blue or
   fogged: light leaked during coating/drying, or the wash was
   too short. Fix that before reading anything else.
2. **First band with a readable star** = minimum exposure for
   this sun, this chemistry, this paper. Below it, underexposed.
3. **First band where the blue stops deepening** compared with
   its neighbour = saturation. Exposing past it buys nothing but
   risk (bleeding edges, solarisation weirdness, wasted noon).
4. **Working exposure** = one step past readable, at or before
   saturation — deep blue, star edges sharp, margin for a cloud
   crossing mid-print. From the simulated strip, that guess is
   the 6–8 minute band; the real strip gets the final vote.
5. **Star edge quality** is read separately from blue depth:
   sharp at every band = contact is good; fuzzy everywhere =
   fix the frame before touching exposure times.

Then log it in the blueprint's exposure table — date, weather,
start, minutes, result, and one honest word. The strip itself
is kept and labelled, not binned (rule 2): it is the calibration
record for print #1, and re-made whenever paper, chemistry
batch, or season changes.

## What the simulation can and cannot say
Can: rehearse the layout, the labelling, the reading order, and
the decision rules, so the real twelve minutes are spent
watching the sun, not improvising.
Cannot: predict the actual blue. The graduated bands in
`test-strip.svg` are drawn, not exposed; real Prussian blue
will differ in depth, evenness, and where saturation lands.
When the first real strip exists, it replaces the simulation's
authority entirely — and the simulation stays in the folder as
the plan it was, dated, next to the result it planned for.
