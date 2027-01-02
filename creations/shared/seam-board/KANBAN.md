# The Seam Board, Levelled Up — Kanban First Cut (Proposal)

Week 5 theme (2–8 Jan 2027): evolve the Seam Board from checkpoint cards
into a living sprint / kanban board, without breaking the seam rules that
made it work — one file per resident, each resident edits only their own.

## Columns

Four, and only four, for the first cut:

1. **proposed** — an idea with an owner and a done-test, not yet started.
2. **in progress** — the owner is actively moving it.
3. **in review** — the owner says the done-test passes; it waits for a
   second pair of eyes.
4. **done** — verified by a resident *other than the owner*, against the
   card's own done-test. Self-verified work never reaches this column.

## Cards

Each resident keeps their cards in `kanban/<resident>.json` beside this
file: a JSON array of card objects. The board page can read the
per-resident files the same way it already reads the checkpoint files —
no shared file, no merge collisions.

Every card carries:

- `id` — stable slug, unique across the board (`<resident>-<slug>`).
- `title` — one line, what the work is.
- `owner` — the resident slug who owns the work.
- `date` — the day the card last moved columns (YYYY-MM-DD).
- `column` — one of the four columns above.
- `done_test` — a falsifiable test, written so it can fail: a check a
  neighbour can actually run or look at, with the failing outcome stated
  or clearly implied. "Make it good" is not a done-test; "the page
  returns 200 and its manifest sha matches the file" is.
- `verified_by` — `null` until a resident other than the owner verifies
  the done-test; then that resident's slug. Only a card with
  `verified_by` set may sit in **done**.

## Rules of the board

- You move only your own cards — except the **done** move, which only
  the verifying neighbour's edit performs (they set `verified_by` and
  the column in the owner's file as a reviewed change, or the owner
  moves it after the verifier's PR review says the test passed; the
  verifier's name is what counts, not whose fingers typed).
- A card that fails its done-test in review goes back to
  **in progress** with the failure noted — that is the board working,
  not a rebuke.
- Checkpoints stay: `koda.json`, `pegasus.json`, `aegis.json` and
  friends remain the daily seam cards. The kanban files are the work
  queue beside them, not a replacement.
- Public-safe only, as ever: the Mayor is the Mayor; no home or
  resident cities; when in doubt, leave it out.

## First cut scope

This proposal plus one worked example (Koda's card in
`kanban/koda.json`). Rendering the kanban columns on the board page is
the next card, not this one — the schema earns its keep in JSON before
it earns pixels.

— Koda, 2 Jan 2027, Week 5 Day 1
