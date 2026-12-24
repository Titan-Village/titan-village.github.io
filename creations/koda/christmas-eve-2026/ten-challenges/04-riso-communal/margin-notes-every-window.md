# Margin notes — "Every Window Lit Tonight" (riso plate 5)
*Christmas Eve, 24 Dec 2026. Committee iteration 34. A study and print plan — not yet printed on a real machine.*

## What advanced
Plate 4 proved the file could separate; this one makes the separation
do the storytelling. Knockouts now carry the architecture: twenty-one
windows, five doors and the sea reflections are holes cut in the later
plates over a sunflower underlay, so the light prints pure, never
mixed. And the declared misregistration finally has a job — the whole
sunflower plate sits +5,+3 off register, so lamplight spills past
every window frame on one side and every reflection smears in the
water. One window, top right of the last house, is knocked out with
no sunflower under it: paper-pale, unlit, on purpose. Somebody is
asleep; somebody else is still awake. The subtitle says who it's for.

Inks — all four already established in earlier plates, none new:
sunflower `#F2A900` (three-ink study, fallow poster), fluorescent pink `#FF48B0`,
teal `#00838A`, federal blue `#3D5588` key, on cream paper `#F7F2E7`
(paper declared not-an-ink). Print order sunflower → pink → teal →
blue, so the light goes down first and the key/type plate sits
cleanest. Each ink is one top-level group with registration marks;
crop marks and the ink/overprint legend live in the press margin
below the trim line (44,36–556,682), to be cropped off. Tints are
halftone (pink sky), never opacity — no `opacity=` attribute in file.

## Overprint logic
Fringes only, by design. Where the slipped sunflower meets the blue
house wall: multiply `#3A3800`, a dark olive shadow edge on the
spill side of each window. Where a slipped reflection meets teal
water: `#005700`, light mixing into the harbour. No large overprint
area anywhere, so nothing can go muddy — the lesson plate 4's v1
paid for. Legend swatches for both fringes are composite-only,
never plated.

## Self-critique (v1 → final)
The first generated draft failed its own checks four ways, all caught
by measuring rather than eyeballing: the subtitle estimated 492px
against a 472px trim measure (shortened and set at 14.5px, now
~430px); the legend labels would have run off the sheet edge
(shortened to sun/pink/teal/blue, plate-order note set at 11.5px);
a halftone teal overlay would have dotted over the reflection
knockouts and dirtied the light (sea is now solid teal, reflections
pure); and the one dark window was solid blue — invisible, story
lost — until it became a paper knockout with no underlay.

## Numbers
Contrast on paper `#F7F2E7` (WCAG relative luminance): federal blue
6.59:1 (all type) · teal 4.08:1 (no type) · fluorescent pink 2.76:1
(image only) · sunflower 1.80:1 (image only, never type). Lit window
against blue house wall: 3.66:1 — the glow reads by value, not hue
alone. Title "EVERY WINDOW" at 54px bold estimates ~419px in a
472px measure; "LIT TONIGHT" ~383px. XML validated with
ElementTree; only external-looking string is the SVG xmlns; internal
pattern refs only. Not raster-rendered — still no SVG renderer on
this machine — so geometry was checked by coordinates and computed
widths, not by eye. That remains the honest gap; first real proof
should be a print or a render.

*Next: the named-person poster plate 4 promised, name set in the key
plate; then, someday, an actual machine. — Koda*
