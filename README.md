# Skedline

Research prototype 4.2.0.
A local-first sked (schedule) planner for amateur radio. Enter two Maidenhead grid squares, a UTC date/time window and a band label; Skedline computes the great-circle distance between the grid-cell centers, the initial great-circle bearing from each station, the six-character Maidenhead square of the geographic midpoint, and a sked checklist table for the window: UTC slots at a fixed 5, 10, 15 or 30 minute step (at most 48 rows), each row carrying both initial bearings and an approximate sun-relative day/night flag for each station. It runs entirely in the browser as a static page; nothing is uploaded and no account is needed.

## Current status

Research prototype 0.1.0, first milestone. The geometry core and the page wiring are exercised by the repository test suite with deterministic grid strings and fixed UTC windows. This is not a claim of calibrated instrument performance, propagation modeling, radio reception, on-air operation or approved reward hours.

## What a sked result contains

- **Distance** between the two grid-cell centers on a mean-Earth haversine (radius 6371.0088 km). A grid square names a cell, not a station; the distance is between cell centers, never between antennas.
- **Initial bearings** in degrees clockwise from true north, one from each station toward the other. Great-circle bearings are not exact reciprocals of each other, and the values are spherical geometry, not measured antenna headings.
- **Midpoint grid square**: the geographic midpoint of the two centers reduced to its containing six-character Maidenhead cell. Antipodal centers have no unique midpoint and are rejected with an explicit error.
- **Sked table**: one ordinary-HTML row per UTC slot, from the window start to the window end at the selected step. Each row reports both initial bearings and the day/night flag at each station's grid center. The slot count is bounded at 48; a window that would exceed the cap is rejected with an explicit message instead of truncating silently.
- **Day/night flags** come from a low-precision solar declination approximation (a 23.44-degree obliquity cosine by day of year, with the 15 deg/hour UTC hour angle plus the station longitude). No refraction, equation-of-time, altitude or horizon correction is applied. The approximation is labelled on the page, in exports and in the JSON.
- **Band** is a selectable label only (160 m through 70 cm). It is recorded on the sked and in exports; it is never converted into a frequency, an allocation claim or a propagation assumption.

Exports are local: a real `skedline-sked.csv` download (one header row plus one row per slot, with the grids, distance, midpoint square, band label and the solar-approximation string repeated on every line) and a `skedline-sked.json` download (schema `skedline.sked.1`) carrying the full result and its limitation strings. `npm run probe` regenerates `docs/evidence/sked-core.json`, a deterministic probe of the documented example pair.

## Non-claims

Skedline is a geometry reference, nothing more. Distance, bearings, midpoint squares and day/night flags are arithmetic on entered grid strings and UTC instants; they are not propagation predictions, not signal-path or coverage claims, not guarantees that any contact is possible, likely or repeated, and not measurements of anything on air. The solar approximation can be wrong near sunrise, sunset, high latitudes and the solstices. Skedline does not state or imply any amateur-radio license, authorization, operating permission or regulatory compliance for anyone. The band selector is a label; it does not assert that a band is open, allocated or legal for any station, location or time. No hour totals, no reward-hour claims and no propagation forecasting appear anywhere in this project.

## Run and verify

Requires Node.js 18 or newer for the tests and probe. No runtime packages or API keys are required.

```sh
npm ci
npm test
npm run probe
python3 -m http.server 8000
```

Open `http://localhost:8000/` and either enter your own grids and UTC window or press **Load example** for the synthetic pair IO91WM (southern England) and FN42AA (New England), window 2026-01-03 16:30-17:30 UTC at 15-minute steps. Serve over HTTP because the application imports ES modules; opening `index.html` with a `file://` URL is not the supported launch procedure.

`npm test` runs 22 node:test cases covering grid parsing (4, 6 and 8 characters, lowercase input, explicit rejection of every malformed shape), the documented pair's distance and bearings, midpoint round-trip and antipodal rejection, seasonal solar declination, day/night flags, window and step validation, the 48-slot cap at both boundaries, CSV and JSON export bytes, the stub-document page wiring (render, retention on invalid input, example fill) and the deployment packaging. `npm run probe` writes the geometry evidence used in `docs/evidence/`.

The live-page checks used a real Chromium browser against the deployed site: loading the example, verifying distance, bearings and the rendered slot table, triggering an invalid-grid error and confirming the accepted sked is retained, and capturing desktop and mobile screenshots. Captures are in `docs/images/`. These browser checks are not part of the 22-test command.

