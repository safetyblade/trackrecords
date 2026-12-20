# TrackRecords

Your times on every track, in every racing game you play.

A racing game player who sets times in more than one game has no
single place where those times live together: each game keeps its
own, in its own shape, and a time at Laguna Seca in one game sits in
a different world from the same circuit in another. TrackRecords is
that single place. Record a time once — game, track, car, date, and
the conditions that mattered — and see it against your other times
on the same track: in the same game, and across the games that share
a real track, with the game and the car named on every time so the
comparison is honest rather than implied equal.

TrackRecords is a [prestwich.dev](https://prestwich.dev) plugin
foundation: a standalone website first, useful and fun on its own,
which secondarily exposes its data for CARTDECK through CARTLINK
(see below). It follows the foundation spec for the racing game
style, in the same dependency-light static build as the other
foundations: plain HTML, CSS and JavaScript, no build step, no
framework, no account and no server. Manual entry only: no game
integration, no telemetry import, no public leaderboards, and no
claim that times from different games are directly competitive. The
value is your own record, kept properly, across the racing games
you actually play.

## Running it

Open `index.html` in a browser, or serve the folder with any static
host:

```sh
python3 -m http.server 8140 --directory .
# then visit http://127.0.0.1:8140/
```

Served over HTTP it is installable as a PWA and works offline after
the first load (the service worker caches the app shell; your data
lives in localStorage and never leaves the browser).

## What it does

- **Home view** — the coverage register at a glance (games, tracks,
  real circuits, cars, all counted from the packs), every game in
  the pack, the real tracks shared across games, and your latest
  times.
- **Track view** — one circuit, lined up game by game: each game's
  own name for it, its layouts, your personal bests per car in that
  game, your full history there, and — where a game sets its own
  standard on the circuit — that reference best, labelled Reference,
  beside your times. On a real track shared across games this is
  the cross game line up: side by side, never ranked.
- **Game view** — one game: the tracks it presents (under its own
  names for them), the cars in its pack, the reference bests the
  game itself sets, with their sources, and your times in it across
  its tracks.
- **Record a time** — the manual entry form. Game, track, layout
  where the game offers variants, car, lap or full race, the time
  as the game showed it, the date, and optional assists and weather.
  The form previews the stored milliseconds as you type.
- **Your times** — the whole record, newest first, each time badged
  where it is the personal best of its group, with your gap to the
  best shown on the rest.
- **Backup and restore** — your whole record exports as a versioned
  JSON backup and imports back through the same buttons in the
  header.

## Comparison rules

These rules are the foundation's honesty, and the code holds them:

- A time is only ever compared inside its own group: same game,
  same track, same layout, same car, same kind. A lap time never
  competes with a full race time; one car's best never displaces
  another's.
- A personal best is computed from the stored numbers, never stored
  as a flag that could drift. Ties go to the earlier date — the
  first setting of the mark leads.
- A cross game line up is a record, not a ranking. Every time shown
  on a track page names its game and its car, and no cross game
  best is computed anywhere — the CARTLINK summary is grouped by
  game for the same reason.
- A game, track or car that is not in a pack is absent, never
  guessed. A field no source states (a car's class, a time's
  conditions) is null, never filled in.
- Reference bests are the games' own standards — a licence gold
  target, a staff ghost — shown beside your times and never merged
  into them: no personal best is computed from reference data, and
  no cross game reference best exists either. Every reference best
  carries the source that documents it; a combination with no
  documented standard is absent rather than estimated.

## Data model

Schema version 1 throughout. Four reference packs ship with the
site as data in `js/store.js`; the fifth pack, your times, is held
in localStorage under the key `trackrecords:v1` and is exactly what
a backup file contains:

```json
{
  "format": "trackrecords-backup",
  "schemaVersion": 1,
  "exportedAt": "2026-12-21T00:00:00.000Z",
  "times": [ Time ]
}
```

**Game** — `{ "id": string, "title": string, "platforms":
string[], "styleTags": string[] }`.

**Track** — one record per circuit identity:

| Field           | Type         | Meaning |
| --------------- | ------------ | ------- |
| `id`            | string       | Unique id. |
| `canonicalName` | string       | The circuit's own name: for a real circuit, the name the circuit itself carries; for a fictional one, the name its series carries it under. |
| `real`          | boolean      | True for a real circuit, false for a fictional one. |
| `presentations` | Presentation[] | One per game the circuit appears in. |

**Presentation** — `{ "gameId": string, "name": string, "layouts":
string[] }`: how one game presents this circuit — its in game name
and the layout variants it offers. An empty `layouts` list means
the game presents the circuit in a single layout, recorded as
`null` on a time. This is the canonical track mapping: the same
real track in two games is one track record with two presentations,
so it resolves to one identity with both games' names kept.

**Car** — `{ "id": string, "gameId": string, "name": string,
"class": string|null }`. The class is the one the game itself
states (Gran Turismo 7's Gr.1, Gr.3 and Gr.B; Mario Kart 64's
weight classes), or null where the game states none. Kart games:
Mario Kart 64 fields no car choice separate from the driver — the
kart is standard and the driver sets the weight class — so its
entries are the drivers; Mario Kart 8 Deluxe separates the kart
body from the driver, so its entries are kart bodies.

**Reference best** — the games' own benchmark standards, curated
with a source on every entry:

| Field     | Type            | Meaning |
| --------- | --------------- | ------- |
| `id`      | string          | Unique id. |
| `gameId`  | string          | A game in the games pack. |
| `trackId` | string          | A track in the tracks pack, which that game must present. |
| `layout`  | string \| null  | A layout that game offers for that track; null where it offers a single layout — the same rule as a time. |
| `carId`   | string \| null  | A car in the cars pack belonging to that game, where the standard's car is in the pack; otherwise null. |
| `carName` | string \| null  | The standard's car as its source names it, used where `carId` is null; the two are alternatives, never both. |
| `kind`    | `"lap"` \| `"race"` | A licence gold is a lap; a Mario Kart staff ghost is the game's full course time trial distance, a race. |
| `timeMs`  | number          | The standard in whole milliseconds, on the same time rules as a time. |
| `label`   | string          | The standard's name (the licence test, the ghost). |
| `source`  | string          | Where the standard is documented. Every entry carries one; an unsourced benchmark is an estimate, and estimates are not recorded. |

**Time**

| Field       | Type            | Meaning |
| ----------- | --------------- | ------- |
| `id`        | string          | Unique id. |
| `gameId`    | string          | A game in the games pack. |
| `trackId`   | string          | A track in the tracks pack, which that game must present. |
| `layout`    | string \| null  | A layout that game offers for that track; null where it offers a single layout. |
| `carId`     | string          | A car in the cars pack, belonging to that game. |
| `kind`      | `"lap"` \| `"race"` | A single lap, or a full race time. |
| `timeMs`    | number          | The time in whole milliseconds. Always a number, never a formatted string. |
| `date`      | string          | The date the time was set, `YYYY-MM-DD`. |
| `assists`   | string \| null  | The assists in play, where the player recorded them. |
| `weather`   | string \| null  | The conditions, where the player recorded them. |
| `createdAt` | string          | ISO timestamp of the entry. |

**Coverage register** (generated from the packs by
`store.coverage()`, never edited by hand; stated here as the packs
stand on 21 Dec 2026): 9 games, 26 tracks — 14 real circuits and 12
fictional — and 51 cars. Real circuits shared across games: Laguna
Seca in 5 games; the Nürburgring Nordschleife in 4; Spa, Monza,
Suzuka and Silverstone in 3 each; the Circuit de la Sarthe, Brands
Hatch and Fuji Speedway in 2 each. Tracks per game: Gran Turismo 6,
Gran Turismo 2 7, Gran Turismo 4 12, Gran Turismo 7 12, Mario Kart
64 4, Mario Kart 8 Deluxe 4, Forza Motorsport 5, Assetto Corsa 6,
F1 2021 5. The reference bests pack carries 16 entries across 4
games (Gran Turismo 7, Gran Turismo 4, Mario Kart 8 Deluxe, Mario
Kart 64) and 14 tracks, 7 of them real circuits (Monza, Laguna
Seca, Spa, Suzuka, Sonoma, the Circuit de la Sarthe and the
Nürburgring Nordschleife); Trial Mountain and Royal Raceway each
carry standards from two games. Coverage grows game by game
without schema change; see BUILD_NOTES.md for what the seed covers
and what it does not.

## Time entry and the verification standard

Times are stored as whole milliseconds, always; display is derived
from the stored number, never the reverse.

**Entry** accepts the shapes a game shows: `7.250` (seconds with a
fraction of one to three digits — tenths, hundredths or
thousandths), `83` (whole seconds), `1:23.456` (minutes:seconds) and
`2:03:04.5` (hours:minutes:seconds). In the colon shapes the
seconds field must be under 60, and the minutes field under 60 when
hours are present. Anything else — empty, letters, a negative, zero,
four fraction digits — is refused rather than guessed at.

**Display** is derived from the stored milliseconds: under a minute
`7.250`; under an hour `1:23.456`; an hour and over `1:02:03.456`.
Milliseconds are always three digits, floored from the stored
value, never rounded up — a display must not claim time that has
not passed. Hours are never wrapped at 24, so an endurance or
overnight figure of 25 hours reads `25:01:01.000`, as what it is.

**Personal best selection** compares stored numbers inside the
group (game, track, layout, car, kind) under a best-first order —
lowest time, then earliest date, then earliest entry — and the
progression view applies the same order session by session to show
the running best moving. The test suite holds all of this to known
cases, including sub minute, sub hour, over hour and overnight
spans, a tie, layouts that must never meet, and lap and race times
that must never compete.

## CARTLINK exposure

CARTLINK is the shared shape the plugin sites use to expose their
data for CARTDECK. This site's adapter is version 1 (`metadata.json`
names the site, its game style, its pack versions and the adapter
version). The exposure is documented here at foundation stage, even
though CARTDECK development is stopped.

