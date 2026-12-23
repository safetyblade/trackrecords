# TrackRecords by Possibly So

Search racing games, circuits and vehicles. Keep race notes, plan pit stops and record lap or stage times on the device. The website works independently of CARTDECK. All game and timing input is manual. Nothing reads emulator telemetry.

## Local build and checks

Run on Node 22 with Chromium at `/usr/bin/chromium`.

```sh
npm ci
node scripts/library.cjs
npm test
npm run build
python3 -m http.server 8150 --directory dist
```

In another terminal run `npm run browser`. The suite exercises the built site, offline cache, installation through Chromium DevTools, file exchange, desktop, tablet and phone layouts. Screenshots default to dist for testing. Set OUT to a directory with a trailing slash to keep test artifacts outside the build.

Vercel builds a static dist directory. Hash routes need no rewrite. Try `/#/game/gran-turismo-7`, `/#/track/monza`, `/#/engine/gran-turismo-7/monza/gt7-mazda-787b` or `/#/times`. Let the service worker install on the first visit over HTTPS or localhost before going offline.

## Data and attribution

[Coverage and sources](Coverage.md) lists game, platform, franchise, diagram and benchmark coverage. The register counts selected appearances, often a subset of a roster. Game release years refer to the original title. Use the platform, edition and event fields to distinguish ports and rule sets. A real-world outline does not verify an in-game course or its direction, sector boundaries or corner positions. The red segment highlights the beginning of the geometry. The dot is an approximate reference. Add your own notes against a specific selection.

The build starts with the original packs in js/store.js. scripts/games.psv refers to zero-based title sources in scripts/sources.txt. scripts/kart.json contains course names and sources. Regenerate the normalised polylines using scripts/maps.py with a local checkout of [f1-circuits](https://github.com/bacinger/f1-circuits/tree/fda4a2f74728fa033c81ba8d3b628966a4a095d2) at that commit. See the [MIT notice](cartlink/geometry-license.txt). Local fonts include their licences in art. The original manual-only build is documented in [Foundation](docs/Foundation.md).

## Timing and comparison

The shared Arcade Scores clock uses timestamp differences. Device clock changes can affect browser times. Mark each sector and press Lap to end each lap or stage, including the final one. Finish commits marked laps together. Reset discards the active attempt. The countdown is independent. Race position, fuel added, stop completion, tyre changes and challenges require player input. Fuel range rounds down after deducting the reserve and assumes a constant rate. Required fuel includes the reserve. Estimated loss equals the number of planned stops times the entered loss per stop.

A best requires the same game, platform, edition, event, course, layout, vehicle, class, method, record type, setup, assists, weather, tyres, custom names and distance. Unknown legacy conditions remain separate from newly identified runs. Input for sector durations must sum to the total. Time Trials accepts game or manual times and whole races with explicit distance. Training uses its own practice type. Reference targets never participate.

## Backup and CARTLINK

The original trackrecords:v1 key and schema remain readable. An optional hub stores preferences and sessions. Export a full backup before replacing local data. A malformed store is locked and can be exported raw. Work in one tab at a time. The older app cannot interpret new record types.

For CARTLINK, open a game, track or vehicle in the search workspace, check the circuit, platform, layout and vehicle, and select Pin Race Engineer. Choose instruments in the native panel. Enable Results for file exchange. On the website use the CARTLINK section beneath the selected session. Use the identical selection on both sides. The browser and Android have independent storage.

The trackrecords.session v1 envelope contains the selection, catalogue references when available, settings, times with sector durations in milliseconds, derived personal bests, setups, markers, stints and challenges. File imports merge unseen IDs, keep existing rows on ID conflicts, update shared settings and derive bests from the records. Catalogue references never overwrite the bundled library. The native importer accepts documents under 2 MB and up to 128 points. Active clocks and dashboard visibility stay local. The original personal summary remains available on the Feed route. Public cartlink.json, cartlink-tools.json and cartlink/data.json contain no player data.
