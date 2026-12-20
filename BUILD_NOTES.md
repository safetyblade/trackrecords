# TrackRecords — build notes

Built 21 Dec 2026, on Johno's commission of the same day
(TrackRecords commissioned as the racing plugin; SplitRecord stays
the speedrun plugin; the two are separate products). Built on the
full TrackRecords spec in the plugin foundation specs document
(Google Drive office folder), following the proven pattern of
Arcade Scores and DeckBench: plain HTML, CSS and JavaScript, built
locally first, no build step.

## Spec alignment

- The spec's repo scaffold names a TypeScript PWA on the FightDEX
  and PokeDeck template. This build follows the Arcade Scores and
  DeckBench pattern instead — plain HTML/CSS/JS, PWA shell included
  (manifest, service worker, offline after first load) — which is
  the call both earlier foundations made and the pattern this
  commission specified. Everything the scaffold exists to guarantee
  (offline capable, installable, no account, no server dependency,
  metadata.json, versioned local backup following the personal state
  pattern, docs in the repo) is in place.
- The spec's three reference packs (games, tracks, cars) and one
  personal pack (times) are implemented exactly as specced, each at
  schema version 1, with the field shapes the spec lists.
- The coverage register is generated from the packs by
  `store.coverage()` and never edited by hand; the numbers quoted
  in the README were read from it.
- CARTLINK exposure is adapter version 1, documented in the README:
  reference context with the canonical track mapping, and a times
  summary that exists only in the feed the visitor generates.
- Quality gates: pack schema validation runs in the test suite and
  a malformed pack fails it; time handling is tested against known
  cases (entry, millisecond storage, display formatting across sub
  minute, sub hour, over hour and overnight spans, personal best
  selection, the same track across games comparison); a cross game
  comparison is never presented without the game and car named on
  each time; the site works offline after first load. Build and
  tests were green before the push (15 logic tests, 6 DOM checks).
- Deployment followed on Johno's approval: the repo
  safetyblade/trackrecords was created through the owner's signed
  in GitHub web session (the connector cannot create repositories),
  the build landed as the root commit, and the site is live at
  trackrecords-iota.vercel.app.

## What the seed covers — and what it does not

The packs are a seed, not a census. What is in them is stated
plainly; what is not in them is absent, never guessed.

- **Games (9):** Gran Turismo, Gran Turismo 2, Gran Turismo 4,
  Gran Turismo 7, Mario Kart 64, Mario Kart 8 Deluxe, Forza
  Motorsport (Xbox, 2005), Assetto Corsa, F1 2021. Chosen to carry
  the mechanism the spec is built around — real circuits shared
  across games and eras — with at least two games per shared
  circuit wherever the seed claims sharing.
