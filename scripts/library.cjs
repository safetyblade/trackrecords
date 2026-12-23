const fs = require("node:fs"),
  assert = require("node:assert/strict");
const S = require("../js/store"),
  maps = require("./maps.json"),
  kart = require("./kart.json");
const slugs = fs.readFileSync("scripts/sources.txt", "utf8").trim().split("\n");
const source = (n) => "https://en.wikipedia.org/wiki/" + slugs[n];
const platforms = {
  nes: "NES",
  snes: "SNES",
  md: "Mega Drive",
  gb: "Game Boy",
  gbc: "Game Boy Color",
  gba: "Game Boy Advance",
  n64: "Nintendo 64",
  sms: "Master System",
  psp: "PSP",
  nds: "Nintendo DS",
  gg: "Game Gear",
  atari2600: "Atari 2600",
  psx: "PlayStation",
  fbneo: "FinalBurn Neo",
  mame2003plus: "MAME 2003 Plus",
  pce: "PC Engine",
  lynx: "Atari Lynx",
  atari7800: "Atari 7800",
  scd: "Sega CD",
  ngp: "Neo Geo Pocket",
  ngc: "Neo Geo Pocket Color",
  ws: "WonderSwan",
  wsc: "WonderSwan Color",
  "3ds": "Nintendo 3DS",
  dc: "Dreamcast",
  gc: "GameCube",
  ps2: "PlayStation 2",
  xbox: "Xbox",
  wii: "Wii",
  xbox360: "Xbox 360",
  wiiu: "Wii U",
  ps3: "PlayStation 3",
  vita: "PS Vita",
  arcade: "Arcade",
  pc: "PC",
  ps4: "PlayStation 4",
  switch: "Nintendo Switch",
  xboxone: "Xbox One",
  ps5: "PlayStation 5",
  xs: "Xbox Series X|S",
};
const { GAMES: games, TRACKS: tracks, CARS: cars } = S;
const instruments = [
  "lap",
  "sector",
  "last",
  "best",
  "pb",
  "delta",
  "counter",
  "countdown",
  "fuel",
  "window",
  "strategy",
  "stint",
  "position",
  "map",
  "marker",
  "vehicle",
  "setup",
  "challenge",
  "results",
];
const slug = (x) =>
  x
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
for (const [i, g] of games.entries()) {
  g.year = [1997, 1999, 2004, 2022, 1996, 2017, 2005, 2014, 2021][i];
  g.sources = [source([0, 106, 0, 0, 14, 14, 1, 83, 22][i])];
  g.franchise = [
    "GT",
    "GT",
    "GT",
    "GT",
    "Mario Kart",
    "Mario Kart",
    "Forza Motorsport",
    "Assetto Corsa",
    "F1",
  ][i];
  g.systems = g.platforms.map((p) =>
    Object.keys(platforms).find((k) => platforms[k] === p),
  );
}
const names = {
  "three-seven": "Three Seven Speedway",
  dinosaur: "Dinosaur Canyon",
  seaside: "Seaside Street Galaxy",
  bathurst: "Mount Panorama Circuit",
};
for (const [id, title] of Object.entries({
  desert: "Desert",
  mountain: "Mountain",
  forest: "Forest",
  lake: "Lakeside",
  snow: "Snow",
  riviera: "Riviera",
})) {
  names["src-" + id] = title;
  names["sr2-" + id] = title;
}
function present(g, key, name) {
  let t = tracks.find((t) => t.id === key);
  if (!t) {
    const canonicalName = name || names[key] || maps[key]?.name;
    assert(canonicalName, key);
    tracks.push(
      (t = {
        id: key,
        canonicalName,
        real: !!maps[key] || key === "bathurst",
        presentations: [],
      }),
    );
  }
  if (!t.presentations.some((p) => p.gameId === g.id))
    t.presentations.push({
      gameId: g.id,
      name: name || t.canonicalName,
      layouts: [],
    });
}
function season(g) {
  let list =
    "monza spa-francorchamps suzuka silverstone circuit-de-monaco melbourne barcelona montreal hungaroring interlagos singapore abu-dhabi";
  if (g.year <= 2014) list += " sepang shanghai";
  if (g.year !== 2011) list += " bahrain";
  if (g.year >= 2012) list += " austin";
  if (g.year >= 2014) list += " spielberg";
  if (g.year >= 2021) list += " zandvoort baku mexico imola";
  if (g.year >= 2023) list += " miami las-vegas";
  for (const key of list.split(" ")) present(g, key);
}
season(games[8]);
for (const line of fs
  .readFileSync("scripts/games.psv", "utf8")
  .trim()
  .split("\n")) {
  const [n, franchise, tags, id, title, year, sys, roster = "", vehicles = ""] =
    line.split("|");
  const systems = sys.split(" "),
    styleTags = tags.split(",");
  const g = {
    id,
    title,
    franchise,
    year: +year,
    systems,
    platforms: systems.map((s) => platforms[s]),
    styleTags,
    sources: [source(n)],
  };
  games.push(g);
  if (roster === "season") season(g);
  else
    for (const k of roster.split(",").filter(Boolean)) {
      const custom = /^[A-Z]/.test(k);
      present(g, custom ? id + "-" + slug(k) : k, custom ? k : null);
    }
  for (const name of vehicles.split(";").filter(Boolean))
    cars.push({
      id: "tr-" + id + "-" + slug(name),
      gameId: id,
      name,
      class: null,
    });
}
games.push({
  id: "ctgp-r",
  title: "CTGP Revolution",
  baseGameId: "mkw",
  variant: "Community mod",
  platforms: ["Wii"],
  systems: ["wii"],
  styleTags: ["Kart"],
  franchise: "Mario Kart",
  sources: ["https://www.chadsoft.co.uk/"],
  year: null,
});
for (const [gameId, d] of Object.entries(kart)) {
  const g = games.find((x) => x.id === gameId);
  g.sources.unshift(d.source);
  for (const name of d.courses) {
    let key = gameId + "-" + slug(name);
    if (gameId === "mario-kart-64")
      key =
        {
          "Rainbow Road": "rainbow-road-n64",
          "Luigi Raceway": "luigi-raceway",
          "Toad's Turnpike": "toads-turnpike",
          "Royal Raceway": "royal-raceway",
        }[name] || key;
    if (gameId === "mk8" && name === "Mario Circuit") key = "mario-circuit-mk8";
    present(g, key, name);
    if (gameId === "mk8") present(games[5], key, name);
  }
}
const byId = (id) => games.find((x) => x.id === id);
for (const t of tracks) {
  const map = maps[t.id];
  if (map)
    Object.assign(t, {
      map,
      country: map.country,
      location: map.location,
      meters: map.meters,
      surface: "Asphalt",
    });
  t.type = ["baku", "circuit-de-monaco", "singapore", "las-vegas"].includes(
    t.id,
  )
    ? "Street"
    : t.real
      ? "Circuit"
      : byId(t.presentations[0].gameId).styleTags[0];
  for (const p of t.presentations) {
    p.source = byId(p.gameId).sources[0];
    if (
      p.gameId === "f1-25" &&
      ["silverstone", "zandvoort", "spielberg"].includes(t.id)
    ) {
      p.layouts = ["Standard", "Reverse"];
    }
    p.direction = null;
    p.sectors = null;
    p.corners = [];
  }
}
for (const c of cars) {
  const g = byId(c.gameId);
  c.type =
    g.franchise === "Mario Kart" || g.franchise === "Crash Team Racing"
      ? "Kart / driver"
      : g.franchise === "F1"
        ? "Formula"
        : g.styleTags[0] === "Motorcycle" || c.name.startsWith("Ducati")
          ? "Motorcycle"
          : g.styleTags[0] === "Futuristic"
            ? "Futuristic"
            : g.styleTags[0] === "Rally"
              ? "Rally"
              : "Vehicle";
  Object.assign(c, {
    source: g.sources[0],
    model: c.name,
    generation: null,
    year: null,
    manufacturer: null,
    gameStats: {},
    realSpecs: {},
  });
  const m = c.name.match(
    /^(Toyota|Honda|Mazda|Nissan|Ford|BMW|Subaru|Ferrari|Porsche|McLaren|Mitsubishi|Audi|Suzuki|Yamaha|Lamborghini|Ducati|Bugatti|Renault|Mercedes-Benz|Lexus) (.+)$/,
  );
  if (m) {
    c.manufacturer = m[1];
    c.model = m[2];
  }
}
const guides = {
  GT: "Choose a fixed braking marker at the end of a straight. Repeat the corner in one gear, releasing the brake progressively. Compare exit speed before moving the marker.",
  Kart: "Test a wider entry with an early drift. Keep items and boost use consistent when comparing trials.",
  Formula:
    "Measure one sector at a time. Compare the braking phase and throttle pickup on identical tyres and fuel before changing aero.",
  Rally:
    "Write the hazard before the corner in your stage notes. Practise one sequence at a time and retain a clean run before pushing.",
  Street:
    "Choose a repeatable route. Keep traffic settings and shortcuts in the same record group.",
  Futuristic:
    "Compare two lines through the same boost pads. Count wall contacts separately from lap time.",
  Motorcycle:
    "Set your speed before turn-in. Increase throttle as the bike stands up and measure the following straight.",
  Circuit:
    "Compare three clean laps before changing setup. Vary one setting and compare both the best time and spread.",
  Arcade:
    "Try the same checkpoint with a grip line and a slide. Compare the full split including the exit.",
  Touring:
    "Compare early and late apexes through a linked pair of turns. Prioritise the exit onto the longer straight.",
};
for (const g of games) {
  g.aliases =
    {
      "gran-turismo-7": ["GT7"],
      "gran-turismo-4": ["GT4"],
      gt3: ["GT3"],
      gt5: ["GT5"],
      gt6: ["GT6"],
      mkw: ["MKWii"],
      wo2: ["Wipeout XL"],
      rrpsp: ["Ridge Racers"],
      ctr: ["CTR"],
      fzgx: ["F-Zero GX"],
      nfsmw: ["NFS Most Wanted"],
      nfsu: ["NFS Underground"],
    }[g.id] || [];
  g.editions = g.systems.map((system, i) => ({
    id: g.id + "@" + system,
    system,
    platform: g.platforms[i],
    region: null,
    edition: null,
  }));
  g.tools = instruments;
  g.timing = ["manual", "game", "browser", "cartlink"];
  g.modes = [];
  g.developer =
    g.franchise === "GT"
      ? "Polyphony Digital"
      : g.franchise === "F1"
        ? "Codemasters"
        : null;
  g.publisher = null;
  // Selected credits and modes from the title references, qualified where ports differ.
  const detail = {
    "gran-turismo-2": [
      "Polyphony Digital",
      "Sony Computer Entertainment",
      "Arcade",
      "Simulation",
    ],
    gt5: ["Polyphony Digital", "Sony Computer Entertainment"],
    "assetto-corsa": [
      "Kunos Simulazioni",
      "Kunos Simulazioni (PC), 505 Games (console)",
    ],
    "daytona-usa": ["Sega AM2", "Sega"],
    segarally: ["Sega AM3", "Sega", "Championship", "Time Attack"],
    fh: ["Playground Games", "Microsoft Studios"],
    "f1-23": ["Codemasters", "EA Sports", "F1 World", "Braking Point"],
    "f1-24": ["Codemasters", "EA Sports", "Career"],
    "f1-25": [
      "Codemasters",
      "EA Sports",
      "Grand Prix",
      "Time Trial",
      "Multiplayer",
      "Career",
    ],
    fz: ["Nintendo EAD", "Nintendo", "Grand Prix", "Practice"],
    fzgx: [
      "Amusement Vision",
      "Nintendo",
      "Grand Prix",
      "Time Attack",
      "Story",
    ],
    wo2048: [
      "Studio Liverpool",
      "Sony Computer Entertainment",
      "Time Trial",
      "Speed Lap",
    ],
    dkr: ["Rare", "Rare (N64)"],
    ctr: [
      "Naughty Dog",
      "Sony Computer Entertainment",
      "Adventure",
      "Time Trial",
      "Arcade",
      "Versus",
      "Battle",
    ],
    dirt3: ["Codemasters Southam", "Codemasters", "Career"],
  }[g.id];
  if (detail) [g.developer, g.publisher, ...g.modes] = detail;
  if (g.id === "f1-25")
    g.guide =
      "Treat reverse layouts as new circuits. Rebuild brake references from low speed and log sectors independently. Silverstone, Zandvoort and Spielberg have reverse layouts.";

  g.guide ||=
    guides[g.franchise] ||
    guides[g.styleTags[0]] ||
    guides[g.styleTags[0] === "kart" ? "Kart" : "Circuit"];
  g.trackIds = tracks
    .filter((t) => t.presentations.some((p) => p.gameId === g.id))
    .map((t) => t.id);
  g.carIds = cars.filter((c) => c.gameId === g.id).map((c) => c.id);
  assert(
    g.platforms.every(Boolean) &&
      g.systems.every(Boolean) &&
      !g.sources[0].includes("undefined"),
    g.id,
  );
}
assert.deepEqual(S.validatePacks(games, tracks, cars), []);
assert.deepEqual(
  S.validateReferenceBests(S.REFERENCE_BESTS, games, tracks, cars),
  [],
);
const data = {
  site: "trackrecords",
  version: 1,
  revision: "tr-02",
  games,
  tracks,
  cars,
  referenceBests: S.REFERENCE_BESTS.map((b) => ({
    ...b,
    time: S.formatTime(b.timeMs),
  })),
};
fs.writeFileSync("cartlink/data.json", JSON.stringify(data) + "\n");
fs.writeFileSync("js/library.js", "window.TR=" + JSON.stringify(data) + ";\n");
fs.writeFileSync(
  "cartlink.json",
  JSON.stringify(
    {
      schemaVersion: 1,
      type: "web",
      id: data.site,
      name: "TrackRecords",
      version: "2.0.0",
      entryUrl: "https://trackrecords-iota.vercel.app/cartlink/index.html",
      games: games.map((g) => g.title),
      capabilities: ["search", "pin", "reference"],
      license: "Possibly So. Circuit geometry © Tomislav Bacinger, MIT.",
    },
    null,
    2,
  ),
);
fs.writeFileSync(
  "cartlink-tools.json",
  JSON.stringify(
    {
      schemaVersion: 1,
      provider: data.site,
      capabilities: [
        "lap",
        "sector",
        "counter",
        "countdown",
        "checklist",
        "map",
        "marker",
        "notes",
        "session",
        "pb",
        "delta",
        "instructions",
        "summary",
      ],
      instruments,
      reference: "/cartlink/data.json",
      exchange: "trackrecords.session",
    },
    null,
    2,
  ),
);
const count = (gs) => [
  gs.length,
  gs.reduce((n, g) => n + g.trackIds.length, 0),
  gs.reduce((n, g) => n + g.carIds.length, 0),
];
console.log(count(games), tracks.length, Object.keys(maps).length);
let report =
  "# TrackRecords coverage\n\n" +
  games.length +
  " identified games and variants, " +
  tracks.length +
  " circuits, " +
  count(games)[1] +
  " presentations, " +
  cars.length +
  " game vehicles, " +
  Object.keys(maps).length +
  " real-world diagrams and 16 retained benchmarks. The first 33 systems follow CARTDECK SystemID. Arcade entries do not certify core compatibility. Counts overlap across platforms. All games support manual timing and strategy. Basic means a title with at least one mapped course and vehicle. No full roster, detailed sector guide or physical integration is certified complete. Per-port rules, exact layouts, regions, specifications and missing rosters remain open. Techniques are original discipline drills. Sources cover titles and selected appearances, not every port or statistic.\n";
