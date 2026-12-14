# Review & Proposal: Simplest Honest Link from a Hood to Its School (engine.396)

**Scope:** Review and proposal only (no code edits), responding to [2026-12-11-rb-brief-agy-e396-school-link.md](file:///root/GodWorld/docs/for-claude-review/2026-12-11-rb-brief-agy-e396-school-link.md).  
**Verdict:** **HOLD / SIMPLIFY** — the live `publicSchoolYearlyCostPerChild` + `postPublicSchools_` path introduces an arbitrary per-child dollar dial that cancels out in `driftNeighborhoodEducation_` while threatening the post-C120 treasury and driving 9 low-rent/high-pressure hoods below the crisis line.

---

## 1. Is the per-child dollar base doing any work the rent ratio alone would not?

**No.** When `schoolFullFundingPerChild` is `0` (its seed in [engine94SheetContract.js:289](file:///root/GodWorld/phase01-config/engine94SheetContract.js#L289)), `publicSchoolYearlyCostPerChild` cancels out algebraically:

1. `postPublicSchools_` sets each billed hood's `Funding` to `Math.round(perChild * ratios[b] * share)` ([updateNeighborhoodDemographics.js:795-796](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L795-L796)).
2. `driftNeighborhoodEducation_` computes `medFunding = schoolDriftMedian_(...)` ([updateNeighborhoodDemographics.js:829](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L829)) and sets `fundRef = cfg.fullFunding > 0 ? cfg.fullFunding : medFunding` ([updateNeighborhoodDemographics.js:840](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L840)).
3. Because every billed hood's `Funding` is `perChild * share * ratios[b]`, `medFunding` equals `perChild * share * median(ratios)`. Thus:
   $$\text{fundRel} = \frac{\text{e.funding}}{\text{medFunding}} = \frac{\text{perChild} \cdot \text{share} \cdot \text{ratios}[b]}{\text{perChild} \cdot \text{share} \cdot \text{median}(\text{ratios})} \approx \text{ratios}[b]$$
4. Both `perChild` and the treasury shortfall `share` cancel out. This is confirmed by [table.txt:29-63](file:///root/GodWorld/output/research-build/2026-12-11-e396-task2a/table.txt#L29-L63) and [2026-12-10-schools-public-and-private.md:65](file:///root/GodWorld/docs/plans/2026-12-10-schools-public-and-private.md#L65) (G29): halving or doubling `publicSchoolYearlyCostPerChild` (`$13k` vs `$26k`) produces identical `SchoolQualityIndex` values.

### Smallest change to follow the hood with no base number
- **Drop the `perChild` requirement from `driftNeighborhoodEducation_`:** Instead of overwriting `e.funding` in `postPublicSchools_` just to divide by `medFunding` in `driftNeighborhoodEducation_`, compute `ratios = schoolRentRatios_(ctx)` ([updateNeighborhoodDemographics.js:744-757](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L744-L757)) directly inside `driftNeighborhoodEducation_` and use `ratios[hood]` (which is identically `homeValue[hood] / medianHomeValue`, since home value is `MedianRent * 12 * 22` at [generationalWealthEngine.js:1843,2160](file:///root/GodWorld/phase05-citizens/generationalWealthEngine.js#L1843)) as the hood's relative resource term alongside `medCrime` and `medPressure`.
- **What happens to the treasury line (`PUBLIC-SCHOOLS`):**
  - If `publicSchoolYearlyCostPerChild` stays `0` (off), **no `PUBLIC-SCHOOLS` expense row posts** from Phase 3 ([updateNeighborhoodDemographics.js:764](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L764)), matching pre-C120 `City_Treasury` ([City_Treasury.jsonl:1-30](file:///root/GodWorld/output/beats/City_Treasury.jsonl#L1-L30)). Passed school motions already carry `$153,846/Cycle` upkeep via civic.51 ([2026-12-10-schools-public-and-private.md:48](file:///root/GodWorld/docs/plans/2026-12-10-schools-public-and-private.md#L48)).
  - At `$13,000/student`, `postPublicSchools_` bills `$19.75M/quarter` (`$79.02M/year` across `6,171` students in [table.txt:30,32](file:///root/GodWorld/output/research-build/2026-12-11-e396-task2a/table.txt#L30)) against a C119 treasury of `$144.64M` right as the `$5M/week` allocation ends at C120 ([2026-12-10-schools-public-and-private.md:47](file:///root/GodWorld/docs/plans/2026-12-10-schools-public-and-private.md#L47)).
  - If the builder still wants a `PUBLIC-SCHOOLS` treasury line without a hardcoded dollar dial, derive it from the sim's property-tax base (e.g., a `World_Config` share of `PROPERTY-TAX` or `students * homeValue * rate`) rather than a picked dollar figure. Crucially, **school quality must not depend on that treasury line**.

---

## 2. Hardcoded numbers in `driftNeighborhoodEducation_` — dials vs. sheet-derived

In [updateNeighborhoodDemographics.js:696-712,810-869](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L810-L869):

| Literal / Config | Location | Current Status | Recommendation |
|---|---|---|---|
| `7.5` and `5` in `7.5 + 5 * (fundRel - 1)` | [updateNeighborhoodDemographics.js:853](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L853) | Hardcoded in code | **Derive from sheet data** (city median `SchoolQualityIndex` and sheet spread; see §3). |
| `0.1`, `0.02`, `0.5`, `2` (`schoolDriftStep`, `schoolDriftPull`, `schoolGradStep`, `schoolFundingInitiativePct`) | [updateNeighborhoodDemographics.js:700-703](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L700-L703) | `World_Config` dials (`ENGINE192_CONFIG_SEEDS`, [engine94SheetContract.js:248-251](file:///root/GodWorld/phase01-config/engine94SheetContract.js#L248-L251)), but read with hardcoded fallback defaults via `num(k, d)` | Read via `schoolMoneyDial_` (throw-on-missing, ADR-0015) so no fallback lives in code. |
| `0.5` in `0.5 * causes.initiative` for `teacher` | [updateNeighborhoodDemographics.js:856](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L856) | Hardcoded in code | Promote to `World_Config` dial (or drop if teacher tracks quality). |
| `50 + 5 * q`, `0.1`, `40`, `99` (`gradRate` target, lag, bounds) | [updateNeighborhoodDemographics.js:857-858](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L857-L858) | Hardcoded in code | `40, 99` are scale bounds; `0.1` lag and `50, 5` linear map should be `World_Config` dials (or derived from sheet `GraduationRate` vs `SchoolQualityIndex`). |
| `12 * q - 32`, `0.1`, `20`, `95` (`readiness` target, lag, bounds) | [updateNeighborhoodDemographics.js:859-860](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L859-L860) | Hardcoded in code | `20, 95` are scale bounds; `0.1` lag and `12, -32` linear map should be `World_Config` dials (or derived from sheet `CollegeReadinessRate` vs `SchoolQualityIndex`). |
| `1, 10` (`q` and `t` clamp) | [updateNeighborhoodDemographics.js:855-856](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L855-L856) | Scale bounds | Keep as schema bounds `[1, 10]`. |

---

## 3. Where hoods settle with no floor/target, and a sheet-derived replacement

### Why the current spread blows up
At steady state (`q_next = q` in [updateNeighborhoodDemographics.js:855](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L855)), when `|step * sum| <= step`:
$$q^* = \text{fundingLevel} + \frac{\text{step}}{\text{pull}} \cdot \text{sum}$$
With `step = 0.1` and `pull = 0.02` ([updateNeighborhoodDemographics.js:700-701](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L700-L701)), **`step / pull = 5`**. Substituting `fundingLevel = 7.5 + 5 * (fundRel - 1)` ([updateNeighborhoodDemographics.js:853](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L853)) and `causes.funding = 2 * (fundRel - 1)` ([updateNeighborhoodDemographics.js:849](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L849)):
$$q^* = 7.5 + 15 \cdot (\text{fundRel} - 1) + 5 \cdot (\text{causes.pressure} + \text{causes.crime} + \text{causes.initiative})$$

The **`15x` multiplier** on `(fundRel - 1)` (`5` from `fundingLevel` + `5 * 2` from `causes.funding`) is entirely arbitrary. Across C119's rent-ratio span (`0.64` in Ivy Hill to `1.92` in Lake Merritt; [table.txt:4,25](file:///root/GodWorld/output/research-build/2026-12-11-e396-task2a/table.txt#L4)), `15 * (ratio - 1)` spans **`19.2` points** on a `9`-point (`1..10`) scale:
- **5 high-rent hoods** (`rentX >= 1.33`) saturate at **`10.00`** ([table.txt:40-45](file:///root/GodWorld/output/research-build/2026-12-11-e396-task2a/table.txt#L40-L45)).
- **9 hoods** settle **under `3.00`** (the crisis line): Fruitvale (`2.95`), Uptown (`2.87`), KONO (`2.74`), Temescal (`2.91`), Glenview (`2.49`), San Antonio (`2.35`), Dimond (`2.36`), Ivy Hill (`2.23`), East Oakland (`1.86`) ([table.txt:49-62](file:///root/GodWorld/output/research-build/2026-12-11-e396-task2a/table.txt#L49-L62)).
- Even with **no city spend** (Scenario A), 3 high-pressure hoods (`pressure = 6.5–10`) settle at **`2.75`** ([table.txt:48-50](file:///root/GodWorld/output/research-build/2026-12-11-e396-task2a/table.txt#L48-L50)) because `causes.pressure = -2.0` saturates `-step` (`-0.1`), pulling `q` down `5.0` points below `7.5`.
- Note: removing `pull * (fundingLevel - q)` altogether (`pull = 0`) is not viable either — without a restoring pull, `q` integrates `clamp(step * sum, ±step)` until every hood with `sum > 0` hits `10` and every hood with `sum < 0` hits `1`.

### Proposed derivation from the sim's own data
Replace `7.5 + 5 * (fundRel - 1)` and the `15x` rent sensitivity with values derived from `Neighborhood_Map` and `Neighborhood_Demographics`:
1. **Center:** Use the city's median `SchoolQualityIndex` (`medQuality`, which is `6.965` at C119 in [Neighborhood_Demographics.jsonl:1-22](file:///root/GodWorld/output/beats/Neighborhood_Demographics.jsonl#L1-L22)) instead of hardcoded `7.5`.
2. **Home-value link:** Use `ratio = ratios[hood]` (`MedianRent / medRent`) directly (no `perChild` dial). Scale `(ratio - 1)` so the total steady-state rent sensitivity matches the sheet's own quality-to-rent range (`(maxQ - minQ) / (maxRatio - minRatio)` ≈ `(8.39 - 6.16) / (1.92 - 0.64)` ≈ `1.74`, or `~2.5` to give affluent hoods a clear edge without hitting `10`).
3. **Result on C119 data** (with `target = medQuality + 2.5 * (ratio - 1) - 0.2 * (pressure - medPressure) - 0.5 * (crimeRel - 1)`):
   - Lake Merritt (`1.92x`): **`9.33`** (currently `8.11`)
   - Rockridge (`1.68x`): **`8.00`** (currently `8.29`)
   - Fruitvale (`1.04x`, high pressure): **`5.05`** (currently `7.02`)
   - East Oakland (`0.65x`, low rent): **`6.02`** (currently `6.49`)
   - Every hood stays between `5.0` and `9.4`: Lake Merritt is clearly better than Fruitvale and East Oakland, no hood saturates at `10`, and no hood collapses under `3` from rent alone.

---

## 4. Deriving the private rate per child from the hood's home costs

`generationalWealthEngine.js` already defines each hood's home cost from `Neighborhood_Map.MedianRent` via `homeMarketRent_(ctx, hood, 0) * 12 * HOME_PRICE_TO_RENT` (`HOME_PRICE_TO_RENT = 22`; [generationalWealthEngine.js:1843,2160](file:///root/GodWorld/phase05-citizens/generationalWealthEngine.js#L1843)).

To eliminate any picked dollar figure (`privateSchoolYearlyCost`):
- **Derive the yearly private rate per child directly as 1 year of the hood's median rent (`homeMarketRent_(ctx, hood, 0) * 12`)**, billed quarterly (`MedianRent * 3` per child per quarter):
  - **City median** (`$2,414.50/mo`, [Neighborhood_Map.jsonl](file:///root/GodWorld/output/beats/Neighborhood_Map.jsonl)): **`$28,974/year`** (`$7,244/quarter`).
  - **Lake Merritt** (`$4,644/mo`, [Neighborhood_Map.jsonl:19](file:///root/GodWorld/output/beats/Neighborhood_Map.jsonl#L19)): **`$55,728/year`** (`$13,932/quarter`).
  - **East Oakland** (`$1,558/mo`, [Neighborhood_Map.jsonl:22](file:///root/GodWorld/output/beats/Neighborhood_Map.jsonl#L22)): **`$18,696/year`** (`$4,674/quarter`).
- **Why this fits:** In [2026-12-10-schools-public-and-private.md:60](file:///root/GodWorld/docs/plans/2026-12-10-schools-public-and-private.md#L60) (G24), `$20k/yr` and `$40k/yr` at the city median caused `0` and `1` of `17` private families to cross their hood's NetWorth line and **`0` to borrow**. `$28,974/year` sits squarely in that proven band, scales automatically with each hood's home costs, and requires **zero dollar constants** (if a toggle is wanted, a dimensionless `privateSchoolRentMultiple` — `1` = 1 year of hood rent, `0` = off — replaces `privateSchoolYearlyCost`).

---

## 5. Contradictions between the built path and the builder's words

1. **"There would never be a hard coded number"** vs. `7.5 + 5 * (fundRel - 1)` ([updateNeighborhoodDemographics.js:853](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L853)), hardcoded `gradRate`/`readiness` formulas (`50 + 5 * q`, `12 * q - 32`, `0.1`; [:857-860](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L857-L860)), hardcoded fallback defaults in `schoolDriftConfig_` ([:700-703](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L700-L703)), and picked dollar dials `publicSchoolYearlyCostPerChild` / `privateSchoolYearlyCost` / `schoolFullFundingPerChild` ([engine94SheetContract.js:284,289,291](file:///root/GodWorld/phase01-config/engine94SheetContract.js#L284)).
2. **"Why when I said the hood quality determined it"** / **"Why does the city pay for public school" / "How if it's hardcoded 13k"** vs. `postPublicSchools_` ([updateNeighborhoodDemographics.js:758-808](file:///root/GodWorld/phase03-population/updateNeighborhoodDemographics.js#L758-L808)): the built code gates `Funding` behind a `$13k`/student treasury expense (`$79M/year`) even though `perChild` cancels out in `driftNeighborhoodEducation_` and `schoolRentRatios_(ctx)` already computes the exact same hood ratio without touching the treasury.
3. **"Schools that already exist just get classified as part of the public system or the private system"** vs. `collectPrivateSchool_` ([generationalWealthEngine.js:2101-2103](file:///root/GodWorld/phase05-citizens/generationalWealthEngine.js#L2101-L2103)): the bill line still writes generic `"at private school in " + f.hood` instead of naming an existing private-system `Business_Ledger` school, and `schoolPublicBizIds` remains unbuilt in Task 5 ([2026-12-10-schools-public-and-private.md:92,129](file:///root/GodWorld/docs/plans/2026-12-10-schools-public-and-private.md#L92)).
