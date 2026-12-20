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
- No public deployment and no public claim: held, per the spec,
  until Johno approves.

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

## Flagged addition — reference bests (not built)

Johno's earlier direction for the time based plugins was a
reference bests pack: curated known best times with sources and
dates beside the visitor's own bests. The TrackRecords spec does
not cover it, so it is flagged here and in the README rather than
silently added. It would land as a fourth reference pack, each
entry carrying its source and the date it was set, presented beside
the visitor's best on the same track — never as a ranking of the
visitor against it.

## What remains

- Repo: safetyblade/trackrecords. The local build verified, but
  the repo does not exist yet: the GitHub connector's repository
  creation is refused by the integration (403, resource not
  accessible), so creation goes through the owner's signed in
  GitHub web session — the portfolio's established route — after
  which this build pushes as the root commit in one push (the file
  set is staged in paths.txt beside the build).
- Vercel import is the stated next step, on the Arcade Scores
  pattern (static root, framework preset Other, no build command);
  deployment itself waits on Johno's approval per the spec gate,
  and the account's free daily deployment limit (hit 20 Dec,
  resetting 21 Dec evening) is a further practical reason it is not
  forced tonight.
- Coverage growth, game by game without schema change: more of each
  seeded game's tracks and cars, then further games — the natural
  next passes are Gran Turismo 3 and 5/6 (deepening the shared real
  circuits), a classic arcade racer (Daytona USA, Sega Rally) for
  the arcade end of the style, and iRacing or rFactor 2 for the PC
  sim end.
- The reference bests decision, above, is Johno's.