for (const [label, items, filter] of [
  ["Platform", Object.keys(platforms), (g, k) => g.systems.includes(k)],
  [
    "Franchise",
    [...new Set(games.map((g) => g.franchise))],
    (g, k) => g.franchise === k,
  ],
]) {
  report +=
    "\n|" +
    label +
    "|Games|Presentations|Vehicles|Basic|\n|---|---:|---:|---:|---:|\n";
  for (const k of items) {
    const gs = games.filter((g) => filter(g, k));
    report +=
      "|" +
      [
        (platforms[k] || k).replace("|", "&#124;"),
        ...count(gs),
        gs.filter((g) => g.trackIds.length && g.carIds.length).length,
      ].join("|") +
      "|\n";
  }
}
report +=
  "\n|Game and source|Platforms|Tracks|Vehicles|Diagrams|Benchmarks|\n|---|---|---:|---:|---:|---:|\n";
for (const g of games)
  report +=
    "|[" +
    g.title +
    "](" +
    g.sources[0] +
    ")|" +
    g.systems.join(", ") +
    "|" +
    [
      g.trackIds.length,
      g.carIds.length,
      g.trackIds.filter((k) => maps[k]).length,
      data.referenceBests.filter((b) => b.gameId === g.id).length,
    ].join("|") +
    "|\n";
report +=
  "\n## Evidence and gaps\n\nEvery entry has a discipline drill. Manual tools are available for every game. Diagrams require real geometry. Credits, modes and platform-specific rules remain partial. The diagrams show geographic references and do not establish the layout used in a particular game.\n\n";
for (const t of tracks.filter((t) => t.map))
  report +=
    "* [" +
    t.canonicalName +
    "](" +
    t.map.source +
    ") · " +
    t.map.meters +
    " m\n";
fs.writeFileSync("Coverage.md", report);
