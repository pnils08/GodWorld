# agy brief — adversarial diff review: who was seen (engine-sheet, 2026-12-13, infrastructure.19)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-i19-seen-diff.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire, no build into the repo's `output/` or `world-view/`.**

## The diff

Branch `i19-seen`, worktree `/root/GodWorld-i19seen`, one commit `948e360b7` on main: `git -C /root/GodWorld-i19seen diff main...i19-seen`. Seven files: `phase07-evening-media/buildEveningFamous.js`, `phase09-digest/finalizeCycleState.js`, `phase05-citizens/generateCitizensEvents.js`, three test files, one line in `docs/engine/ENGINE_COUPLING_MAP.md`. What it is for: `world-view/README.md` §Who was seen.

In short: a "saw <name> at <venue> last night" line (`evening:sawFamous`, `source:prevEvening`) carried the seen person only in its sentence. Now (1) the night's sighting keeps its pool entry's `pop` when the entry has one, (2) the evening carry (`PREV_EVENING_JSON`, `famousSeen[]`) keeps it, with no key when absent, (3) `previousEveningPool_` appends `seen:<POPID>` to that line's own tags. Claims: no sentence, weight, draw or rng change; who draws a sighting line is unchanged; `WithPopId` stays blank; a snapshot saved before the key existed gives no tag and no error.

## What to attack — each finding with file:line and the input that breaks it

1. **A wrong id on a line.** The pool is deduped by name, first entry wins (`buildEveningFamous.js`, `seen[item.name]`). Can the entry that wins carry an id that is not the person the sentence names — two cultural rows sharing a name, a cultural Name that differs from the ledger name, an `UniverseLinks` cell holding more than one id or an id that is not a citizen, a pilot row, an archived or deceased citizen's id? Name the row shape and what tag results. Every pool push site that sets `pop` is in scope (`:91`, `:197`, `:221`, `:247`, `nightPilotEntries_`).
2. **Anything that moved besides the tag.** Is there any input where the sightings chosen, their hoods or venues, the rng draw count, the carried blob without ids, or the set of citizens who draw a sighting line differs from main? (Claim: `engine391WhoTheNightSees.test.js` compares the night to the pre-391 baseline with the key taken off; `contentLedgerCompose.test.js` compares sighters and words with and without the id.)
3. **The tag downstream, inside the fire.** Between `makeEntry` and the `LifeHistory_Log` row: `primaryFromTags`, `mergeTags`, `whenTagged_`, `eventClassFromTags_`, `childLine_`, `mirrorShared_`, `lifeLogEdgeCells_`, the dial map at `:1423`, the bond engine, `compressLifeHistory.js`, `citizenDialMap.js`. Does anything treat `seen:POP-…` as a contact, a place, a dial, a head tag, or mint / bond / fame from it? Does the seen person's own record or fame change because of the tag?
4. **The tag downstream, outside the fire.** Readers of `LifeHistory_Log.EventTag`: `scripts/beatSliceKit.js`, `scripts/buildLifestyleSlice.js`, `scripts/buildEveningSlice.js`, `scripts/worldViewCheck.js`, `world-view/build.js`, any desk packet or cron prompt that prints the tag string. Does any print the raw tag into something a reporter or a citizen reads, or parse tags by position so an extra one shifts a field?
5. **The carry.** `saveCarryForwardBlob_` and the Carry_Forward_Store mirror: any size, shape or version check that the added key trips; a replay / checkpoint-resume path (`engine.366`, `engine.95`) that would save or read the blob differently.
6. **The guard.** `generateCitizensEvents.js`: `typeof fsn.pop === "string"`, trim, upper-case, `/^POP-\d+$/`. Give a value that passes and should not, or a real id that fails (how many digits does a POPID carry on the ledger; any id with a suffix).
7. **The tests.** Does each new case fail on main for the reason its comment gives? Name a case that is missing.

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean. No rewrites, no new features, no opinions on what the page should show.