**Context pull.** CARTDECK pulls reference context from the feed:
game, track and car identities and the canonical track mapping —
one track record per circuit with each game's presentation of it —
so a time is always read against the circuit identity it belongs
to, whichever game it was set in.

**Times summary.** Where the visitor exports it, the feed also
carries a summary of the visitor's own times: one row per group
actually run (game, track, layout, kind), with the personal best
per car — each best naming its game, track and car, and the date it
was set — and a count of the times recorded. No cross game best is
computed. The visitor's times are their own record and are not
published by the site by default: the feed exists only when the
visitor opens the CARTLINK feed view in the site or downloads it.

**Reference bests.** The feed carries the reference bests pack in
its own section, apart from the times summary: every entry flagged
`"reference": true`, naming its game, track and car, and carrying
the label of its standard and its source. Reference data is the
games' own standards, never the visitor's data, and no cross game
reference best is computed from it.

**Feed shape** (produced by `js/cartlink.js`, `buildFeed(store)`):

```json
{
  "adapter": "cartlink",
  "adapterVersion": 1,
  "site": "trackrecords",
  "siteVersion": 1,
  "gameStyle": "racing",
  "generatedAt": "2026-12-21T00:00:00.000Z",
  "coverage": { "games": 9, "tracks": 26, "realTracks": 14, "…": "…" },
  "games": [
    { "id": "gran-turismo-7", "title": "Gran Turismo 7",
      "platforms": ["PlayStation 4", "PlayStation 5"],
      "styleTags": ["simulation"], "trackCount": 12, "carCount": 7 }
  ],
  "tracks": [
    { "id": "laguna-seca", "canonicalName": "WeatherTech Raceway Laguna Seca",
      "real": true,
      "presentations": [
        { "gameId": "gran-turismo-2", "name": "Laguna Seca Raceway", "layouts": [] },
        { "gameId": "gran-turismo-7", "name": "WeatherTech Raceway Laguna Seca", "layouts": [] }
      ] }
  ],
  "cars": [
    { "id": "gt7-mazda-787b", "gameId": "gran-turismo-7",
      "name": "Mazda 787B", "class": "Gr.1" }
  ],
  "referenceBests": [
    { "reference": true, "id": "ref-gt7-s7-laguna-seca",
      "gameId": "gran-turismo-7", "trackId": "laguna-seca",
      "layout": null, "carId": null,
      "carName": "Dallara SF19 Super Formula / Honda '19",
      "kind": "lap", "timeMs": 66300, "time": "1:06.300",
      "label": "Super Licence S-7 gold",
      "source": "The game's Super Licence gold target, documented by …" }
  ],
  "timesSummary": [
    { "gameId": "gran-turismo-7", "trackId": "brands-hatch",
      "layout": "Grand Prix", "kind": "lap", "timeCount": 3,
      "personalBests": [
        { "carId": "gt7-mazda-787b", "carName": "Mazda 787B",
          "timeMs": 102350, "time": "1:42.350", "date": "2026-12-19" }
      ] }
  ]
}
```