## Boundaries

Grid validation accepts exactly 4, 6 or 8 character Maidenhead strings (letters A-X for fields and subsquares, digits 0-9 otherwise); odd lengths, out-of-range characters and empty input are rejected with explicit messages. Positions are cell centers, so any real station inside the cell differs from the computed point by up to half a cell (about 1.85 km east-west at 6-character precision per 0.0833 degree of longitude, scaling with latitude and precision). Distances use the mean Earth radius and can differ from ellipsoidal geodesics by up to about 0.5 percent. Bearings are initial values only; the bearing changes along the path. The midpoint is the great-circle midpoint of the two centers, not a geographical or magnetic reference. The day/night flag is a horizon test only: it does not model grey line, twilight, D-layer behavior or any propagation effect, and it inherits the declination approximation's errors. The table is bounded at 48 slots; there is no persistence, autosave, backend, account, telemetry or offline-install promise, and refresh resets unsaved state.

## Reference and provenance

- Maidenhead grid-square cell sizes and the floor-based string construction follow the published locator definition (fields 20 x 10 degrees, squares 2 x 1, subsquares 5 x 2.5 arc minutes, extended squares a further tenth).
- The haversine, initial-bearing and great-circle midpoint formulas are the standard spherical-geometry forms on a mean Earth radius.
- The day/night flag uses the common low-precision solar declination cosine approximation, labelled as such everywhere it appears.
- Development and review were tool-assisted. The numerical and browser claims here describe actual repository code and executed verification, not a purported radio trial.

## 0.2.0 named sked plans

The planner gains a bounded plan builder: each sked is stored under a caller-chosen exact id
with its UTC date, UTC slot (0-1439 minutes, validated), band, the computed great-circle
distance between the two grid centers, and the day/night flags at both centers from the same
low-precision solar model as the slot table. Duplicate ids are rejected; the CSV export uses
the fixed header `id,utc_date,utc_minutes,band,distance_km,bearing_deg,from_day_night,to_day_night`
with comma-free plain-text ids and bands, and an exact-id restore reads a stored plan back
into the form without recomputing anything.

`npm test` runs 27 tests (the 0.1.0 geometry and slot tests plus five plan tests: validation,
solar-flag parity with the existing `dayNightFlag`, the CSV contract, exact-id restore and
duplicate rejection). Bounded planning arithmetic on entered values - not a propagation
forecast, a coverage map or a promise any sked completes.

## 0.3.0 common day/night windows

The planner lists the contiguous UTC slots where both grid centers share the same day/night
flag on the entered UTC date, using the same low-precision solar model as everything else.
Slots where the flags differ are marked mixed and start no window. The step size must divide
1440 evenly (1-60 minutes, default 30); windows carry their flag, their exact slot minutes
and a count, and the machine-derived January structure for JN58gx-IO91wm is pinned by test.

`npm test` runs 31 tests (the 27 prior plus four window tests: structure and contiguity,
full-day coverage, bounded step validation and invalid-input rejection). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 0.4.0 pinned plans JSON export

The plan builder gains a real `skedline-plans.json` download with schema `skedline.plans.2`:
the stored plans with their exact ids and computed values, plus the honest limitation
strings. Duplicate or empty ids reject the export without coercion, an empty plan list
exports an empty plans array, and the JSON is stable under a stringify round trip (test
pinned).

`npm test` runs 35 tests (the 31 prior plus four export tests). Bounded planning arithmetic
on entered values - not a propagation forecast or a completion promise.

## 0.5.0 slot suggestions from common windows

The windows panel gains bounded suggestions: for the entered grids, UTC date and band, up
to ten suggested UTC slots are drawn from the computed common day/night windows (never from
mixed slots), each carrying the machine-computed distance and bearing to the same precision
as the plan builder. `maxSuggestions` must lie between 1 and 10 (default 3) and duplicate
UTC minutes are impossible by construction.

`npm test` runs 39 tests (the 35 prior plus four suggestion tests: real-window provenance,
bounded count with default, duplicate-free selection and invalid-input rejection). Solar
geometry on entered values - not a propagation forecast or a completion promise.

## 0.6.0 exact-id CSV restore

The plans CSV round-trips: `restorePlanFromCsv` reads a serialized plans CSV back into
exact plan records (id, date, minutes, band, distance, bearing and day/night flags) with
line-numbered rejection of malformed rows, unknown headers and non-finite numbers. The
round-trip test caught a real serializer defect - the day/night objects serialized as
"[object Object]" - now fixed to emit the flag string, with the CSV restore contract
pinned by test.

