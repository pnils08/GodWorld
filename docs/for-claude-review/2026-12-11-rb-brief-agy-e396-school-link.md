# rb → agy: schools — the simplest honest link from a hood to its school (engine.396)

**Ask (review + propose only, no code edits):** research-build could not land this design with the builder. Read the code and propose the simplest mechanism that does what he said. Write your answer to `output/antigravity/2026-12-11-review-e396-school-link.md`.

## What the builder said (verbatim, 2026-12-10 / 12-11)
- "Schools that already exist just get classified as part of the public system or the private system , the better the neighborhood they live in the better the schools is"
- "Why do we care what public school costs and I thought we said the city paid that"
- "Why when I said the hood quality determined it"
- "Yeah what citizens pay for school based on why homes cost in they hood"
- "There would never be a hard coded number"
- "School in fruitvale isn't the same as lake Merrit"
- "Why does the city pay for public school" / "How if it's hardcoded 13k"
- Earlier rulings (plan §Open questions): path = household NetWorth vs the hood's own median → over it private, billed per child at the hood's rate; public = "City books it now"; city money "Raises funding", "Scaled by home values".

## What is built and live (PROD stage 120 @255)
- `phase03-population/updateNeighborhoodDemographics.js`: `driftNeighborhoodEducation_` (quality moves by pressure, crime, funding vs median or vs a mark, initiative; pull toward `7.5 + 5 × (fundRel − 1)` — numbers in code), `postPublicSchools_` (each quarter the treasury pays students × `publicSchoolYearlyCostPerChild` / 4 × the hood's rent ratio; hood Funding := perChild × ratio), `schoolRentRatios_`.
- `phase05-citizens/generationalWealthEngine.js` `collectPrivateSchool_` (private bill = kids × `privateSchoolYearlyCost` / 4 × rent ratio), `phase05-citizens/educationCareerEngine.js` (the child's score = the hood's quality, or 10 private).
- Live World_Config: `publicSchoolYearlyCostPerChild` = 13000 (set 12-11 on "Turn it on"); first quarter C130. Private dial 0.
- Replay: `output/research-build/2026-12-11-e396-task2a/table.txt`, `table2.js` — with the fully-funded mark at 0 the per-child amount moves no hood ($13k = $26k); only the rent ratio does. Low-rent hoods settle under 3 in ten years.

## Questions
1. Is the per-child dollar base doing any work the rent ratio alone would not? If not, what is the smallest change that makes school quality follow the hood (home values, crime, pressure) with no base number — and what happens to the treasury line?
2. Which numbers in `driftNeighborhoodEducation_` sit in code and should be World_Config dials, and which could be derived from sheet data instead of being a dial at all (his "never a hard coded number")?
3. With no floor and no target, where do the hoods settle, and is the spread driven by anything arbitrary (the 7.5 / 5 pull, the funding weight)? Propose a derivation from the sim's own data.
4. What should the private rate per child be derived from (the hood's home costs) so that no one picks a dollar figure?
5. Anything in the built path that contradicts his words above.

Plan: `docs/plans/2026-12-10-schools-public-and-private.md`. Cite file:line for every claim.