## Deploying on Vercel

The site is a static root: `index.html` sits at the top of the
folder and every asset is a relative path, so it deploys to Vercel
with no configuration at all — no `vercel.json` is needed or
shipped.

1. Push this folder as (or into) a GitHub repository.
2. In Vercel, import the repository. Framework preset: **Other**.
   Build command: none. Output directory: the repository root.
3. Deploy. Vercel serves the folder as-is over HTTPS, which is also
   what switches on the PWA behaviour (installable, offline shell
   via `sw.js`).

Notes:

- Routing is hash based (`#/track/…`), so no rewrites are required.
- When the app shell changes, bump the cache name in `sw.js`
  (`trackrecords-v2`, v3, …) so returning visitors pick the new
  files up instead of the cached shell.
- A visitor's times are stored in their own browser, so
  redeploying the site never touches anyone's record.
- The site is deployed at
  [trackrecords-iota.vercel.app](https://trackrecords-iota.vercel.app),
  on Johno's approval of 21 Dec 2026; the Vercel project is
  connected to the repository, so merges to `main` deploy.

## Files

| File                 | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| `index.html`         | The page shell: header, backup controls, script tags. |
| `styles.css`         | All presentation.                                   |
| `js/store.js`        | Data layer: the games, tracks, cars and reference bests packs, pack validation, time parsing and formatting, the times store, personal bests and progression, the generated coverage register, backup/restore. Runs in the browser and under Node for tests. |
| `js/cartlink.js`     | The CARTLINK feed builder.                          |
| `js/app.js`          | The interface: home, tracks, track and game views, the record form, your times, the feed view. |
| `metadata.json`      | Site identity, pack versions, CARTLINK adapter version. |
| `manifest.webmanifest`, `sw.js` | Installability and offline shell.        |
| `tests/run-tests.js` | Logic tests (pack schema and the malformed pack gate, time handling, personal bests, progression, cross game line up, backup round trip, feed shape, the reference bests pack and its separation from personal data). |
| `tests/dom-test.js`  | A jsdom pass that drives the real page and the record form, including a reference best rendering labelled on a track page. |
| `BUILD_NOTES.md`     | The seed's scope, its judgement calls, and what remains. |

## Tests

```sh
node tests/run-tests.js
python3 -m http.server 8140 --directory . &
NODE_PATH=<path-to-jsdom>/node_modules node tests/dom-test.js
```

The logic tests cover the cases the spec's quality gates call out:
the shipped packs validate and a malformed pack fails; time entry,
storage in milliseconds and display formatting against known cases
including sub minute, sub hour, over hour and overnight spans;
personal best selection per game, track, layout, car and kind; the
same track across games comparison lining up without ranking; and
the feed carrying the canonical track mapping. The reference bests
pack is held to the same standard: it validates, a malformed entry
fails, its times round trip through format and parse, and personal
bests and the feed's times summary are proven unaffected by
reference data. The DOM pass checks the home register, the track
register, recording a time through the real form (with the layout
picker appearing for a multi layout track), the personal best
landing on the track page, a reference best rendering labelled on
a track page and in its game view section, and the feed view.

## Status

Live. The repository is safetyblade/trackrecords and the site is
deployed at
[trackrecords-iota.vercel.app](https://trackrecords-iota.vercel.app),
on Johno's approval of 21 Dec 2026.

**Reference bests — built 21 Dec 2026.** Johno's earlier direction
for the time based plugins was a reference bests pack: curated
known best times, with sources, sitting beside the visitor's own
bests. The TrackRecords spec as written did not cover it, so it was
flagged here rather than silently added; Johno commissioned it on
21 Dec 2026 ("Yes it needs reference best pack") and it has landed
as a fourth reference pack under schema version 1, with a source on
every entry and nothing presented as a ranking of the visitor
against it. One deviation from the original flagging, recorded
plainly: entries carry no date. A licence gold target or a staff
ghost is a standing standard, not a time set on a day, so there is
no honest date to put on one; the access date of each source is
part of the sourcing record in BUILD_NOTES.md instead.