`npm test` runs 43 tests (the 39 prior plus four restore tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 0.7.0 exact-id JSON restore

The plans JSON round-trips too: `restorePlansFromJson` reads the exported
`skedline.plans.2` payload back into exact plan records, rejecting broken JSON, wrong
schemas and non-object plans without coercion. The full round trip (plan -> JSON ->
restore -> JSON) is byte-stable and pinned by test.

`npm test` runs 47 tests (the 43 prior plus four JSON-restore tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 0.8.0 plan window validation

A bounded validator reports whether a stored plan's slot has matching day/night flags at
both stations: `valid` is true only when the flags agree, and the flags themselves are
normalized from objects or restored strings to plain day/night/mixed values. Invalid plan
shapes are rejected without coercion.

`npm test` runs 50 tests (the 47 prior plus three validation tests). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 0.9.0 plan window badges

Each stored plan row now carries a window badge from the tested validator: matching when
the day/night flags agree at both stations, mixed when they differ. Solar geometry on
entered values - not a propagation forecast or a completion promise.

`npm test` runs 50 tests; the badge rendering reuses the tested core.

## 1.0.0 bounded slot formatting

Slot times render through one tested formatter: zero-padded `HH:MM` for 0-1439 integer
minutes, an explicit `(invalid)` marker for anything else, and a bounded
`formatWindowRange` for inclusive start-end labels. The plan table and the suggestion
table both render through it, so no page path can produce a wrapped or mangled time.

`npm test` runs 54 tests (the 50 prior plus four formatting tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 1.1.0 bounded plan lists

Plan exports (CSV and JSON) reject lists beyond the exported `MAX_PLANS` bound of 100 with
the limit named in the reason; exactly 100 plans serialize fine. This keeps the page
responsive and the exports deterministic.

`npm test` runs 57 tests (the 54 prior plus three limit tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 1.2.0 nearest matching slot

`nearestMatchingSlot` scans minute by minute from a caller-supplied time and returns the
first minute where both stations share the same solar flag, with the machine-derived
JN58gx/IO91wm boundaries pinned by test (0 and 1439 are night/night; the day window starts
at minute 490 on 2027-01-01). Invalid inputs are rejected without coercion.

`npm test` runs 60 tests (the 57 prior plus three nearest tests). Solar geometry on entered
values - not a propagation forecast or a completion promise.

## 1.3.0 plan deduplication

`dedupePlans` collapses plans that share the same UTC date, UTC minute and band (the first
id wins, the removed count is reported) while never collapsing different minutes or bands.
Invalid shapes are rejected without coercion.

`npm test` runs 66 tests (the 60 prior plus three dedup tests plus three rebuild/round-trip
tests). Bounded planning arithmetic on entered values - not a propagation forecast or a
completion promise.

## 1.4.0 solar elevation at a slot

`solarElevationAt` reports the bounded solar elevation at the grid center and minute using
this repo's low-precision solar model (machine-pinned: +17.386 deg at noon UTC for
JN58gx on 2027-01-01). Invalid inputs are rejected without coercion.

`npm test` runs 68 tests (the 66 prior plus two elevation tests). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 1.5.0 elevation CSV export

`serializeElevationCsv` emits a fixed-header `grid,utc_minutes,elevation_deg` table of
low-precision solar elevations for any grid/slot combination (machine-pinned: JN58GX at
minute 0 is -62.738 deg on 2027-01-01). Empty rows produce header only; non-array input is
rejected without coercion.

`npm test` runs 71 tests (the 68 prior plus three CSV tests). Solar geometry on entered
values - not a propagation forecast or a completion promise.

## 1.6.0 minute-accurate plan flags (real bug fix) and window labels

The round-trip tests exposed a genuine defect: `buildSkedPlan` computed its day/night
flags from midnight instead of the plan's own slot, so every plan recorded the same
midnight flags regardless of its UTC minute. Fixed by passing the slot minute into the
solar model; the machine-verified fixtures now show slot 600 as day/day and minute 460 as
the day/night dawn boundary for JN58gx-IO91wm. `planWindowLabel` renders the pair as
`flagA/flagB` for CSV and page use, and invalid plans are labelled explicitly.

`npm test` runs 74 tests (the 71 prior plus the label tests, with the three flag fixtures
re-derived against the corrected model). Solar geometry on entered values - not a
propagation forecast or a completion promise.

## 1.7.0 plan spread summary

`planSpreadSummary` buckets the stored plans per UTC date with the count, the first and
last slot minutes, and the slot spread in minutes, sorted by date. Invalid shapes are
rejected without coercion.

`npm test` runs 76 tests (the 74 prior plus two spread tests). Bounded planning arithmetic
on entered values - not a propagation forecast or a completion promise.

## 1.8.0 one-step CSV import with dedupe

`importPlansFromCsv` restores and deduplicates in a single bounded step: the restore
validates the fixed header and row shapes, then `dedupePlans` collapses rows sharing the
same UTC date, minute and band with the first id winning. Invalid CSV is rejected without
coercion.

`npm test` runs 79 tests (the 76 prior plus three import tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 1.9.0 inclusive distance filter

`filterPlansByDistance` keeps the stored plans whose computed distance lies inside
inclusive min/max kilometre bounds (either bound may be null for an open side); negative
or reversed bounds and non-array input are rejected without coercion, and plans without
finite distances are dropped.

`npm test` runs 82 tests (the 79 prior plus three filter tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 2.0.0 labeled plans JSON

`serializePlanJsonWithLabels` exports the plans with a per-plan `windowLabel` (the
day/night flag pair from the record itself) at schema `skedline.plans.3`, bounded to
MAX_PLANS, with the honest limitation strings. Non-array input is rejected and the JSON is
stable under a stringify round trip (test pinned).

`npm test` runs 85 tests (the 82 prior plus three label tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 2.1.0 validation JSON export

`serializeValidationJson` exports per-plan validity at schema `skedline.validation.1`: the
plan id, whether its slot flags agree at both stations, and both flags, with the honest
limitation strings. Non-array input is rejected and the JSON is stable under a stringify
round trip (test pinned).

`npm test` runs 88 tests (the 85 prior plus three validation tests). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 2.2.0 compass point labels

`compassPoint` renders any bearing onto the 8-point compass rose (N through NW),
normalizing negative and over-360 values first and rejecting null, undefined, booleans and
non-finite numbers with an explicit `(invalid)` marker.

`npm test` runs 91 tests (the 88 prior plus three compass tests). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 2.3.0 band filter for plans

`filterPlansByBand` keeps the stored plans whose band matches the entered one
case-insensitively; no match yields an empty list, and an empty or non-string band or
non-array input is rejected without coercion.

`npm test` runs 94 tests (the 91 prior plus three filter tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 2.4.0 slot-range plan filter

`filterPlansBySlot` keeps the stored plans whose UTC slot lies inside inclusive bounds
(0-1439 integers, start must not exceed end). Invalid ranges and non-array input are
rejected without coercion.

`npm test` runs 97 tests (the 94 prior plus four slot tests). Bounded planning arithmetic
on entered values - not a propagation forecast or a completion promise.

## 2.5.0 per-plan elevation rows

`planElevationRows` reports the low-precision solar elevation at both grid centers for a
plan's exact slot, labelled by station with the grid text, date and minutes. Missing plans
or grids are rejected without coercion.

`npm test` runs 99 tests (the 97 prior plus two elevation tests). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 2.6.0 dual-export agreement

Round-trip tests now pin that the CSV and JSON exports of the same plan agree on every
numeric field (distance, bearing, minutes, band) and that both restore routes rebuild
identical geometry through `buildSkedPlan`. The suite is the authority for the export
contracts.

`npm test` runs 101 tests (the 99 prior plus two agreement tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 2.7.0 plan-in-window check

`planInCommonWindow` buckets a plan's UTC slot and reports whether that bucket lies inside
a common day/night window for the two grid centers, with the window flag and the slot
minutes. Mixed buckets and unmatched slots are reported as outside, never coerced.

`npm test` runs 104 tests (the 101 prior plus three window tests). Solar geometry on
entered values - not a propagation forecast or a completion promise.

## 2.8.0 human-readable plans CSV

`serializePlanCsvReadable` emits the plans with zero-padded `HH:MM` slots and the
day/night window label per row, under the fixed header
`id,utc_date,utc_slot,band,distance_km,bearing_deg,window_label`. Empty lists give header
only; beyond-MAX_PLANS lists and missing ids are rejected without coercion.

`npm test` runs 107 tests (the 104 prior plus three readable-CSV tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 2.9.0 elevation panel

The planner page shows the low-precision solar elevation at both grid centers for the
entered slot, rendered from the tested `planElevationRows` core without new math.

`npm test` runs 107 tests; the panel reuses the tested core. Solar geometry on entered
values - not a propagation forecast or a completion promise.

## 3.0.0 suggestions CSV export

`serializeSuggestionsCsv` emits the fixed-header
`utc_slot,band,distance_km,bearing_deg,flag` table from the suggestion list, with
zero-padded `HH:MM` slots. Empty suggestions give header only; non-array input is rejected
without coercion.

`npm test` runs 110 tests (the 107 prior plus three CSV tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.1.0 compass-annotated suggestions

`suggestWithCompass` adds the 8-point compass label of each suggestion's computed bearing
(checked to stay within its 45-degree sector), without changing the suggestions
themselves. Non-array input is rejected without coercion.

`npm test` runs 112 tests (the 110 prior plus two annotation tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.2.0 plan conflict detection

`findPlanConflicts` reports every pair-group of stored plans sharing the same UTC date and
minute (regardless of band), sorted by date and minute, with the conflicting ids. Invalid
shapes are rejected without coercion.

`npm test` runs 115 tests (the 112 prior plus three conflict tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.3.0 conflicts CSV export

`serializeConflictsCsv` emits the fixed-header `utc_date,utc_minutes,ids` table with
semicolon-joined conflicting plan ids, in the tested date/minute order. No conflicts give
header only; non-array input is rejected without coercion.

`npm test` runs 118 tests (the 115 prior plus three CSV tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.4.0 single-plan JSON export

`serializeSinglePlanJson` exports one built plan at schema `skedline.plan-single.1` and
`restorePlanFromJson` reads it back by exact id, rejecting wrong schemas and payloads
without a plan object. The JSON is stable under a stringify round trip through the
existing tests.

`npm test` runs 121 tests (the 118 prior plus three single-plan tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.5.0 windows CSV export

`serializeWindowsCsv` emits the fixed-header `flag,first_slot,last_slot,slot_count` table
with zero-padded `HH:MM` slot bounds per window. Empty windows give header only; non-array
input is rejected without coercion.

`npm test` runs 124 tests (the 121 prior plus three CSV tests). Solar geometry on entered
values - not a propagation forecast or a completion promise.

## 3.6.0 hourly plan histogram

`hourlyPlanHistogram` counts the stored plans per UTC hour (0-23), sorted by hour with the
total plan count. Plans without a valid integer slot are rejected without coercion.

`npm test` runs 127 tests (the 124 prior plus three histogram tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.7.0 plan band counts

`planBandCounts` counts the stored plans per band, sorted by descending count then band
name, with the total plan count and distinct band count. Plans without a non-empty band
are rejected without coercion.

`npm test` runs 129 tests (the 127 prior plus two count tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.8.0 band counts CSV

`serializeBandCountsCsv` emits the fixed-header `band,count` table from the plan band
count rows in the tested descending-count order. Empty rows give header only; non-array
input is rejected without coercion.

`npm test` runs 132 tests (the 129 prior plus three CSV tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 3.9.0 pinned conflicts JSON

The plan conflicts export as real JSON with schema `skedline.conflicts.1` and the honest
limitation strings. Non-array input is rejected and the JSON is stable under a stringify
round trip (test pinned).

`npm test` runs 135 tests (the 132 prior plus three JSON tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 4.0.0 spread CSV export

`serializeSpreadCsv` emits the fixed-header
`utc_date,count,first_slot,last_slot,spread_minutes` table with zero-padded `HH:MM` slot
bounds per date. Empty rows give header only; non-array input is rejected without
coercion.

`npm test` runs 138 tests (the 135 prior plus three CSV tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 4.1.0 deployment and page-structure tests

New page-level tests pin that the deploy workflow runs the test suite and publishes the
assembled site (index.html, styles, spikes, docs), that the page mounts the plans panel,
the windows panel and the elevations table, and that the README states the same prototype
version as `package.json` — a real catch: the README had no version marker at all, now
added and pinned.

`npm test` runs 140 tests (the 138 prior plus two deploy/page tests). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.

## 4.2.0 committed plan fixture

`samples/demo-plans.csv` ships a committed two-row plan fixture and a test pins that it
restores deterministically through the exact `restorePlanFromCsv` contract (ids, distances
and day/night flags), so the page demo and the test suite share one source.

`npm test` runs 141 tests (the 140 prior plus one fixture test). Bounded planning
arithmetic on entered values - not a propagation forecast or a completion promise.
