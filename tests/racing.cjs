const assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs");
const {
    games,
    tracks,
    cars,
    referenceBests,
  } = require("../cartlink/data.json"),
  legacy = require("../js/store");
const ctx = vm.createContext({ window: {} });
for (const file of ["library", "store", "timing", "race"])
  vm.runInContext(fs.readFileSync("js/" + file + ".js", "utf8"), ctx);
const S = ctx.window.TrackRecordsStore;
assert.deepEqual(
  JSON.parse(JSON.stringify(ctx.window.TR)),
  require("../cartlink/data.json"),
);
assert.deepEqual(
  [games.length, tracks.length, cars.length, referenceBests.length],
  [170, 255, 322, 16],
);
assert.equal(S.validatePacks(games, tracks, cars).length, 0);
assert.equal(
  S.validateReferenceBests(referenceBests, games, tracks, cars).length,
  0,
);
for (let [before, after] of [
  [legacy.GAMES, games],
  [legacy.TRACKS, tracks],
  [legacy.CARS, cars],
  [legacy.REFERENCE_BESTS, referenceBests],
])
  for (let v of before) assert(after.some((x) => x.id === v.id));
for (let g of games) {
  assert(g.platforms.length && g.sources[0].startsWith("https://"));
  assert.equal(g.editions.length, new Set(g.systems).size);
  for (let k of g.trackIds)
    assert(
      tracks
        .find((t) => t.id === k)
        .presentations.some((p) => p.gameId === g.id),
    );
  for (let k of g.carIds)
    assert.equal(cars.find((v) => v.id === k).gameId, g.id);
}
for (let t of tracks.filter((t) => t.map))
  assert(
    t.real &&
      t.map.line.length > 10 &&
      t.map.line.flat().every((x) => x >= 0 && x <= 1),
  );
assert.deepEqual(
  tracks
    .find((t) => t.id === "silverstone")
    .presentations.find((p) => p.gameId === "f1-25").layouts,
  ["Standard", "Reverse"],
);
console.log(
  "Library schema, legacy IDs, editions, vehicle and circuit relations, maps and reference times passed",
);
let raw = null;
const storage = { getItem: () => raw, setItem: (k, v) => (raw = v) };
let before = legacy.createStore(storage),
  run = {
    gameId: "gran-turismo-7",
    trackId: "monza",
    carId: "gt7-mazda-787b",
    kind: "lap",
    timeMs: 100000,
    date: "2026-01-01",
  };
let original = before.addTime(run),
  backup = before.exportBackup();
delete backup.hub;
raw = JSON.stringify({ schemaVersion: 1, times: [original] });
let db = S.createStore(storage);
assert.equal(db.timeById(original.id).timeMs, 100000);
assert(db.importBackup(backup));
let base = { ...run, method: "manual", platform: "PlayStation 4" };
for (let diff of [
  {},
  { method: "browser" },
  { method: "cartlink" },
  { method: "game" },
  { kind: "practice" },
  { kind: "race", distance: "2 laps" },
  { edition: "rev2" },
  { vehicleClass: "A" },
  { compound: "Soft" },
  { assists: "ABS" },
  { weather: "wet" },
  { platform: "PlayStation 5" },
  { setup: "dry" },
]) {
  let attempt = db.addTime({ ...base, ...diff });
  assert(db.isPersonalBest(attempt));
}
const improve = db.addTime({
  ...base,
  date: "2026-02-01",
  timeMs: 95000,
  sectors: [40000, 55000],
});
assert(db.isPersonalBest(improve));
assert.equal(
  db.progression(base.gameId, base.trackId, null, base.carId, "lap", base)
    .length,
  2,
);
assert.throws(() => db.addTime({ ...base, sectors: [1, 2] }));
assert.throws(() => db.addTime({ ...base, platform: "unlisted" }));
assert.throws(() => db.addTimes([base, { ...base, timeMs: -1 }]));
assert.equal(db.listTimes().length, 15);
let saved = raw;
assert(!db.importBackup({ ...backup, times: [{ ...original, carId: "bad" }] }));
assert.equal(raw, saved);
let renewed = S.createStore(storage);
assert.equal(renewed.listTimes().length, 15);
raw = "bad";
let locked = S.createStore(storage);
assert(locked.locked());
assert.throws(() => locked.addTime(base));
assert.equal(raw, "bad");
console.log(
  "Original v1 record and backup, context-isolated PBs, progression, atomic errors and recovery passed",
);
let now = 1,
  clock = ctx.window.ArcadeTiming.createStopwatch(() => now);
clock.start();
now += 800;
clock.lap();
now += 200;
clock.stop();
now += 10000;
clock.start();
now += 500;
assert.equal(clock.lap().lapTime, 700);
assert.equal(clock.elapsed(), 1500);
assert.equal(ctx.raceFuel(6, 0, 9, 2, 1, 0, 10).add, 4);
assert.equal(ctx.raceFuel(6, 0, 9, 2, 1, 0, 10).range, 4);
assert.equal(ctx.raceFuel(6, 0, 9, 0, 1, 0, 10), null);
assert.equal(ctx.raceFuel(6, 0, 9, 2, 1, 0, 8), null);
console.log(
  "Deterministic clock, splits, paused interval, fuel range, reserve, zero rate and tank limits passed",
);
