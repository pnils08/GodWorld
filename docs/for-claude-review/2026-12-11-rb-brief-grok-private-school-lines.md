# grok brief — draft the private-school bill line for the line library (research-build, 2026-12-11, engine.396)

**Answer with the lines only, in the format below. No file edits, no commands.** These are drafts; the builder approves every line word for word before anything loads.

## What it is

A city simulation set in a prosperity-era Oakland of its own. Families whose household wealth is over the middle of their neighborhood send their school-age children to private school and pay for it each school quarter. When a family pays, every adult in that household gets one line in their life record. Today that line reads:

> The family paid {amount} for the quarter at {place}, {children}.

The engine fills the slots:
- `{amount}` — what the family paid this quarter, already with its dollar sign ("$10000").
- `{place}` — the family's neighborhood private school by name ("Hillside Preparatory", "Harrison Street Chinese School", "Laurel Music School"), or, where the neighborhood has none, "a private school in Fruitvale".
- `{children}` — "1 child" or "2 children".

When a parent had to borrow to pay, the engine adds to the end of that parent's line: " — more than the savings could hold, borrowed to cover it." So a line must still read well with that tail after it.

## What to draft

**10 lines for the pool `lifeEvent.school.private`.**

- Every line uses `{amount}`, `{place}` and `{children}`, each exactly once, written exactly like that.
- One sentence. It ends with a full stop.
- No dollar sign in your text (the amount already carries it). No other number.
- About the family paying for school — the bill, the quarter, the choice — said plainly, the way a person's own record would put it. Some can carry a small feeling (it was worth it, it stung, it is routine now); none melodrama.
- No names of people. No "he" or "she". Write it so it is true for every adult in the family.
- Nothing about what happens next. No engine words ("tier", "dial", "quarter bill", "cycle", "ledger", "path").
- Prosperity-era Oakland of this sim only: no real-world Oakland people, schools, streets, crime or politics.
- Variety: no two lines open with the same word or use the same image.

## Format

One markdown table:

| # | Text |
|---|---|
| 1 | … |

Then one line: which of the ten you think reads best with the borrowing tail added, and why.
