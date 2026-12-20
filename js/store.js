/*
 * TrackRecords — data layer.
 *
 * TrackRecords is the foundation site for the racing game style:
 * racing games across titles, platforms and eras, from arcade racers
 * to sim racers to kart racers. It holds two kinds of data:
 *
 *   1. The reference packs — shipped with the site, each under schema
 *      version 1:
 *        games pack  { id, title, platforms, styleTags }
 *        tracks pack { id, canonicalName, real, presentations }
 *          a presentation is { gameId, name, layouts }: how one game
 *          presents this circuit — its in game name and the layout
 *          variants it offers (an empty layouts list means the game
 *          presents the circuit in a single layout, recorded as null
 *          on a time). A real circuit that appears in several games
 *          is ONE track record with several presentations, so the
 *          same real track in two games resolves to one identity.
 *        cars pack   { id, gameId, name, class }
 *          class is the class the game itself states, or null where
 *          the game states none. A field no source states is null,
 *          never guessed.
 *   2. The visitor's personal times pack — held locally in the
 *      browser (localStorage, key "trackrecords:v1") and exportable
 *      as a versioned JSON backup:
 *        time { id, gameId, trackId, layout, carId, kind, timeMs,
 *               date, assists, weather, createdAt }
 *      kind is "lap" or "race". timeMs is the stored value, always a
 *      number of milliseconds, never a formatted string, so personal
 *      bests and comparisons are computed, not parsed. assists and
 *      weather are the conditions the player chose to record, or
 *      null when they recorded none.
 *
 * A game, track or car that is not in a pack is absent, never
 * guessed. Personal bests are computed per game, track, layout, car
 * and kind: a lap time never competes with a race time, and one car's
 * best never displaces another's.
 *
 * Runs in the browser and under Node for the tests, the same way the
 * other foundation sites' stores do.
 */