- **Tracks (26 records):** every track list here is a subset of its
  game's full list. Gran Turismo 7 alone ships more locations than
  the 12 seeded for it; the seed takes the circuits that make the
  canonical mapping real (the shared real circuits first, then each
  game's signature fictional circuits). Per game track counts are
  in the README's coverage register.
- **Cars (51):** a handful of signature cars per game, not a game's
  car list. Classes are recorded only where the game itself states
  one (Gran Turismo 7's Gr. classes, Mario Kart 64's weight
  classes); everywhere else the class is null, including Forza
  Motorsport, whose per car performance classes are not recorded
  rather than guessed.
- **Data complete versus seeded:** the pack *shapes* are complete
  and validated; the pack *contents* are seeded. Nothing in the seed
  is presented as a game's full track or car list.

## Judgement calls, flagged for Johno's eye

- **Grand Valley in Gran Turismo 7.** GT7's circuit is named
  "Grand Valley Highway 1" and is a reimagining of Grand Valley
  Speedway rather than the same layout. It is recorded as a
  presentation of the Grand Valley record — the same circuit
  identity carried across the series, with GT7's own name kept — so
  a player's Grand Valley times line up across all four games. If
  Johno reads Highway 1 as a different circuit, it splits into its
  own record with a one line data edit.
- **Mario Kart 64's cars are its drivers.** The game fields no car
  choice separate from the driver, so the cars pack carries the
  eight drivers with their stated weight classes. Documented in the
  store and the README so the record reads as what it is.
- **Sonoma's period name.** Gran Turismo 4 presents the circuit as
  "Infineon Raceway", its name at the time; the canonical record
  carries its current name, Sonoma Raceway, and the presentation
  keeps the game's own. The same treatment applies at Laguna Seca,
  where each game keeps the name the circuit carried when that game
  shipped.

## Reference bests — built 21 Dec 2026

Johno's earlier direction for the time based plugins was a
reference bests pack: curated known best times with sources beside
the visitor's own bests. The TrackRecords spec did not cover it, so
it was flagged here and in the README rather than silently added.
Johno commissioned it on 21 Dec 2026 ("Yes it needs reference best
pack") and it is built: a fourth reference pack at schema version
1, validated by the same pack discipline, shown labelled Reference
on track pages and in a game view section, and carried in the
CARTLINK feed as its own section with every entry flagged
`"reference": true`. Reference data never enters personal bests,
progression or the feed's times summary, and no cross game
reference best is computed anywhere.

**The sourcing standard.** An entry exists only where a real,
published standard exists for that game, track and car: the game's
own licence or event gold target preferred, a documented staff
ghost next. Sources were read on 21 Dec 2026 and every entry names
its source. Segment tests are not laps and are never recorded as
one. A combination with no documented standard is absent.

**Coverage, as generated by `store.coverage()`:** 16 entries
across 4 games and 14 tracks — Gran Turismo 7: 5 Super Licence
golds (Monza, Laguna Seca, Spa in the wet, Trial Mountain, Deep
Forest); Gran Turismo 4: 5 Super Licence golds (Nürburgring
Nordschleife, Circuit de la Sarthe, Suzuka, Sonoma, Trial
Mountain); Mario Kart 8 Deluxe: 4 staff ghosts at 150cc (Mario
Circuit, N64 Toad's Turnpike, N64 Royal Raceway, N64 Rainbow Road);
Mario Kart 64: 2 staff ghosts (Luigi Raceway, Royal Raceway). Seven
of the 14 tracks are real circuits, and Trial Mountain and Royal
Raceway each carry standards from two games — the shared circuit
mechanism, on the reference side as on the personal side.

**Judgement calls in the pack:**

- **No date on entries.** The original flagging said "a source and
  a date on every entry". A gold target or staff ghost is a
  standing standard, not a time set on a day, so no honest set date
  exists; entries carry label and source, and the sources' access
  date (21 Dec 2026) is recorded here and in each source string.
- **Gran Turismo 7's current targets.** GT7 has readjusted its
  licence targets in game updates (the Gran Turismo Wiki's S-License
  page records the readjustments); the pack carries the current
  targets that page documents.
- **Gran Turismo 4's international versions.** Where the game's
  regional versions set different golds, the pack carries the
  international version and the source strings say so. S-16 is the
  sharp case: the international gold is 7:07.700 in the AMG
  Mercedes 190 E Evolution II; the Japanese version runs a Sauber
  Mercedes C9 at 5:47.510.
- **Mario Kart 64's ghost times, not its unlock thresholds.** The
  pack carries the ghosts' own recorded course times (Luigi
  Raceway 1:48.37, Royal Raceway 2:38.55), taken from the Super
  Mario Wiki's course articles; an older revision of the Mario
  Kart 64 article lists different figures (1:50.54, 2:39.99), and
  the per course articles were taken as governing. The game has
  only three staff ghosts; Mario Raceway's is not usable here
  because the pack does not present that track.
- **Mario Kart 8 Deluxe at 150cc.** The game also fields 200cc
  staff ghosts; the pack carries the 150cc set, the game's standard
  time trial class, and the label says 150cc. The ghost's full
  combination (driver, body, tires, glider) is named in each
  source; the car field carries the kart body, on the cars pack's
  terms.
- **What was left out, and why.** Gran Turismo and Gran Turismo 2:
  their licence tests are segment tests and no documented full lap
  gold standard was found in the sources consulted, so they carry
  no entries rather than a segment dressed as a lap. Gran Turismo
  4's S-3 (Special Stage Route 5, Saleen S7, 1:24.500) is a real
  documented gold, but the tracks pack presents that circuit only
  for Gran Turismo and Gran Turismo 2, so it is not a combination
  this site covers and is absent. Gran Turismo 7's Circuit
  Experience one lap attacks were not used: no consolidated gold
  list was found in the sources consulted, and the Super Licence
  already covers the key GT7 circuits honestly. Assetto Corsa,
  Forza Motorsport and F1 2021 have no fixed in game gold standard
  of this kind and carry no entries.

**Tests for the pack:** the logic suite gains five tests (the pack
validates clean; a malformed entry fails on each fault class;
coverage and spot checks including every reference time round
tripping through format and parse; personal bests, progression and
storage proven unaffected by reference data; the feed carrying the
pack flagged and apart from the times summary) and the DOM suite
gains two checks (a reference best rendering labelled, with its
source, on the Laguna Seca track page; the game view's reference
section). Suites stand at 20 logic tests and 8 DOM checks, all
passing.

## What remains

- The repo safetyblade/trackrecords is created and the site is
  live at trackrecords-iota.vercel.app; the Vercel project is
  connected to the repo, so merges to `main` deploy.
- Coverage growth, game by game without schema change: more of each
  seeded game's tracks and cars, then further games — the natural
  next passes are Gran Turismo 3 and 5/6 (deepening the shared real
  circuits), a classic arcade racer (Daytona USA, Sega Rally) for
  the arcade end of the style, and iRacing or rFactor 2 for the PC
  sim end.
- Reference bests growth follows the same sourcing standard: a
  game's own documented golds and ghosts only, as further games
  and tracks are seeded — Gran Turismo 3's and Gran Turismo 5/6's
  licence golds are the natural next pass, and Gran Turismo 7's
  Master Super Licence full lap tests where the sources document
  them.
