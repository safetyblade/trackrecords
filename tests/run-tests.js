/*
 * TrackRecords — logic tests.
 *
 * Run: node tests/run-tests.js
 *
 * Covers the spec's quality gates: the shipped packs validate
 * against the pack schema and a malformed pack fails; time handling
 * (entry parsing, storage in milliseconds, display formatting
 * across sub minute, sub hour, over hour and overnight spans,
 * personal best selection, progression, and the same track across
 * games comparison); backup round trip; and the CARTLINK feed
 * shape, including that no cross game best is ever computed.
 */
"use strict";

const assert = require("node:assert");
const storeModule = require("../js/store.js");
const cartlink = require("../js/cartlink.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("ok - " + name);
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function clone(o) { return JSON.parse(JSON.stringify(o)); }

/* ---- Pack schema ---------------------------------------------------- */

test("the shipped packs validate clean against the pack schema", () => {
  assert.deepStrictEqual(
    storeModule.validatePacks(storeModule.GAMES, storeModule.TRACKS, storeModule.CARS),
    []
  );
});

test("a malformed pack fails validation", () => {
  const games = clone(storeModule.GAMES);
  const tracks = clone(storeModule.TRACKS);
  const cars = clone(storeModule.CARS);
  games.push(clone(games[0])); // duplicate game id
  tracks[0].presentations.push({ gameId: "not-a-game", name: "Nowhere", layouts: [] });
  cars[0].class = 42; // a class is a string or null, never a number
  cars.push({ id: "ghost", gameId: "not-a-game", name: "Ghost", class: null });
  const problems = storeModule.validatePacks(games, tracks, cars);
  assert.ok(problems.length >= 4, "expected at least 4 problems, got: " + problems.join(" "));
  assert.ok(problems.some((p) => p.includes("Duplicate game id")));
  assert.ok(problems.some((p) => p.includes("not in the games pack")));
  assert.ok(problems.some((p) => p.includes("class must be a string or null")));
});

test("pack counts: 9 games, 26 tracks (14 real, 12 fictional), 51 cars", () => {
  const cov = storeModule._coverage();
  assert.strictEqual(cov.games, 9);
  assert.strictEqual(cov.tracks, 26);
  assert.strictEqual(cov.realTracks, 14);
  assert.strictEqual(cov.fictionalTracks, 12);
  assert.strictEqual(cov.cars, 51);
  assert.strictEqual(cov.tracksPerGame["gran-turismo-7"], 12);
  assert.strictEqual(cov.tracksPerGame["gran-turismo"], 6);
  assert.strictEqual(cov.tracksPerGame["f1-2021"], 5);
  assert.strictEqual(cov.carsPerGame["mario-kart-64"], 8);
});

test("the coverage register is generated: Laguna Seca resolves to one track in 5 games", () => {
  const cov = storeModule._coverage();
  const laguna = cov.sharedRealTracks.find((s) => s.trackId === "laguna-seca");
  assert.strictEqual(laguna.gameCount, 5);
  const store = storeModule.createStore(null);
  const games = store.gamesForTrack("laguna-seca").map((g) => g.id).sort();
  assert.deepStrictEqual(games, [
    "assetto-corsa", "forza-motorsport", "gran-turismo-2", "gran-turismo-4", "gran-turismo-7"
  ]);
  // Each game keeps its own name for the circuit.
  assert.strictEqual(store.presentationFor("laguna-seca", "gran-turismo-2").name, "Laguna Seca Raceway");
  assert.strictEqual(store.presentationFor("laguna-seca", "gran-turismo-7").name, "WeatherTech Raceway Laguna Seca");
  assert.strictEqual(store.presentationFor("laguna-seca", "assetto-corsa").name, "Laguna Seca");
});

/* ---- Time handling ---------------------------------------------------- */

test("display formatting across sub minute, sub hour, over hour and overnight spans", () => {
  const f = storeModule.formatTime;
  assert.strictEqual(f(7250), "7.250");           // sub minute
  assert.strictEqual(f(59999), "59.999");         // sub minute, top edge
  assert.strictEqual(f(83456), "1:23.456");       // sub hour
  assert.strictEqual(f(3599999), "59:59.999");    // sub hour, top edge
  assert.strictEqual(f(3723456), "1:02:03.456");  // over hour
  assert.strictEqual(f(86399999), "23:59:59.999");
  // Overnight and beyond: hours are never wrapped at 24.
  assert.strictEqual(f(90061000), "25:01:01.000");
  assert.strictEqual(f(0), "0.000");
});

test("entry parsing reads the shapes a game shows, and refuses the rest", () => {
  const p = storeModule.parseTime;
  assert.strictEqual(p("7.250"), 7250);
  assert.strictEqual(p("7.25"), 7250);       // hundredths
  assert.strictEqual(p("7.5"), 7500);        // tenths
  assert.strictEqual(p("83"), 83000);        // whole seconds
  assert.strictEqual(p("83.5"), 83500);
  assert.strictEqual(p("1:23.456"), 83456);
  assert.strictEqual(p("1:23"), 83000);
  assert.strictEqual(p("2:03:04.5"), 7384500);
  assert.strictEqual(p(" 1:23.456 "), 83456);
  assert.strictEqual(p("1:75.000"), null);   // seconds field over 59
  assert.strictEqual(p("1:2:3:4"), null);
  assert.strictEqual(p("1.2345"), null);     // four fraction digits
  assert.strictEqual(p("abc"), null);
  assert.strictEqual(p(""), null);
  assert.strictEqual(p("0"), null);          // a time of zero is not a time
  assert.strictEqual(p("0.000"), null);
  assert.strictEqual(p("-5"), null);
  assert.strictEqual(p(null), null);
});

test("format and parse round trip on known cases", () => {
  for (const ms of [7250, 59999, 83456, 3599999, 3723456, 90061000, 1000, 61001]) {
    assert.strictEqual(storeModule.parseTime(storeModule.formatTime(ms)), ms, "round trip " + ms);
  }
});

test("deltas are signed and formatted as times", () => {
  const d = storeModule.formatDelta;
  assert.strictEqual(d(1234), "+1.234");
  assert.strictEqual(d(-85), "-0.085");
  assert.strictEqual(d(0), "0.000");
  assert.strictEqual(d(83456), "+1:23.456");
});

/* ---- Personal bests, progression, comparisons ------------------------- */

function lagunaTime(store, gameId, carId, timeMs, date, extra) {
  return store.addTime(Object.assign({
    gameId, trackId: "laguna-seca", layout: null, carId,
    kind: "lap", timeMs, date, assists: null, weather: null
  }, extra || {}));
}

test("personal best selection is per game, track, car and kind, computed from stored numbers", () => {
  const store = storeModule.createStore(memoryStorage());
  const slow = lagunaTime(store, "gran-turismo-7", "gt7-mazda-787b", 95000, "2026-12-01");
  const fast = lagunaTime(store, "gran-turismo-7", "gt7-mazda-787b", 93456, "2026-12-05");
  lagunaTime(store, "gran-turismo-7", "gt7-mazda-787b", 94000, "2026-12-03");
  assert.strictEqual(store.isPersonalBest(fast), true);
  assert.strictEqual(store.isPersonalBest(slow), false);
  assert.strictEqual(
    store.personalBest("gran-turismo-7", "laguna-seca", null, "gt7-mazda-787b", "lap").id,
    fast.id
  );
  // A race time never competes with a lap time.
  const race = lagunaTime(store, "gran-turismo-7", "gt7-mazda-787b", 900000, "2026-12-06", { kind: "race" });
  assert.strictEqual(store.isPersonalBest(race), true);
  // Another car's slower time is its own best, not displaced by the 787B.
  const other = lagunaTime(store, "gran-turismo-7", "gt7-toyota-gr-supra-rz", 99000, "2026-12-06");
  assert.strictEqual(store.isPersonalBest(other), true);
  // A tie goes to the earlier date: the first setting of the mark leads.
  const tie = lagunaTime(store, "gran-turismo-7", "gt7-mazda-787b", 93456, "2026-12-07");
  assert.strictEqual(store.isPersonalBest(tie), false);
  assert.strictEqual(store.isPersonalBest(store.timeById(fast.id)), true);
});

test("layouts separate the groups: Brands Hatch Grand Prix never meets Indy", () => {
  const store = storeModule.createStore(memoryStorage());
  const gp = store.addTime({
    gameId: "gran-turismo-7", trackId: "brands-hatch", layout: "Grand Prix",
    carId: "gt7-porsche-911-rsr", kind: "lap", timeMs: 102350, date: "2026-12-10"
  });
  const indy = store.addTime({
    gameId: "gran-turismo-7", trackId: "brands-hatch", layout: "Indy",
    carId: "gt7-porsche-911-rsr", kind: "lap", timeMs: 48320, date: "2026-12-10"
  });
  assert.strictEqual(store.isPersonalBest(gp), true);
  assert.strictEqual(store.isPersonalBest(indy), true);
  assert.strictEqual(
    store.personalBest("gran-turismo-7", "brands-hatch", "Indy", "gt7-porsche-911-rsr", "lap").id,
    indy.id
  );
});

test("progression shows the best moving session by session", () => {
  const store = storeModule.createStore(memoryStorage());
  lagunaTime(store, "gran-turismo-4", "gt4-ford-gt", 100000, "2026-11-01");
  lagunaTime(store, "gran-turismo-4", "gt4-ford-gt", 101000, "2026-11-08");
  lagunaTime(store, "gran-turismo-4", "gt4-ford-gt", 98500, "2026-11-15");
  const prog = store.progression("gran-turismo-4", "laguna-seca", null, "gt4-ford-gt", "lap");
  assert.deepStrictEqual(prog.map((e) => e.runningBestMs), [100000, 100000, 98500]);
  assert.deepStrictEqual(prog.map((e) => e.isNewBest), [true, false, true]);
});

test("the same track across games lines up without ever ranking across games", () => {
  const store = storeModule.createStore(memoryStorage());
  lagunaTime(store, "gran-turismo-2", "gt2-nissan-skyline-gtr-r34", 88000, "2026-10-01");
  lagunaTime(store, "gran-turismo-7", "gt7-mazda-787b", 93456, "2026-12-05");
  lagunaTime(store, "assetto-corsa", "ac-mclaren-p1", 91000, "2026-11-20");
  const all = store.listTimes({ trackId: "laguna-seca" });
  assert.strictEqual(all.length, 3);
  // Each game's best is its own; there is no cross game best to ask for.
  assert.strictEqual(store.personalBest("gran-turismo-2", "laguna-seca", null, "gt2-nissan-skyline-gtr-r34", "lap").timeMs, 88000);
  assert.strictEqual(store.personalBest("assetto-corsa", "laguna-seca", null, "ac-mclaren-p1", "lap").timeMs, 91000);
  // The feed summary keeps the games apart and names the car on each best.
  const feed = cartlink.buildFeed(store, new Date("2026-12-20T00:00:00.000Z"));
  const rows = feed.timesSummary.filter((r) => r.trackId === "laguna-seca");
  assert.strictEqual(rows.length, 3);
  assert.deepStrictEqual(rows.map((r) => r.gameId).sort(),
    ["assetto-corsa", "gran-turismo-2", "gran-turismo-7"]);
  for (const row of rows) {
    assert.strictEqual(row.personalBests.length, 1);
    assert.ok(row.personalBests[0].carName, "each best names its car");
    assert.ok(!("bestMs" in row) && !("overallBest" in row), "no cross game best field exists");
  }
});

test("entry validation refuses what the packs cannot support", () => {
  const store = storeModule.createStore(memoryStorage());
  const base = {
    gameId: "gran-turismo-7", trackId: "laguna-seca", layout: null,
    carId: "gt7-mazda-787b", kind: "lap", timeMs: 93456, date: "2026-12-05"
  };
  assert.throws(() => store.addTime(Object.assign({}, base, { carId: "gt4-ford-gt" })),
    /does not belong/);
  assert.throws(() => store.addTime(Object.assign({}, base, { layout: "Indy" })),
    /single layout/);
  assert.throws(() => store.addTime(Object.assign({}, base, {
    trackId: "brands-hatch", layout: null
  })), /not one this game offers/);
  assert.throws(() => store.addTime(Object.assign({}, base, { timeMs: 93456.5 })),
    /whole number/);
  assert.throws(() => store.addTime(Object.assign({}, base, { trackId: "monaco" })),
    /not in the tracks pack/);
  assert.throws(() => store.addTime(Object.assign({}, base, { date: "2026-02-30" })),
    /YYYY-MM-DD/);
  assert.strictEqual(store.listTimes().length, 0);
});

/* ---- Storage and backup ------------------------------------------------ */

test("times persist through storage and the backup round trips", () => {
  const storage = memoryStorage();
  const a = storeModule.createStore(storage);
  const t = lagunaTime(a, "gran-turismo-7", "gt7-mazda-787b", 93456, "2026-12-05",
    { assists: "ABS on", weather: "dry" });
  const reopened = storeModule.createStore(storage);
  assert.strictEqual(reopened.listTimes().length, 1);
  assert.strictEqual(reopened.timeById(t.id).assists, "ABS on");

  const backup = a.exportBackup(new Date("2026-12-20T00:00:00.000Z"));
  assert.strictEqual(backup.format, "trackrecords-backup");
  const b = storeModule.createStore(memoryStorage());
  assert.strictEqual(b.importBackup(backup), true);
  assert.strictEqual(b.listTimes().length, 1);
  assert.strictEqual(b.timeById(t.id).timeMs, 93456);

  assert.strictEqual(b.importBackup({ format: "deckbench-backup" }), false);
  const orphan = clone(backup);
  orphan.times[0].trackId = "not-a-track";
  assert.strictEqual(b.importBackup(orphan), false);
  const fractional = clone(backup);
  fractional.times[0].timeMs = 93456.5;
  assert.strictEqual(b.importBackup(fractional), false);
});

/* ---- CARTLINK feed ------------------------------------------------------ */

test("feed carries the packs with the canonical track mapping and the coverage register", () => {
  const store = storeModule.createStore(memoryStorage());
  const feed = cartlink.buildFeed(store, new Date("2026-12-20T00:00:00.000Z"));
  assert.strictEqual(feed.adapter, "cartlink");
  assert.strictEqual(feed.adapterVersion, 1);
  assert.strictEqual(feed.site, "trackrecords");
  assert.strictEqual(feed.gameStyle, "racing");
  assert.strictEqual(feed.games.length, 9);
  assert.strictEqual(feed.tracks.length, 26);
  assert.strictEqual(feed.cars.length, 51);
  const laguna = feed.tracks.find((t) => t.id === "laguna-seca");
  assert.strictEqual(laguna.real, true);
  assert.strictEqual(laguna.presentations.length, 5);
  assert.deepStrictEqual(feed.timesSummary, []);
  const gt7 = feed.games.find((g) => g.id === "gran-turismo-7");
  assert.strictEqual(gt7.trackCount, 12);
  assert.strictEqual(gt7.carCount, 7);
});

console.log("\n" + passed + " tests passed");