(function (global) {
  "use strict";

  var SCHEMA_VERSION = 1;
  var STORAGE_KEY = "trackrecords:v1";
  var BACKUP_FORMAT = "trackrecords-backup";

  /* ------------------------------------------------------------------
   * Games pack — schema version 1.
   *   id         unique id
   *   title      the game's title
   *   platforms  the platforms this release sits on
   *   styleTags  the racing styles it belongs to
   * ------------------------------------------------------------------ */
  var GAMES = [
    { id: "gran-turismo", title: "Gran Turismo", platforms: ["PlayStation"], styleTags: ["simulation"] },
    { id: "gran-turismo-2", title: "Gran Turismo 2", platforms: ["PlayStation"], styleTags: ["simulation"] },
    { id: "gran-turismo-4", title: "Gran Turismo 4", platforms: ["PlayStation 2"], styleTags: ["simulation"] },
    { id: "gran-turismo-7", title: "Gran Turismo 7", platforms: ["PlayStation 4", "PlayStation 5"], styleTags: ["simulation"] },
    { id: "mario-kart-64", title: "Mario Kart 64", platforms: ["Nintendo 64"], styleTags: ["kart"] },
    { id: "mario-kart-8-deluxe", title: "Mario Kart 8 Deluxe", platforms: ["Nintendo Switch"], styleTags: ["kart"] },
    { id: "forza-motorsport", title: "Forza Motorsport", platforms: ["Xbox"], styleTags: ["simulation"] },
    { id: "assetto-corsa", title: "Assetto Corsa", platforms: ["PC", "PlayStation 4", "Xbox One"], styleTags: ["simulation"] },
    { id: "f1-2021", title: "F1 2021", platforms: ["PC", "PlayStation 4", "PlayStation 5", "Xbox One", "Xbox Series X|S"], styleTags: ["simulation", "open-wheel"] }
  ];

  /* ------------------------------------------------------------------
   * Tracks pack — schema version 1.
   *   id             unique id
   *   canonicalName  the circuit's own name: for a real circuit, the
   *                  name the circuit itself carries; for a fictional
   *                  circuit, the name the series carries it under
   *   real           true for a real circuit, false for a fictional one
   *   presentations  one per game the circuit appears in:
   *     gameId   a game in the games pack
   *     name     the track's name in that game
   *     layouts  the layout variants that game offers; empty means a
   *              single layout, recorded as null on a time
   * ------------------------------------------------------------------ */
  var TRACKS = [
    /* ---- Real circuits shared across games ------------------------ */
    {
      id: "laguna-seca", canonicalName: "WeatherTech Raceway Laguna Seca", real: true,
      presentations: [
        { gameId: "gran-turismo-2", name: "Laguna Seca Raceway", layouts: [] },
        { gameId: "gran-turismo-4", name: "Mazda Raceway Laguna Seca", layouts: [] },
        { gameId: "gran-turismo-7", name: "WeatherTech Raceway Laguna Seca", layouts: [] },
        { gameId: "forza-motorsport", name: "Mazda Raceway Laguna Seca", layouts: [] },
        { gameId: "assetto-corsa", name: "Laguna Seca", layouts: [] }
      ]
    },
    {
      id: "nurburgring-nordschleife", canonicalName: "Nürburgring Nordschleife", real: true,
      presentations: [
        { gameId: "gran-turismo-4", name: "Nürburgring Nordschleife", layouts: [] },
        { gameId: "gran-turismo-7", name: "Nürburgring Nordschleife", layouts: [] },
        { gameId: "forza-motorsport", name: "Nürburgring Nordschleife", layouts: [] },
        { gameId: "assetto-corsa", name: "Nordschleife", layouts: ["Nordschleife", "Endurance", "Touristenfahrten"] }
      ]
    },
    {
      id: "spa-francorchamps", canonicalName: "Circuit de Spa-Francorchamps", real: true,
      presentations: [
        { gameId: "gran-turismo-7", name: "Circuit de Spa-Francorchamps", layouts: [] },
        { gameId: "assetto-corsa", name: "Circuit de Spa-Francorchamps", layouts: [] },
        { gameId: "f1-2021", name: "Circuit de Spa-Francorchamps", layouts: [] }
      ]
    },
    {
      id: "monza", canonicalName: "Autodromo Nazionale Monza", real: true,
      presentations: [
        { gameId: "gran-turismo-7", name: "Autodromo Nazionale Monza", layouts: [] },
        { gameId: "assetto-corsa", name: "Autodromo Nazionale Monza", layouts: [] },
        { gameId: "f1-2021", name: "Autodromo Nazionale Monza", layouts: [] }
      ]
    },
    {
      id: "suzuka", canonicalName: "Suzuka Circuit", real: true,
      presentations: [
        { gameId: "gran-turismo-4", name: "Suzuka Circuit", layouts: [] },
        { gameId: "gran-turismo-7", name: "Suzuka Circuit", layouts: [] },
        { gameId: "f1-2021", name: "Suzuka Circuit", layouts: [] }
      ]
    },
    {
      id: "silverstone", canonicalName: "Silverstone Circuit", real: true,
      presentations: [
        { gameId: "forza-motorsport", name: "Silverstone Circuit", layouts: [] },
        { gameId: "assetto-corsa", name: "Silverstone", layouts: ["GP", "International", "National"] },
        { gameId: "f1-2021", name: "Silverstone Circuit", layouts: [] }
      ]
    },
    {
      id: "circuit-de-la-sarthe", canonicalName: "Circuit de la Sarthe", real: true,
      presentations: [
        { gameId: "gran-turismo-4", name: "Circuit de la Sarthe", layouts: [] },
        { gameId: "gran-turismo-7", name: "Circuit de la Sarthe", layouts: [] }
      ]
    },
    {
      id: "brands-hatch", canonicalName: "Brands Hatch", real: true,
      presentations: [
        { gameId: "gran-turismo-7", name: "Brands Hatch", layouts: ["Grand Prix", "Indy"] },
        { gameId: "assetto-corsa", name: "Brands Hatch", layouts: ["Grand Prix", "Indy"] }
      ]
    },
    {
      id: "fuji-speedway", canonicalName: "Fuji Speedway", real: true,
      presentations: [
        { gameId: "gran-turismo-4", name: "Fuji Speedway", layouts: [] },
        { gameId: "gran-turismo-7", name: "Fuji International Speedway", layouts: [] }
      ]
    },
    {
      id: "daytona", canonicalName: "Daytona International Speedway", real: true,
      presentations: [
        { gameId: "gran-turismo-7", name: "Daytona International Speedway", layouts: ["Road Course", "Tri-Oval"] }
      ]
    },
    {
      id: "circuit-de-monaco", canonicalName: "Circuit de Monaco", real: true,
      presentations: [
        { gameId: "f1-2021", name: "Circuit de Monaco", layouts: [] }
      ]
    },
    {
      id: "tsukuba", canonicalName: "Tsukuba Circuit", real: true,
      presentations: [
        { gameId: "gran-turismo-4", name: "Tsukuba Circuit", layouts: [] }
      ]
    },
    {
      id: "road-atlanta", canonicalName: "Road Atlanta", real: true,
      presentations: [
        { gameId: "forza-motorsport", name: "Road Atlanta", layouts: [] }
      ]
    },
    {
      id: "sonoma", canonicalName: "Sonoma Raceway", real: true,
      presentations: [
        { gameId: "gran-turismo-4", name: "Infineon Raceway", layouts: [] }
      ]
    },

    /* ---- Fictional circuits ---------------------------------------- */
    {
      id: "grand-valley", canonicalName: "Grand Valley Speedway", real: false,
      presentations: [
        { gameId: "gran-turismo", name: "Grand Valley Speedway", layouts: [] },
        { gameId: "gran-turismo-2", name: "Grand Valley Speedway", layouts: [] },
        { gameId: "gran-turismo-4", name: "Grand Valley Speedway", layouts: [] },
        { gameId: "gran-turismo-7", name: "Grand Valley Highway 1", layouts: [] }
      ]
    },
    {
      id: "trial-mountain", canonicalName: "Trial Mountain Circuit", real: false,
      presentations: [
        { gameId: "gran-turismo", name: "Trial Mountain Circuit", layouts: [] },
        { gameId: "gran-turismo-2", name: "Trial Mountain Circuit", layouts: [] },
        { gameId: "gran-turismo-4", name: "Trial Mountain Circuit", layouts: [] },
        { gameId: "gran-turismo-7", name: "Trial Mountain Circuit", layouts: [] }
      ]
    },
    {
      id: "deep-forest", canonicalName: "Deep Forest Raceway", real: false,
      presentations: [
        { gameId: "gran-turismo", name: "Deep Forest Raceway", layouts: [] },
        { gameId: "gran-turismo-2", name: "Deep Forest Raceway", layouts: [] },
        { gameId: "gran-turismo-4", name: "Deep Forest Raceway", layouts: [] },
        { gameId: "gran-turismo-7", name: "Deep Forest Raceway", layouts: [] }
      ]
    },
    {
      id: "special-stage-route-5", canonicalName: "Special Stage Route 5", real: false,
      presentations: [
        { gameId: "gran-turismo", name: "Special Stage Route 5", layouts: [] },
        { gameId: "gran-turismo-2", name: "Special Stage Route 5", layouts: [] }
      ]
    },
    {
      id: "autumn-ring", canonicalName: "Autumn Ring", real: false,
      presentations: [
        { gameId: "gran-turismo", name: "Autumn Ring", layouts: [] },
        { gameId: "gran-turismo-2", name: "Autumn Ring", layouts: [] },
        { gameId: "gran-turismo-4", name: "Autumn Ring", layouts: [] }
      ]
    },
    {
      id: "high-speed-ring", canonicalName: "High Speed Ring", real: false,
      presentations: [
        { gameId: "gran-turismo", name: "High Speed Ring", layouts: [] },
        { gameId: "gran-turismo-2", name: "High Speed Ring", layouts: [] },
        { gameId: "gran-turismo-4", name: "High Speed Ring", layouts: [] }
      ]
    },
    {
      id: "maple-valley", canonicalName: "Maple Valley Raceway", real: false,
      presentations: [
        { gameId: "forza-motorsport", name: "Maple Valley Raceway", layouts: [] }
      ]
    },
    {
      id: "royal-raceway", canonicalName: "Royal Raceway", real: false,
      presentations: [
        { gameId: "mario-kart-64", name: "Royal Raceway", layouts: [] },
        { gameId: "mario-kart-8-deluxe", name: "N64 Royal Raceway", layouts: [] }
      ]
    },
    {
      id: "toads-turnpike", canonicalName: "Toad's Turnpike", real: false,
      presentations: [
        { gameId: "mario-kart-64", name: "Toad's Turnpike", layouts: [] },
        { gameId: "mario-kart-8-deluxe", name: "N64 Toad's Turnpike", layouts: [] }
      ]
    },
    {
      id: "rainbow-road-n64", canonicalName: "Rainbow Road (Nintendo 64)", real: false,
      presentations: [
        { gameId: "mario-kart-64", name: "Rainbow Road", layouts: [] },
        { gameId: "mario-kart-8-deluxe", name: "N64 Rainbow Road", layouts: [] }
      ]
    },
    {
      id: "luigi-raceway", canonicalName: "Luigi Raceway", real: false,
      presentations: [
        { gameId: "mario-kart-64", name: "Luigi Raceway", layouts: [] }
      ]
    },
    {
      id: "mario-circuit-mk8", canonicalName: "Mario Circuit", real: false,
      presentations: [
        { gameId: "mario-kart-8-deluxe", name: "Mario Circuit", layouts: [] }
      ]
    }
  ];

  /* ------------------------------------------------------------------
   * Cars pack — schema version 1.
   *   id     unique id
   *   gameId a game in the games pack
   *   name   the car's name in that game
   *   class  the class the game itself states, or null
   *
   * Kart games: Mario Kart 64 fields no car choice separate from the
   * driver — the kart is standard and the driver sets the weight
   * class — so its entries are the drivers, with the weight class the
   * game states as the class. Mario Kart 8 Deluxe separates the kart
   * body from the driver, so its entries are kart bodies.
   * ------------------------------------------------------------------ */
  var CARS = [
    /* Gran Turismo */
    { id: "gt-nissan-skyline-gtr-r32", gameId: "gran-turismo", name: "Nissan Skyline GT-R (R32)", class: null },
    { id: "gt-toyota-supra-rz", gameId: "gran-turismo", name: "Toyota Supra RZ", class: null },
    { id: "gt-mazda-rx7-rz", gameId: "gran-turismo", name: "Mazda RX-7 Type RZ (FD)", class: null },
    { id: "gt-honda-nsx", gameId: "gran-turismo", name: "Honda NSX", class: null },
    { id: "gt-mitsubishi-lancer-evo-iv", gameId: "gran-turismo", name: "Mitsubishi Lancer Evolution IV GSR", class: null },
    { id: "gt-subaru-impreza-wrx-sti", gameId: "gran-turismo", name: "Subaru Impreza WRX STi", class: null },
    /* Gran Turismo 2 */
    { id: "gt2-nissan-skyline-gtr-r34", gameId: "gran-turismo-2", name: "Nissan Skyline GT-R V-spec (R34)", class: null },
    { id: "gt2-toyota-supra-rz", gameId: "gran-turismo-2", name: "Toyota Supra RZ", class: null },
    { id: "gt2-mazda-rx7-rs", gameId: "gran-turismo-2", name: "Mazda RX-7 Type RS (FD)", class: null },
    { id: "gt2-suzuki-escudo", gameId: "gran-turismo-2", name: "Suzuki Escudo Pikes Peak Version", class: null },
    /* Gran Turismo 4 */
    { id: "gt4-nissan-skyline-gtr-nur", gameId: "gran-turismo-4", name: "Nissan Skyline GT-R V-spec II Nür (R34)", class: null },
    { id: "gt4-mazda-rx7-spirit-r", gameId: "gran-turismo-4", name: "Mazda RX-7 Spirit R Type A (FD)", class: null },
    { id: "gt4-toyota-supra-rz", gameId: "gran-turismo-4", name: "Toyota Supra RZ", class: null },
    { id: "gt4-honda-nsx-r", gameId: "gran-turismo-4", name: "Honda NSX-R", class: null },
    { id: "gt4-ford-gt", gameId: "gran-turismo-4", name: "Ford GT", class: null },
    /* Gran Turismo 7 — the Gr. classes are the ones the game states */
    { id: "gt7-mazda-787b", gameId: "gran-turismo-7", name: "Mazda 787B", class: "Gr.1" },
    { id: "gt7-porsche-919-hybrid", gameId: "gran-turismo-7", name: "Porsche 919 Hybrid", class: "Gr.1" },
    { id: "gt7-nissan-gtr-nismo-gt3", gameId: "gran-turismo-7", name: "Nissan GT-R NISMO GT3", class: "Gr.3" },
    { id: "gt7-porsche-911-rsr", gameId: "gran-turismo-7", name: "Porsche 911 RSR (991)", class: "Gr.3" },
    { id: "gt7-subaru-wrx-grb-rally", gameId: "gran-turismo-7", name: "Subaru WRX Gr.B Rally Car", class: "Gr.B" },
    { id: "gt7-toyota-gr-supra-rz", gameId: "gran-turismo-7", name: "Toyota GR Supra RZ", class: null },
    { id: "gt7-nissan-skyline-gtr-nur", gameId: "gran-turismo-7", name: "Nissan Skyline GT-R V-spec II Nür (R34)", class: null },
    /* Mario Kart 64 — drivers; the class is the weight class the game states */
    { id: "mk64-mario", gameId: "mario-kart-64", name: "Mario", class: "Medium" },
    { id: "mk64-luigi", gameId: "mario-kart-64", name: "Luigi", class: "Medium" },
    { id: "mk64-peach", gameId: "mario-kart-64", name: "Princess Peach", class: "Light" },
    { id: "mk64-yoshi", gameId: "mario-kart-64", name: "Yoshi", class: "Light" },
    { id: "mk64-toad", gameId: "mario-kart-64", name: "Toad", class: "Light" },
    { id: "mk64-donkey-kong", gameId: "mario-kart-64", name: "Donkey Kong", class: "Heavy" },
    { id: "mk64-wario", gameId: "mario-kart-64", name: "Wario", class: "Heavy" },
    { id: "mk64-bowser", gameId: "mario-kart-64", name: "Bowser", class: "Heavy" },
    /* Mario Kart 8 Deluxe — kart bodies */
    { id: "mk8-standard-kart", gameId: "mario-kart-8-deluxe", name: "Standard Kart", class: null },
    { id: "mk8-pipe-frame", gameId: "mario-kart-8-deluxe", name: "Pipe Frame", class: null },
    { id: "mk8-mach-8", gameId: "mario-kart-8-deluxe", name: "Mach 8", class: null },
    { id: "mk8-b-dasher", gameId: "mario-kart-8-deluxe", name: "B Dasher", class: null },
    { id: "mk8-circuit-special", gameId: "mario-kart-8-deluxe", name: "Circuit Special", class: null },
    /* Forza Motorsport */
    { id: "fm-ferrari-360-modena", gameId: "forza-motorsport", name: "Ferrari 360 Modena", class: null },
    { id: "fm-dodge-viper-gts", gameId: "forza-motorsport", name: "Dodge Viper GTS", class: null },
    { id: "fm-chevrolet-corvette-z06", gameId: "forza-motorsport", name: "Chevrolet Corvette Z06", class: null },
    { id: "fm-nissan-skyline-gtr-r34", gameId: "forza-motorsport", name: "Nissan Skyline GT-R V-spec II (R34)", class: null },
    { id: "fm-acura-nsx", gameId: "forza-motorsport", name: "Acura NSX", class: null },
    /* Assetto Corsa */
    { id: "ac-ferrari-458-italia", gameId: "assetto-corsa", name: "Ferrari 458 Italia", class: null },
    { id: "ac-mclaren-p1", gameId: "assetto-corsa", name: "McLaren P1", class: null },
    { id: "ac-pagani-huayra", gameId: "assetto-corsa", name: "Pagani Huayra", class: null },
    { id: "ac-bmw-m3-e30", gameId: "assetto-corsa", name: "BMW M3 E30", class: null },
    { id: "ac-lotus-exige-s", gameId: "assetto-corsa", name: "Lotus Exige S", class: null },
    { id: "ac-ktm-xbow-r", gameId: "assetto-corsa", name: "KTM X-Bow R", class: null },
    /* F1 2021 */
    { id: "f1-2021-mercedes-w12", gameId: "f1-2021", name: "Mercedes W12", class: null },
    { id: "f1-2021-red-bull-rb16b", gameId: "f1-2021", name: "Red Bull RB16B", class: null },
    { id: "f1-2021-mclaren-mcl35m", gameId: "f1-2021", name: "McLaren MCL35M", class: null },
    { id: "f1-2021-ferrari-sf21", gameId: "f1-2021", name: "Ferrari SF21", class: null },
    { id: "f1-2021-alpine-a521", gameId: "f1-2021", name: "Alpine A521", class: null }
  ];

  /* ------------------------------------------------------------------
   * Time handling. Times are stored as whole milliseconds, always.
   * Display is derived from the stored number, never the reverse.
   * ------------------------------------------------------------------ */

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function pad3(n) { return (n < 100 ? (n < 10 ? "00" : "0") : "") + n; }

  /*
   * Milliseconds to a display time. Under a minute: "7.250". Under an
   * hour: "1:23.456". An hour and over: "1:02:03.456". Hours are
   * never wrapped at 24 — a time of a day and an hour displays as
   * "25:01:01.000", not "1:01:01.000" — so an endurance or overnight
   * figure reads as what it is. Milliseconds are always three
   * digits, floored from the stored value, never rounded up: a
   * display must not claim time that has not passed.
   */
  function formatTime(ms) {
    var value = Math.floor(Number(ms) || 0);
    if (value < 0) value = 0;
    var totalSeconds = Math.floor(value / 1000);
    var millis = value % 1000;
    var hours = Math.floor(totalSeconds / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    var tail = pad2(seconds) + "." + pad3(millis);
    if (hours > 0) return hours + ":" + pad2(minutes) + ":" + tail;
    if (minutes > 0) return minutes + ":" + tail;
    return seconds + "." + pad3(millis);
  }

  /*
   * A signed gap between two times, for comparisons: "+1.234" when
   * the second time is the slower, "-0.085" when it is the quicker,
   * "0.000" when they are equal. The magnitude is formatted exactly
   * as a time.
   */
  function formatDelta(ms) {
    var value = Math.round(Number(ms) || 0);
    if (value === 0) return "0.000";
    return (value > 0 ? "+" : "-") + formatTime(Math.abs(value));
  }

  /*
   * Parse a time as a player types it into whole milliseconds.
   * Accepted shapes:
   *   "7.250"        seconds with a fraction
   *   "83"           whole seconds
   *   "1:23.456"     minutes:seconds
   *   "1:02:03.456"  hours:minutes:seconds
   * The fraction is one to three digits: tenths, hundredths or
   * thousandths (".5" is 500 ms, ".05" is 50 ms, ".005" is 5 ms).
   * In the colon shapes the seconds field must be under 60, and the
   * minutes field under 60 when hours are present. Anything else —
   * empty, letters, a negative, zero, four fraction digits — returns
   * null rather than a guess.
   */
  function parseTime(text) {
    if (typeof text !== "string") return null;
    var s = text.trim();
    if (!s) return null;
    var main = s;
    var fracMs = 0;
    var dot = s.indexOf(".");
    if (dot !== -1) {
      main = s.slice(0, dot);
      var frac = s.slice(dot + 1);
      if (!/^\d{1,3}$/.test(frac)) return null;
      fracMs = parseInt(frac, 10) * Math.pow(10, 3 - frac.length);
    }
    var parts = main.split(":");
    if (parts.length > 3) return null;
    for (var i = 0; i < parts.length; i++) {
      if (!/^\d+$/.test(parts[i])) return null;
    }
    var nums = parts.map(function (p) { return parseInt(p, 10); });
    var totalSeconds;
    if (nums.length === 1) {
      totalSeconds = nums[0];
    } else if (nums.length === 2) {
      if (nums[1] >= 60) return null;
      totalSeconds = nums[0] * 60 + nums[1];
    } else {
      if (nums[1] >= 60 || nums[2] >= 60) return null;
      totalSeconds = nums[0] * 3600 + nums[1] * 60 + nums[2];
    }
    var ms = totalSeconds * 1000 + fracMs;
    if (!(ms > 0)) return null;
    return ms;
  }

  /* ------------------------------------------------------------------
   * Pack validation. The packs ship with the site and validate in
   * the build: a malformed pack fails validation, and the test suite
   * holds the shipped packs to it. Returns a list of problems; an
   * empty list means the packs are well formed.
   * ------------------------------------------------------------------ */
  function validatePacks(games, tracks, cars) {
    var problems = [];
    var gameIds = {};
    games.forEach(function (g, i) {
      var where = "games[" + i + "]";
      if (!g || typeof g.id !== "string" || !g.id) problems.push(where + " has no id.");
      else if (gameIds[g.id]) problems.push("Duplicate game id " + g.id + ".");
      else gameIds[g.id] = true;
      if (!g || typeof g.title !== "string" || !g.title) problems.push(where + " has no title.");
      if (!g || !Array.isArray(g.platforms) || !g.platforms.length ||
          !g.platforms.every(function (p) { return typeof p === "string" && p.length > 0; })) {
        problems.push(where + " must carry at least one platform.");
      }
      if (!g || !Array.isArray(g.styleTags) ||
          !g.styleTags.every(function (t) { return typeof t === "string" && t.length > 0; })) {
        problems.push(where + " styleTags must be an array of strings.");
      }
    });

    var trackIds = {};
    tracks.forEach(function (t, i) {
      var where = "tracks[" + i + "]";
      if (!t || typeof t.id !== "string" || !t.id) problems.push(where + " has no id.");
      else if (trackIds[t.id]) problems.push("Duplicate track id " + t.id + ".");
      else trackIds[t.id] = true;
      if (!t || typeof t.canonicalName !== "string" || !t.canonicalName) {
        problems.push(where + " has no canonical name.");
      }
      if (!t || typeof t.real !== "boolean") problems.push(where + " must state real as true or false.");
      if (!t || !Array.isArray(t.presentations) || !t.presentations.length) {
        problems.push(where + " carries no presentations.");
      } else {
        var seenGames = {};
        t.presentations.forEach(function (p, j) {
          var pwhere = where + " presentation " + j;
          if (!p || !gameIds[p.gameId]) {
            problems.push(pwhere + " names a game that is not in the games pack.");
          } else if (seenGames[p.gameId]) {
            problems.push(pwhere + " repeats game " + p.gameId + " on one track record.");
          } else {
            seenGames[p.gameId] = true;
          }
          if (!p || typeof p.name !== "string" || !p.name) {
            problems.push(pwhere + " has no in game name.");
          }
          if (!p || !Array.isArray(p.layouts) ||
              !p.layouts.every(function (l) { return typeof l === "string" && l.length > 0; })) {
            problems.push(pwhere + " layouts must be an array of strings.");
          } else if (new Set(p.layouts).size !== p.layouts.length) {
            problems.push(pwhere + " repeats a layout.");
          }
        });
      }
    });

    var carIds = {};
    cars.forEach(function (c, i) {
      var where = "cars[" + i + "]";
      if (!c || typeof c.id !== "string" || !c.id) problems.push(where + " has no id.");
      else if (carIds[c.id]) problems.push("Duplicate car id " + c.id + ".");
      else carIds[c.id] = true;
      if (!c || !gameIds[c.gameId]) problems.push(where + " names a game that is not in the games pack.");
      if (!c || typeof c.name !== "string" || !c.name) problems.push(where + " has no name.");
      if (!c || !(c.class === null || (typeof c.class === "string" && c.class.length > 0))) {
        problems.push(where + " class must be a string or null.");
      }
    });

    return problems;
  }

  /* ------------------------------------------------------------------
   * Lookups over the packs.
   * ------------------------------------------------------------------ */
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function gameById(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }
  function trackById(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return null;
  }
  function carById(id) {
    for (var i = 0; i < CARS.length; i++) if (CARS[i].id === id) return CARS[i];
    return null;
  }
  function presentationFor(track, gameId) {
    if (!track) return null;
    for (var i = 0; i < track.presentations.length; i++) {
      if (track.presentations[i].gameId === gameId) return track.presentations[i];
    }
    return null;
  }
  function tracksForGame(gameId) {
    return TRACKS.filter(function (t) { return !!presentationFor(t, gameId); });
  }
  function gamesForTrack(trackId) {
    var t = trackById(trackId);
    if (!t) return [];
    return t.presentations.map(function (p) { return gameById(p.gameId); });
  }
  function carsForGame(gameId) {
    return CARS.filter(function (c) { return c.gameId === gameId; });
  }

  /*
   * The coverage register, generated from the packs every time it is
   * asked for — never edited by hand, so it cannot drift from them.
   */
  function coverage() {
    var tracksPerGame = {};
    var carsPerGame = {};
    GAMES.forEach(function (g) {
      tracksPerGame[g.id] = tracksForGame(g.id).length;
      carsPerGame[g.id] = carsForGame(g.id).length;
    });
    var realTracks = TRACKS.filter(function (t) { return t.real; });
    var sharedRealTracks = realTracks
      .filter(function (t) { return t.presentations.length > 1; })
      .map(function (t) { return { trackId: t.id, gameCount: t.presentations.length }; })
      .sort(function (a, b) { return b.gameCount - a.gameCount; });
    return {
      games: GAMES.length,
      tracks: TRACKS.length,
      realTracks: realTracks.length,
      fictionalTracks: TRACKS.length - realTracks.length,
      sharedRealTracks: sharedRealTracks,
      cars: CARS.length,
      tracksPerGame: tracksPerGame,
      carsPerGame: carsPerGame
    };
  }

  /* ------------------------------------------------------------------
   * The visitor's times.
   * ------------------------------------------------------------------ */
  function makeId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" +
      Math.floor(Math.random() * 1e9).toString(36);
  }

  function emptyToNull(v) {
    if (v === undefined || v === null) return null;
    var s = String(v).trim();
    return s ? s : null;
  }

  function isValidDateString(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + "T00:00:00Z");
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }

  /*
   * Validate one time record against the packs. Returns a list of
   * problems; an empty list means the record is well formed and every
   * identity it names exists.
   */
  function validateTime(t) {
    var problems = [];
    if (!t || typeof t.id !== "string" || !t.id) problems.push("A time has no id.");
    var game = t && gameById(t.gameId);
    if (!game) problems.push("A time names a game that is not in the games pack.");
    var track = t && trackById(t.trackId);
    if (!track) {
      problems.push("A time names a track that is not in the tracks pack.");
    } else if (game) {
      var pres = presentationFor(track, game.id);
      if (!pres) {
        problems.push("That game does not present that track.");
      } else if (pres.layouts.length) {
        if (t.layout === null || pres.layouts.indexOf(t.layout) === -1) {
          problems.push("That layout is not one this game offers for this track.");
        }
      } else if (t.layout !== null) {
        problems.push("This game presents this track in a single layout; the layout must be null.");
      }
    }
    var car = t && carById(t.carId);
    if (!car) problems.push("A time names a car that is not in the cars pack.");
    else if (game && car.gameId !== game.id) problems.push("That car does not belong to that game.");
    if (!t || (t.kind !== "lap" && t.kind !== "race")) problems.push("A time's kind must be lap or race.");
    if (!t || !Number.isInteger(t.timeMs) || !(t.timeMs > 0)) {
      problems.push("A time's stored value must be a positive whole number of milliseconds.");
    }
    if (!t || !isValidDateString(t.date)) problems.push("A time's date must be a YYYY-MM-DD date.");
    if (t && !(t.assists === null || typeof t.assists === "string")) problems.push("Assists must be text or null.");
    if (t && !(t.weather === null || typeof t.weather === "string")) problems.push("Weather must be text or null.");
    return problems;
  }

  function isValidTimeShape(t) {
    return validateTime(t).length === 0 &&
      typeof t.createdAt === "string" && t.createdAt.length > 0;
  }

  function emptyState() {
    return { schemaVersion: SCHEMA_VERSION, times: [] };
  }

  /* Best first: the lowest stored time; ties go to the earlier date
   * set, then the earlier entry — the first time the mark was set
   * leads. */
  function bestFirst(a, b) {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.createdAt < b.createdAt ? -1 : 1;
  }

  function chronological(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.createdAt < b.createdAt ? -1 : 1;
  }

  function groupKey(t) {
    return [t.gameId, t.trackId, t.layout || "", t.carId, t.kind].join("|");
  }

  function createStore(storage) {
    var state = emptyState();

    function persist() {
      if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function load() {
      if (!storage) return;
      try {
        var raw = storage.getItem(STORAGE_KEY);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === SCHEMA_VERSION &&
            Array.isArray(parsed.times) && parsed.times.every(isValidTimeShape)) {
          state = { schemaVersion: SCHEMA_VERSION, times: parsed.times };
        }
      } catch (e) {
        /* A corrupt local record resets to empty rather than breaking
           the site; the backup file is the portable copy. */
        state = emptyState();
      }
    }

    load();

    return {
      SCHEMA_VERSION: SCHEMA_VERSION,
      formatTime: formatTime,
      formatDelta: formatDelta,
      parseTime: parseTime,

      /* Packs */
      listGames: function () { return clone(GAMES); },
      gameById: function (id) { var g = gameById(id); return g ? clone(g) : null; },
      listTracks: function () { return clone(TRACKS); },
      trackById: function (id) { var t = trackById(id); return t ? clone(t) : null; },
      listCars: function () { return clone(CARS); },
      carById: function (id) { var c = carById(id); return c ? clone(c) : null; },
      presentationFor: function (trackId, gameId) {
        var p = presentationFor(trackById(trackId), gameId);
        return p ? clone(p) : null;
      },
      tracksForGame: function (gameId) { return clone(tracksForGame(gameId)); },
      gamesForTrack: function (trackId) { return clone(gamesForTrack(trackId)); },
      carsForGame: function (gameId) { return clone(carsForGame(gameId)); },
      coverage: coverage,

      /* Times */
      listTimes: function (filter) {
        var times = state.times;
        if (filter) {
          times = times.filter(function (t) {
            if (filter.gameId && t.gameId !== filter.gameId) return false;
            if (filter.trackId && t.trackId !== filter.trackId) return false;
            if (filter.carId && t.carId !== filter.carId) return false;
            if (filter.kind && t.kind !== filter.kind) return false;
            if (Object.prototype.hasOwnProperty.call(filter, "layout") &&
                t.layout !== filter.layout) return false;
            return true;
          });
        }
        return clone(times.slice().sort(chronological));
      },
      timeById: function (id) {
        for (var i = 0; i < state.times.length; i++) {
          if (state.times[i].id === id) return clone(state.times[i]);
        }
        return null;
      },
      addTime: function (input) {
        var record = {
          id: makeId("time"),
          gameId: input.gameId,
          trackId: input.trackId,
          layout: input.layout == null ? null : String(input.layout),
          carId: input.carId,
          kind: input.kind,
          timeMs: input.timeMs,
          date: input.date,
          assists: emptyToNull(input.assists),
          weather: emptyToNull(input.weather),
          createdAt: new Date().toISOString()
        };
        var problems = validateTime(record);
        if (problems.length) throw new Error(problems[0]);
        state.times.push(record);
        persist();
        return clone(record);
      },
      removeTime: function (id) {
        state.times = state.times.filter(function (t) { return t.id !== id; });
        persist();
      },

      /*
       * A time is a personal best when it is the best in its own
       * group — same game, track, layout, car and kind — under the
       * best-first order. Computed from the stored numbers, never
       * stored as a flag that could drift.
       */
      isPersonalBest: function (time) {
        var key = groupKey(time);
        var group = state.times.filter(function (t) { return groupKey(t) === key; });
        group.sort(bestFirst);
        return group.length > 0 && group[0].id === time.id;
      },
      personalBest: function (gameId, trackId, layout, carId, kind) {
        var group = state.times.filter(function (t) {
          return t.gameId === gameId && t.trackId === trackId &&
            t.layout === (layout == null ? null : layout) &&
            t.carId === carId && t.kind === kind;
        });
        if (!group.length) return null;
        group.sort(bestFirst);
        return clone(group[0]);
      },
      /* The best per car for one track in one game: the per car
       * record the spec asks for, one row per car that has run it. */
      bestsByCar: function (gameId, trackId, layout, kind) {
        var byCar = {};
        state.times.forEach(function (t) {
          if (t.gameId !== gameId || t.trackId !== trackId ||
              t.layout !== (layout == null ? null : layout) || t.kind !== kind) return;
          if (!byCar[t.carId] || bestFirst(t, byCar[t.carId]) < 0) byCar[t.carId] = t;
        });
        return Object.keys(byCar).map(function (carId) {
          return clone(byCar[carId]);
        }).sort(bestFirst);
      },
      /*
       * How a personal best has moved, session by session: the times
       * of one group in the order they were set, each carrying the
       * running best up to and including it.
       */
      progression: function (gameId, trackId, layout, carId, kind) {
        var group = state.times.filter(function (t) {
          return t.gameId === gameId && t.trackId === trackId &&
            t.layout === (layout == null ? null : layout) &&
            t.carId === carId && t.kind === kind;
        }).slice().sort(chronological);
        var best = null;
        return group.map(function (t) {
          var isBest = best === null || t.timeMs < best;
          if (isBest) best = t.timeMs;
          var entry = clone(t);
          entry.runningBestMs = best;
          entry.isNewBest = isBest;
          return entry;
        });
      },

      exportBackup: function (now) {
        return {
          format: BACKUP_FORMAT,
          schemaVersion: SCHEMA_VERSION,
          exportedAt: (now || new Date()).toISOString(),
          times: clone(state.times)
        };
      },
      importBackup: function (backup) {
        if (!backup || backup.format !== BACKUP_FORMAT ||
            backup.schemaVersion !== SCHEMA_VERSION ||
            !Array.isArray(backup.times) ||
            !backup.times.every(isValidTimeShape)) {
          return false;
        }
        /* Times naming a game, track or car the packs do not carry
           are refused rather than silently kept as orphans: the
           shape check above validates every record against the
           packs. */
        state = { schemaVersion: SCHEMA_VERSION, times: clone(backup.times) };
        persist();
        return true;
      }
    };
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    BACKUP_FORMAT: BACKUP_FORMAT,
    GAMES: GAMES,
    TRACKS: TRACKS,
    CARS: CARS,
    formatTime: formatTime,
    formatDelta: formatDelta,
    parseTime: parseTime,
    validatePacks: validatePacks,
    validateTime: validateTime,
    createStore: createStore,
    _coverage: coverage
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.TrackRecordsStore = api;
  }
})(typeof window !== "undefined" ? window : this);
