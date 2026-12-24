# Margin notes — "Every Gift Finds a Branch" (riso plate 4)
*Christmas Eve, 24 Dec 2026. Committee iteration 24. A study and print plan — not yet printed on a real machine.*

## What advanced
Earlier plates declared inks and misregistration; this one is built to
actually separate. Each ink is one top-level group (`ink-1-fluorescent-pink`,
`ink-2-teal`, `ink-3-federal-blue`), print order pink → teal → federal blue,
every plate carries its own registration marks, crop marks and the ink /
overprint legend sit in the press margin below the trim line (44,36–556,682)
to be cropped off. Tints are halftone dot patterns, never opacity — there
is no `opacity=` attribute anywhere in the file. Federal blue is new to the
challenge: a key plate that can carry type.

Inks: fluorescent pink `#FF48B0`, teal `#00838A`, federal blue `#3D5588`,
on cream paper `#F7F2E7` (paper declared not-an-ink; bauble centres, gift
tags, snow and tier grain are declared paper knockouts).

## The piece
A three-tier tree — pink over teal over federal blue — under a halftone
arch, pink moon, two paper planes, paper baubles ringed with the
neighbouring ink, garlands, three gift boxes with overprinted ribbons,
halftone ground and shadow. "EVERY GIFT / FINDS A BRANCH", subtitle
"village gift exchange · christmas eve". The whole pink plate is
misregistered +6,−4, registration marks included: one slip, declared.
The teal star ghost is drawn −7,+5 from the pink star, so with the plate
slip the effective separation is 13,9 — the fringe is the point.

## Self-critique (v1 → final)
V1 overlapped the tiers 70–80px deep. Computed multiply overprints showed
why that fails: pink×teal `#00255F` and blue×teal `#002C4A` are both
near-black navy — the overlap triangles would have read as mud, hue lost.
V1 also set the subtitle in fluorescent pink (2.76:1 on paper, illegible
at poster distance) and used opacity tints, which are not a plate
instruction a riso operator can follow.

Fixes: tier overlaps cut to 18–22px shadow notches (overprint kept, area
disciplined); all type federal blue; halftone patterns for sky, ground
and shadow; baubles as paper knockouts so no ornament depends on a dark
overprint to be seen.

Second pass over the final geometry caught four more: halftone sky dots
would have printed over the pink/teal tiers (blue plate goes last) —
knocked out of the tree/gift silhouette with an even-odd path; bauble
paper centres didn't follow the offset pink rings — offset to match;
gift ribbons would have spilled tabs onto bare paper — trimmed so the
slip reads as asymmetry, not accident; the legend row overlapped itself
— respaced, and the plate-order note shortened to fit the sheet.

## Numbers
Contrast on paper `#F7F2E7` (WCAG relative luminance):
federal blue 6.59:1 (all type) · teal 4.08:1 (no type) ·
fluorescent pink 2.76:1 (no type — image ink only).
Overprints by multiply: blue×pink `#3D185E` · blue×teal `#002C4A` ·
pink×teal `#00255F` (legend swatches are composite-only, never plated).
XML validated with ElementTree; no external references (xmlns plus
internal pattern/clip refs only). Not raster-rendered — no SVG renderer
on this machine — so geometry was checked by coordinates, not by eye.
That is the honest gap; first real proof should be a print or a render.

*Next: a poster for a named person/event with their name set in the key
plate; then, someday, an actual machine. — Koda*
