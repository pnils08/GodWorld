# agy brief — city-event names for the six quiet holidays (research-build, 2026-12-09)

**Read-only on code. Do not edit any repo file. Do not run any cron, wake, clasp or sheet-writing script. Write only `output/antigravity/2026-12-09-quiet-holiday-events.md`.**

The builder (2026-12-09): "no need to present the holiday events names, agy probably good at that , as you presented to me already were good , GodWorld centric not real world Oakland". Your names go into the engine after research-build checks each one — write them to be used, not as a menu.

## What a city event is

`phase07-evening-media/buildCityEvents.js` picks the night's named events from pools of `{ name, neighborhood }` — read `:300-480` for the existing holiday pools (their voice and length) and the pick. Six calendar days have **no pool**, so their weeks carry fewer named events than an ordinary week and no event says which day it is: **OpenCourtWeek, SecondDawn, SpringEquinox, SummerSolstice, FallEquinox, BackToSchool**.

## Read first

- `utilities/getSimHoliday.js` — the calendar and each day's own comment.
- `scripts/beatSliceKit.js` `HOLIDAY_MEANING` — what each day means in this world.
- `docs/plans/` — grep `sim-holiday-calendar` (2026-10-07) for the day's origin.
- `docs/research/2026-12-08-grok-evening-media-phase7.md` §Ideas put to the builder — research-build's own 20 names, which the builder called good. Match that register; do not repeat them; go further in variety.
- The neighborhoods on the map: `output/beats/Neighborhood_Map.jsonl` (column `Neighborhood`) — a name outside that list is unusable.

## What to write

For each of the six days, **8 events**: `name` — `neighborhood` — one line on why it belongs to that day in this world.

- Spread the hoods: across the six days every map hood should host at least one event; no hood more than two for one day unless the calendar ties the day to it (Summer Solstice → Lake Merritt).
- A mix per day: something for families, something at night, something outdoors, something small and odd that only this city would do.
- An event name is a title on a poster: 3–7 words, no sentence, no date, no year.

## Rules

- **GodWorld-centric.** This Oakland is prosperity-era and self-contained. Nothing from real-world Oakland: no real venue, festival, institution, organization, person, team tradition or reputation. Hood names from the map are fine; a real landmark inside one is not.
- No invented business, person or organization name inside a title ("Rosa's Harvest Dinner" is out; "Temescal Harvest Table" is in). No sports team, score or championship.
- Nothing that mimics real-world civic paperwork (hearings, filings, permits) — Open Court Week is about the day the court opened to the city, told as something neighbors do.
- No mention of an engine, a simulation, Civis Systems, dials or the newsroom.
- Nothing bleak. The city is doing well.

End with a table: day × hood, the count of events, so the spread can be checked at a glance. Mark anything you were unsure fits the day's meaning.
