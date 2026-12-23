function RaceUI(store, app, e, toast, route) {
  const { games, tracks, cars } = TR,
    h = store.hub(),
    S = TrackRecordsStore,
    fmt = S.formatTime,
    $ = (id) => document.getElementById(id),
    all = (q) => [...app.querySelectorAll(q)],
    by = (a, id) => a.find((v) => v.id === id),
    uid = () => crypto.randomUUID(),
    date = () => new Date().toISOString().slice(0, 10);
  for (const key of ["stars", "driven", "compare", "recent"]) h[key] ??= [];
  h.sessions ??= {};
  const save = () => {
    try {
      store.save();
    } catch (err) {
      toast("Storage unavailable. Export a backup before leaving.");
      throw err;
    }
  };
  const link = (path, title, cls = "btn") =>
      `<a class="${cls}" href="#/${path}">${e(title)}</a>`,
    btn = (id, title, cls = "") =>
      `<button type="button" class="${cls}" id="${id}">${e(title)}</button>`,
    field = (key, label, v = "", type = "text") =>
      `<label>${label}<input id="${key}" value="${e(v)}" type="${type}" ${type === "number" ? 'min="0" step="any"' : ""}></label>`,
    options = (arr, val) =>
      arr
        .map((item) => {
          let [id, text] = Array.isArray(item) ? item : [item, item];
          return `<option value="${e(id)}" ${val === id ? "selected" : ""}>${e(text)}</option>`;
        })
        .join(""),
    sel = (id, title, arr, val) =>
      `<label id="${id}-wrap">${title}<select id="${id}">${options(arr, val)}</select></label>`,
    section = (name, content, path) =>
      `<div class="heading"><h2>${e(name)}</h2>${path ? link(path, "View all →", "more") : ""}</div>${content}`,
    grid = (items) => '<div class="grid">' + items.join("") + "</div>",
    tag = (t) => `<small>${e(t)}</small>`,
    act = (id, f) => {
      if ($(id)) $(id).onclick = f;
    },
    download = (title, obj) => {
      let a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(obj)], { type: "application/json" }),
      );
      a.download = title + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  function diagram(t, markers = []) {
    if (!t?.map) return "";
    let p = t.map.line.map(([x, y]) => [x * 600, y * 600]),
      xs = p.map((a) => a[0]),
      ys = p.map((a) => a[1]),
      min = Math.min(...xs) - 28,
      top = Math.min(...ys) - 28;
    return `<svg class="circuit" role="img" aria-label="${e(t.map.name)}" viewBox="${min} ${top} ${Math.max(...xs) - min + 28} ${Math.max(...ys) - top + 28}">
<polyline points="${p.join(" ")}"/><polyline class="highlight" points="${p.slice(0, Math.floor(p.length / 4)).join(" ")}"/>
<circle cx="${p[0][0]}" cy="${p[0][1]}" r="11"/>
${markers.map((m, i) => `<g data-point="${i}"><circle cx="${600 * m.x}" cy="${600 * m.y}" r="18"/><text x="${600 * m.x}" y="${600 * m.y + 7}" text-anchor="middle">${i + 1}</text></g>`).join("")}</svg>`;
  }
  function card(v) {
    if (v.presentations)
      return `<a class="card track-card" href="#/track/${v.id}">${diagram(v)}${tag(v.map?.country || v.type || "Circuit")}<h3>${e(v.canonicalName)}</h3>${v.presentations.length} appearances ↗</a>`;
    if (v.title)
      return `<a href="#/game/${v.id}" class="card game">${tag([v.year, v.styleTags.join(" / ")].filter(Boolean).join(" · "))}<h3>${e(v.title)}</h3>${e(v.platforms.join(" · "))}</a>`;
    return `<a class="card car" href="#/car/${v.id}">${tag((h.stars.includes(v.id) ? "★ " : "") + by(games, v.gameId).title)}<h3>${e(v.name)}</h3>${e(v.class || v.type)} · Garage ↗</a>`;
  }
  const pbList = (rows) =>
    rows
      .filter(store.isPersonalBest)
      .reverse()
      .slice(0, 12)
      .map(
        (t) =>
          `<p class="result"><strong>${fmt(t.timeMs)}</strong> ${e([by(games, t.gameId).title, t.customTrack || by(tracks, t.trackId)?.canonicalName, t.customCar || by(cars, t.carId)?.name, t.layout, t.kind, t.platform, t.method || "legacy manual"].filter(Boolean).join(" · "))}</p>`,
      )
      .join("") || "Save a time to establish a personal best.";
  function discovery(page, filter) {
    let home = !page,
      garage = page === "garage",
      list = home
        ? [...games, ...tracks, ...cars]
        : garage
          ? cars
          : page === "games"
            ? games
            : tracks,
      t = by(tracks, "spa-francorchamps"),
      fields = [...new Set(games.flatMap((g) => g.styleTags))].sort();
    app.innerHTML = `${home ? "" : `<h1>${{ games: "Games", tracks: "Circuits", garage: "Garage" }[page]}</h1>`}
<div class="search"><input type="search" id="search" aria-label="Search library" placeholder="Search games, circuits and vehicles…" autocomplete="off">
${home ? link("engine", "Start live timing  →", "btn red") : garage ? sel("scope", "Vehicles", ["All", "Favourites", "Driven", "Compare"]) : page === "games" ? sel("scope", "Discipline", ["All", ...fields], filter) + sel("platform", "Platform", ["All", ...new Set(games.flatMap((g) => g.platforms))]) : sel("scope", "Circuits", ["All", "Real", "Fictional", "Diagrams"])}</div>
<div id="hits"></div><div id="discover"></div>`;
    if (home)
      $("discover").innerHTML =
        `<div class="hero"><div>${tag("Featured circuit  /  Belgium")}<h1>Spa-Francorchamps</h1>
<p>${t.map.meters / 1000} km &nbsp; / &nbsp; ${t.presentations.length} games &nbsp; / &nbsp; Real circuit</p>
${link("track/" + t.id, "Explore circuit", "btn white")} ${link("engine/gran-turismo-7/" + t.id, "Race Engineer")}</div>
<div class="heroMap">${diagram(t)}<small>01  /  SPA</small></div></div>` +
        section(
          "Featured games",
          grid(
            ["gran-turismo-7", "f1-24", "assetto-corsa", "mario-kart-64"]
              .map((id) => by(games, id))
              .filter(Boolean)
              .map(card),
          ),
          "games",
        ) +
        section(
          "Circuit spotlight",
          grid(
            ["monza", "suzuka", "silverstone", "laguna-seca"].map((id) =>
              card(by(tracks, id)),
            ),
          ),
          "tracks",
        ) +
        section(
          "Racing disciplines",
          fields
            .map((f) => link("games/" + encodeURIComponent(f), f, "btn chip"))
            .join(""),
        ) +
        section(
          "Suggested challenge",
          '<div class="card"><h3>Consistency run</h3><p>Complete three clean laps within one second of each other on the same setup.</p>' +
            link("challenges", "Track challenge") +
            "</div>",
        ) +
        (h.recent.length
          ? section(
              "Recently viewed",
              grid(
                h.recent
                  .map((id) => by(games, id))
                  .filter(Boolean)
                  .map(card),
              ),
            )
          : "") +
        section("Personal bests", pbList(store.listTimes()), "times") +
        `<p>170 games, 255 tracks · 34 real circuits · 322 vehicles · 16 reference bests. Partial rosters.</p>`;
    function search() {
      let q = $("search").value.trim().toLowerCase(),
        scope = $("scope")?.value || "All",
        platform = $("platform")?.value || "All";
      $("discover").hidden = !!q;
      if (home && !q) {
        $("hits").innerHTML = "";
        return;
      }
      let rows = list.filter(
        (v) =>
          [
            v.title,
            v.name,
            v.canonicalName,
            v.aliases,
            v.manufacturer,
            v.map?.country,
            v.styleTags,
            v.platforms,
            v.presentations?.map((p) => p.name),
            by(games, v.gameId)?.title,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q) &&
          (platform === "All" || v.platforms?.includes(platform)) &&
          (scope === "All" ||
            (garage
              ? scope === "Driven"
                ? h.driven.includes(v.id) ||
                  store.listTimes({ carId: v.id }).length
                : h[scope === "Compare" ? "compare" : "stars"].includes(v.id)
              : page === "tracks"
                ? scope === "Diagrams"
                  ? v.map
                  : v.real === (scope === "Real")
                : v.styleTags.includes(scope))),
      );
      $("hits").innerHTML = section(
        rows.length + " results",
        grid(
          rows.map(
            (v) => card(v) + (scope === "Compare" ? vehicleInfo(v) : ""),
          ),
        ),
      );
    }
    all(".search input,.search select").forEach((n) => (n.oninput = search));
    search();
  }
  let session, r, g, t, c, config, frame, mode;
  const idFields = ["gameId", "platform", "trackId", "layout", "carId"],
    keyOf = (obj) => JSON.stringify(idFields.map((k) => obj[k] || null)),
    path = (m = mode) => [m, r.gameId, r.trackId, r.carId].join("/");
  function select(obj) {
    g = by(games, obj.gameId) || by(games, "gran-turismo-7");
    let tid =
        obj.trackId === "custom" || g.trackIds.includes(obj.trackId)
          ? obj.trackId
          : g.trackIds[0] || "custom",
      cid =
        obj.carId === "custom" || g.carIds.includes(obj.carId)
          ? obj.carId
          : g.carIds[0] || "custom";
    t = by(tracks, tid);
    c = by(cars, cid);
    let layouts = store.presentationFor(tid, g.id)?.layouts || [];
    r = {
      gameId: g.id,
      trackId: tid,
      carId: cid,
      layout: layouts.includes(obj.layout) ? obj.layout : layouts[0] || null,
      platform: g.platforms.includes(obj.platform)
        ? obj.platform
        : g.platforms[0],
    };
    h.last = r;
    session = h.sessions[keyOf(r)] ??= {
      ...r,
      config: {},
      markers: [],
      setups: [],
      challenges: [],
      stints: [],
    };
    config = session.config;
    if (!store.locked()) save();
    return `<div class="selection fields">${sel(
      "f-game",
      "Game",
      games.map((a) => [a.id, a.title]),
      g.id,
    )}${sel("f-platform", "Platform", g.platforms, r.platform)}
${sel("f-track", "Circuit", [...g.trackIds.map((id) => [id, store.presentationFor(id, g.id).name]), ["custom", "Other circuit"]], tid)}
${sel("f-layout", "Layout", layouts, r.layout)}${sel("f-car", "Vehicle", [...g.carIds.map((id) => [id, by(cars, id).name]), ["custom", "Other vehicle"]], cid)}
${!t ? cf("customTrack", "Circuit name") : ""}${!c ? cf("customCar", "Vehicle name") : ""}</div>`;
  }
  function cf(key, label, type = "text") {
    return field("cfg-" + key, label, config[key], type);
  }
  function bindConfig() {
    all('[id^="cfg-"]').forEach(
      (n) =>
        (n.oninput = () => {
          if (!n.checkValidity()) return;
          config[n.id.slice(4)] = n.value;
          save();
          if (mode === "engine") estimates();
        }),
    );
  }
  function screen(obj) {
    cancelAnimationFrame(frame);
    app.innerHTML = `<h1>${{ record: "Time Trials", engine: "Race Engineer", challenges: "Challenges", setup: "Setup notebook" }[mode]}</h1>${select(obj)}<div id="body"></div>`;
    $("f-layout-wrap").hidden = !r.layout;
    all(".selection select").forEach(
      (n) =>
        (n.onchange = () => {
          let fresh = {
            ...r,
            [{
              "f-game": "gameId",
              "f-platform": "platform",
              "f-track": "trackId",
              "f-car": "carId",
              "f-layout": "layout",
            }[n.id]]: n.value,
          };
          if (n.id === "f-game") fresh = { gameId: n.value };
          screen(fresh);
          history.replaceState(null, "", "#/" + path());
        }),
    );
    ({ engine, record, challenges, setup })[mode]();
    bindConfig();
    exchange();
  }
  function context() {
    return `<details open><summary>Session conditions</summary><div class="fields">${cf("edition", "Edition / rules")}${cf("weather", "Weather")}${cf("assists", "Assists")}${cf("compound", "Tyres")}${cf("vehicleClass", "Vehicle class")}${cf("setup", "Setup reference")}${cf("notes", "Race / stage notes")}</div>${link(path("setup"), "Setup notebook →", "more")}</details>`;
  }
  function row() {
    return {
      ...r,
      ...Object.fromEntries(
        [
          "rules",
          "edition",
          "vehicleClass",
          "assists",
          "weather",
          "compound",
          "setup",
          "notes",
          "customTrack",
          "customCar",
        ].map((k) => [k, config[k] || ""]),
      ),
      method: "browser",
      kind: config.kind || "lap",
      date: date(),
    };
  }
  function record() {
    $("body").innerHTML =
      `<form id="record-form" class="card"><div class="fields">${sel("kind", "Type", ["lap", "race", "trial", "practice", "stage"])}${sel(
        "method",
        "Timing",
        [
          ["manual", "Manual"],
          ["game", "Game reported"],
        ],
      )}
${field("f-time", "Time · 1:23.456 or seconds")}${field("f-date", "Date", date(), "date")}${field("sectors", "Sector durations · comma separated")}${field("result", "Finish / result")}${field("distance", "Race distance and unit")}</div><p id="f-time-preview"></p>${context()}<button class="red">Save time</button> ${link(path("engine"), "Live timing")}<p id="error" role="alert"></p></form>`;
    $("f-time").oninput = () => {
      let ms = S.parseTime($("f-time").value);
      $("f-time-preview").textContent = ms
        ? fmt(ms) + " · " + ms + " ms"
        : "Enter a valid time";
    };
    $("record-form").onsubmit = (ev) => {
      ev.preventDefault();
      try {
        if ($("kind").value === "race" && !$("distance").value.trim())
          throw Error("Enter the full race distance");
        store.addTime({
          ...row(),
          ...Object.fromEntries(
            ["kind", "method", "result", "distance"].map((k) => [
              k,
              $(k).value,
            ]),
          ),
          date: $("f-date").value,
          timeMs: S.parseTime($("f-time").value),
          sectors: $("sectors").value
            ? $("sectors")
                .value.split(",")
                .map((v) => S.parseTime(v.trim()))
            : [],
        });
        location.hash = t ? "#/track/" + t.id : "#/times";
        toast("Time saved");
      } catch (err) {
        $("error").textContent = err.message;
      }
    };
  }

  let clock, count, laps, base, complete;
  const presets = {
    "Time Trial": [
      "Timing",
      "Sectors",
      "Previous",
      "Best",
      "Personal best",
      "Delta",
      "Map",
      "History",
    ],
    "Circuit Race": ["Timing", "Laps", "Fuel", "Strategy", "Position"],
    Endurance: ["Countdown", "Timing", "Stint", "Fuel", "Strategy", "History"],
    Rally: ["Timing", "Sectors", "Stage notes", "History"],
    "Kart and Arcade Racing": [
      "Laps",
      "Timing",
      "Personal best",
      "Position",
      "Challenge",
    ],
  };
  function split() {
    base = 0;
    laps = [];
    let sectors = [];
    clock.laps().forEach((mark, i) => {
      sectors.push(mark.lapTime);
      if (session.events[i] === "L") {
        laps.push({ timeMs: mark.total - base, sectors });
        base = mark.total;
        sectors = [];
      }
    });
    complete = Math.max(0, laps.length + (session.offset || 0));
    return sectors;
  }
  function engine() {
    clock = ArcadeTiming.createStopwatch();
    count = ArcadeTiming.createCountdown();
    clock.restore(session.clock);
    count.restore(session.count);
    session.events ??= "";
    const sectors = split(),
      last = laps.at(-1)?.timeMs,
      best = laps.length ? Math.min(...laps.map((l) => l.timeMs)) : null;
    const preset = session.preset || "Time Trial",
      pins = session.pins || presets[preset] || presets["Time Trial"];
    const value = (label, ms) =>
      tag(label) + `<strong>${ms ? fmt(ms) : "—"}</strong>`;
    const controls = (arr) =>
      arr
        .map((op) => btn(op, op, op === "Start" || op === "Lap" ? "red" : ""))
        .join(" ");
    const content = {
      Timing: `<strong class="clock" id="elapsed"></strong><p id="total"></p>${controls([clock.isRunning() ? "Pause" : clock.elapsed() ? "Resume" : "Start", "Lap", "Undo", "Reset", "Finish"])}<p>Finish saves marked laps only. Mark the finish line with Lap.</p>${sel("type", "Record as", ["lap", "practice", "trial", "stage"], config.kind)}`,
      Sectors:
        '<strong id="sectorLive"></strong>' +
        btn("Sector", "Sector") +
        " " +
        sectors.map(fmt).join(" / "),
      Previous: value("Last lap", last),
      Best: value("Fastest in session", best),
      "Personal best": '<strong id="pb"></strong>Browser · matching conditions',
      Delta: '<strong id="delta"></strong>Last lap to personal best',
      Countdown: `<strong id="remaining"></strong>${field("duration", "Seconds", count.durationMs() / 1000 || 60, "number")}${controls(["Set countdown", count.isRunning() ? "Pause countdown" : "Run countdown", "Restart"])}`,
      Laps: `<strong id="lapCount"></strong>${controls(["− lap", "+ lap"])}`,
      Fuel: `<div class="fields">${[
        ["starting", "Starting L"],
        ["capacity", "Capacity L"],
        ["rate", "L per lap"],
        ["reserve", "Reserve L"],
        ["refuel", "Added L"],
      ]
        .map(([k, l]) => cf(k, l, "number"))
        .join("")}</div><p id="fuel"></p>`,
      Strategy:
        cf("stops", "Pit laps · comma separated") +
        cf("loss", "Seconds lost per stop", "number") +
        cf("alternative", "Alternative plan") +
        '<div id="plan"></div>',
      Position: `<div class="fields">${["grid", "position", "target", "field", "gap"].map((k, i) => cf(k, ["Start", "Current", "Target", "Competitors", "Gap to rival"][i], i === 4 ? "text" : "number")).join("")}</div>`,
      Stint:
        cf("life", "Expected tyre life · laps", "number") +
        cf("condition", "Condition notes") +
        '<p id="stint"></p><strong id="since"></strong>' +
        btn("newStint", "New stint") +
        session.stints
          .map(
            (s) =>
              `<p>${e(s.compound)} · ${e(s.laps)} laps · ${fmt(s.ms)} ${e(s.condition)}</p>`,
          )
          .join(""),
      History:
        laps
          .map(
            (l, i) =>
              `<p>${i + 1} &nbsp; <b>${fmt(l.timeMs)}</b> &nbsp; ${l.sectors.map(fmt).join(" / ")}</p>`,
          )
          .join("") || "Cross the line to mark your first lap.",
      "Stage notes":
        cf("objective", "Target time") + cf("stageNotes", "Pace notes"),
      Map: '<div id="map"></div>',
      Challenge: challengeList() + link(path("challenges"), "Set objective"),
      Vehicle: c ? vehicleInfo(c) : "Enter vehicle details above",
    };
    $("body").innerHTML =
      `<div class="tools">${sel("preset", "Dashboard", Object.keys(presets), preset)}${cf("distance", "Race distance · laps", "number")}${link(path("record"), "Enter time")}</div>
<details><summary>Choose instruments</summary>${Object.keys(content)
        .map(
          (key) =>
            `<label class="chip"><input type="checkbox" value="${key}" ${pins.includes(key) ? "checked" : ""}> ${key}</label>`,
        )
        .join("")}</details>
<div class="dash">${pins
        .filter((k) => Object.hasOwn(content, k))
        .map(
          (k) =>
            `<section class="card ${["Timing", "Map", "Fuel", "History"].includes(k) ? "wide" : ""}"><h3>${k}</h3>${content[k]}</section>`,
        )
        .join("")}</div>
${context()}<details><summary>Racing calculators</summary><div id="calc"></div></details>`;
    function refresh() {
      session.clock = clock.snapshot();
      session.count = count.snapshot();
      save();
      cancelAnimationFrame(frame);
      engine();
      bindConfig();
      exchange();
    }
    $("preset").onchange = () => {
      session.preset = $("preset").value;
      session.pins = null;
      if (!session.events)
        config.kind = session.preset === "Rally" ? "stage" : "lap";
      refresh();
    };
    all(".chip input").forEach(
      (x) =>
        (x.onchange = () => {
          session.pins = Object.keys(content).filter((k) =>
            all(".chip input").some((n) => n.checked && n.value === k),
          );
          refresh();
          app.querySelector(".chip input").closest("details").open = true;
        }),
    );
    if ($("type"))
      $("type").onchange = () => {
        if (session.events) {
          $("type").value = config.kind || "lap";
          return toast("Finish or reset before changing record type.");
        }
        config.kind = $("type").value;
        refresh();
      };
    function reset() {
      clock.reset();
      session.events = "";
      session.offset = session.stintTime = session.stintBase = 0;
      session.pits = [];
    }
    for (let op of [
      "Start",
      "Pause",
      "Resume",
      "Lap",
      "Sector",
      "Undo",
      "Reset",
      "Finish",
      "Set countdown",
      "Run countdown",
      "Pause countdown",
      "Restart",
      "− lap",
      "+ lap",
      "newStint",
    ])
      act(op, () => {
        if (["Start", "Resume"].includes(op)) clock.start();
        if (op === "Pause") clock.stop();
        if (["Lap", "Sector"].includes(op)) {
          if (
            !clock.isRunning() ||
            clock.elapsed() <= (clock.laps().at(-1)?.total || 0)
          )
            return toast("Start timing before marking a split");
          clock.lap();
          session.events += op[0];
        }
        if (op === "Undo") {
          session.events = session.events.slice(0, -1);
          clock.snapshot().lapTotals.pop();
        }
        if (
          op === "Reset" &&
          confirm("Reset this attempt and clear unsaved laps?")
        )
          reset();
        if (op === "Finish") {
          if (!laps.length) return toast("Mark a lap first");
          const sessionId = uid();
          let batch = laps.map((v, i) => ({
            ...row(),
            ...v,
            sessionId,
            lapNumber: i + 1,
            id: uid(),
            createdAt: new Date().toISOString(),
          }));
          const error = batch.flatMap(S.validateTime)[0];
          if (error) return toast(error);
          let previous = { ...session };
          reset();
          session.clock = clock.snapshot();
          try {
            store.addTimes(batch);
          } catch (error) {
            Object.assign(session, previous);
            clock.restore(previous.clock);
            return toast(error.message);
          }
          toast("Saved " + batch.length + " times");
        }
        if (
          op === "Set countdown" ||
          (op === "Run countdown" && !count.durationMs())
        ) {
          let ms = Math.round(1000 * Number($("duration").value));
          if (!(ms > 0 && Number.isSafeInteger(ms)))
            return toast("Enter positive seconds");
          count.setDuration(ms);
        }
        if (op === "Run countdown") count.start();
        if (op === "Pause countdown") count.pause();
        if (op === "Restart") {
          count.reset();
          count.start();
        }
        if (op.endsWith(" lap"))
          session.offset = Math.max(
            -laps.length,
            (session.offset || 0) + (op === "− lap" ? -1 : 1),
          );
        if (op === "newStint") {
          session.stints.push({
            id: uid(),
            compound: config.compound || "",
            condition: config.condition || "",
            laps: Math.max(0, complete - (session.stintBase || 0)),
            ms: clock.elapsed() - (session.stintTime || 0),
          });
          session.stintBase = complete;
          session.stintTime = clock.elapsed();
        }
        refresh();
      });
    function tick() {
      put("elapsed", fmt(clock.elapsed() - base));
      put(
        "sectorLive",
        fmt(clock.elapsed() - (clock.snapshot().lapTotals.at(-1) || 0)),
      );
      put("total", "Session  " + fmt(clock.elapsed()));
      put("since", fmt(clock.elapsed() - (session.stintTime || 0)));
      if ($("remaining")) {
        let remain = count.remaining();
        put("remaining", count.isFinished() ? "Finished" : fmt(remain));
      }
      if (
        (clock.isRunning() &&
          ($("elapsed") || $("sectorLive") || $("since"))) ||
        (count.isRunning() && $("remaining"))
      )
        frame = requestAnimationFrame(tick);
    }
    tick();
    estimates();
    calculators();
    if ($("map")) map(t, session);
    bindChallenges();
  }
  function put(id, text) {
    if ($(id)) $(id).textContent = text;
  }
  function estimates() {
    let v = row(),
      pb = store.personalBest(
        r.gameId,
        r.trackId,
        r.layout,
        r.carId,
        v.kind,
        v,
      );
    put("pb", pb ? fmt(pb.timeMs) : "—");
    put(
      "delta",
      pb && laps.length ? S.formatDelta(laps.at(-1).timeMs - pb.timeMs) : "—",
    );
    const n = (k) => Number(config[k] || 0),
      distance = n("distance"),
      left = Math.max(0, distance - complete);
    put(
      "lapCount",
      (distance && left === 0 ? "Finished" : "Lap " + (complete + 1)) +
        " · " +
        complete +
        " done · " +
        (distance ? left : "—") +
        " left",
    );
    let age = Math.max(0, complete - (session.stintBase || 0));
    put(
      "stint",
      (config.compound || "Tyres") +
        " · " +
        age +
        " laps · " +
        (n("life") ? Math.max(0, n("life") - age) : "—") +
        " estimated left",
    );
    let plan = raceFuel(
      distance,
      complete,
      n("starting"),
      n("rate"),
      n("reserve"),
      n("refuel"),
      n("capacity"),
    );
    put(
      "fuel",
      plan
        ? `Estimate · ${plan.fuel.toFixed(2)} L left · ${plan.range} laps · ${plan.need.toFixed(2)} L to finish with reserve · add ${plan.add.toFixed(2)} L total. ${plan.add ? "Pit by lap " + (complete + plan.range) : "No fuel stop needed."}`
        : "Enter race laps, starting fuel and consumption. Check tank capacity.",
    );
    if ($("plan")) {
      let stops = [
        ...new Set(
          (config.stops || "")
            .split(",")
            .map(Number)
            .filter(
              (x) =>
                Number.isInteger(x) && x > 0 && (!distance || x < distance),
            ),
        ),
      ].sort((a, b) => a - b);
      $("plan").innerHTML =
        `<p>Estimated loss · ${(stops.length * n("loss")).toFixed(2)} s</p>` +
        stops
          .map(
            (x) =>
              `<label><input type="checkbox" value="${x}" ${session.pits?.includes(x) ? "checked" : ""}> Stop at lap ${x}</label>`,
          )
          .join("");
      all("#plan input").forEach(
        (x) =>
          (x.onchange = () => {
            session.pits = all("#plan input:checked").map((n) => +n.value);
            save();
          }),
      );
    }
  }
  function calculators() {
    const formulas = [
      ["Average speed", ["km", "seconds"], (a, b) => (a * 3600) / b, "km/h"],
      [
        "Race duration",
        ["lap seconds", "laps", "total pit seconds"],
        (a, b, c) => a * b + c,
        "s",
      ],
      [
        "Target lap",
        ["race seconds", "laps", "total pit seconds"],
        (a, b, c) => (a - c) / b,
        "s",
      ],
      ["Fuel per lap", ["litres used", "laps"], (a, b) => a / b, "L/lap"],
      ["Pit loss", ["stops", "seconds per stop"], (a, b) => a * b, "s"],
      [
        "Lap difference",
        ["lap seconds", "reference seconds"],
        (a, b) => a - b,
        "s",
      ],
      ["Distance", ["miles"], (a) => a * 1.609344, "km"],
      ["Volume", ["US gallons"], (a) => a * 3.785411784, "L"],
    ];
    $("calc").innerHTML = grid(
      formulas.map(
        ([name, labels], i) =>
          `<div class="card"><h3>${name}</h3>${labels.map((l, j) => field("math" + i + j, l, "", "number")).join("")}<output></output></div>`,
      ),
    );
    all("#calc .card").forEach(
      (el, i) =>
        (el.oninput = () => {
          let [, labels, fn, unit] = formulas[i],
            values = [...el.querySelectorAll("input")].map(
              (n) => n.valueAsNumber,
            ),
            v = fn(...values);
          el.querySelector("output").textContent =
            values.every(
              (n, j) =>
                n >= 0 &&
                (!["laps", "stops"].includes(labels[j]) ||
                  Number.isInteger(n)) &&
                (![
                  "laps",
                  "seconds",
                  "lap seconds",
                  "reference seconds",
                ].includes(labels[j]) ||
                  n > 0),
            ) &&
            Number.isFinite(v) &&
            (v > 0 || i >= 4)
              ? v.toFixed(3) + " " + unit
              : "Check inputs";
        }),
    );
  }

  function vehicleInfo(v) {
    return `<div><h3>${e(v.name)}</h3><p>${e([v.manufacturer, v.generation, v.year, v.class, v.type].filter(Boolean).join(" · "))}</p>${[
      ["Game", v.gameStats],
      ["Real", v.realSpecs],
    ]
      .map(
        ([l, a]) =>
          l +
          " specs · " +
          (e(
            Object.entries(a || {})
              .map(([k, b]) => k + " " + b)
              .join(", "),
          ) || "unverified"),
      )
      .join(
        "<br>",
      )}<p>${link("game/" + v.gameId, by(games, v.gameId).title, "more")}</p></div>`;
  }
  function vehicle(id) {
    let v = by(cars, id);
    if (!v) return discovery("garage");
    let times = store.listTimes({ carId: id }),
      entries = Object.values(h.sessions).filter((s) => s.carId === id);
    app.innerHTML = `<h1>Garage</h1><div class="card">${vehicleInfo(v)}
${["stars", "driven", "compare"].map((key, i) => btn(key, (h[key].includes(id) ? "✓ " : "") + ["Favourite", "Driven", "Compare"][i])).join(" ")}
${link("setup/" + v.gameId + "//" + id, "New setup", "btn red")} ${link("engine/" + v.gameId + "//" + id, "Race Engineer")} ${link("garage", "View garage")}</div>
${section("Setup notebooks", entries.map((s) => s.setups.map((a) => `<p>${link("setup/" + s.gameId + "/" + s.trackId + "/" + s.carId + "/" + encodeURIComponent(s.platform) + "/" + encodeURIComponent(s.layout || ""), a.name)} ${e(a.notes)}</p>`).join("")).join(""))}
${section("Personal bests", pbList(times))}`;
    for (let k of ["stars", "driven", "compare"])
      act(k, () => {
        h[k] = h[k].includes(id) ? h[k].filter((x) => x !== id) : [...h[k], id];
        save();
        vehicle(id);
      });
  }
  function setup() {
    let items = session.setups,
      edit;
    $("body").innerHTML =
      `<div class="card">${field("name", "Configuration name")}<p>Record only settings your game supports. Include units for gear ratios, final drive, suspension, ride height, camber, toe, differential, aero, brake balance, tyre choice and pressures, fuel, traction control and ABS.</p>
<label>Settings and race notes<textarea id="values" rows="5"></textarea></label>
${btn("save", "Save setup", "red")} ${link(path("engine"), "Race Engineer")}</div>` +
      section(
        "Compare setups",
        grid(
          items.map(
            (a, i) =>
              `<div class="card"><h3>${e(a.name)}</h3><pre>${e(a.notes)}</pre>${btn("use" + i, "Apply")} ${btn("edit" + i, "Edit")} ${btn("copy" + i, "Duplicate")}</div>`,
          ),
        ),
      );
    items.forEach((a, i) => {
      act("use" + i, () => {
        config.setup = a.name + " · " + a.id;
        save();
        toast("Applied to session");
      });
      for (let k of ["edit", "copy"])
        act(k + i, () => {
          edit = k === "edit" ? a : null;
          $("name").value = a.name + (edit ? "" : " copy");
          $("values").value = a.notes;
          $("name").focus();
        });
    });
    act("save", () => {
      let name = $("name").value.trim();
      if (!name) return toast("Name the setup");
      let a = { ...r, id: uid(), name, notes: $("values").value };
      if (edit) Object.assign(edit, a);
      else items.push(a);
      config.setup = name + " · " + a.id;
      save();
      screen(r);
    });
  }
  function challengeList() {
    return session.challenges
      .map(
        (a, i) =>
          `<div class="card">${tag(a.type || "Custom")}<h3>${e(a.title)}</h3>${a.done ? "✓ Confirmed " + e(a.date) : btn("progress" + i, "+1 · " + (Number(a.progress) || 0)) + " " + btn("confirm" + i, "Confirm completion")}</div>`,
      )
      .join("");
  }
  function bindChallenges() {
    session.challenges.forEach((a, i) => {
      act("progress" + i, () => {
        a.progress = (Number(a.progress) || 0) + 1;
        save();
        screen(r);
      });
      act("confirm" + i, () => {
        a.done = true;
        a.date = date();
        save();
        screen(r);
      });
    });
  }
  function challenges() {
    const types = [
        "Consistency",
        "Target lap",
        "Improve PB",
        "Clean streak",
        "Vehicle",
        "Circuit mastery",
        "Endurance",
        "Time trial",
        "Custom",
      ],
      examples = [
        "Three clean laps within one second",
        "Set a lap under your target",
        "Beat your compatible best",
        "Complete five consecutive clean laps",
        "Drive this vehicle for ten laps",
        "Practise three different lines through one corner",
        "Drive for 30 minutes without resetting",
        "Complete a timed run with assists off",
        "",
      ];
    $("body").innerHTML =
      `<div class="card">${sel("choice", "Challenge type", types)}${field("goal", "Completion requirement", examples[0])}${btn("create", "Add challenge", "red")} ${link(path("engine"), "Start timing")}<p>Progress and completion are self-reported for this selection.</p></div>` +
      challengeList() +
      section(
        "Practice history",
        progress(
          store
            .listTimes()
            .filter((t) => t.kind === "practice" && keyOf(t) === keyOf(r)),
        ),
      );
    $("choice").onchange = () =>
      ($("goal").value = examples[$("choice").selectedIndex]);
    act("create", () => {
      let title = $("goal").value.trim();
      if (title) {
        session.challenges.push({
          id: uid(),
          title,
          type: $("choice").value,
          done: false,
        });
        config.objective = title;
        save();
        screen(r);
      }
    });
    bindChallenges();
  }
  function progress(rows) {
    return (
      rows
        .filter(store.isPersonalBest)
        .map((v) => {
          let a = store.progression(
              v.gameId,
              v.trackId,
              v.layout,
              v.carId,
              v.kind,
              v,
            ),
            b = a.filter((x) => x.isNewBest);
          return `<div class="card">${pbList([v])}${a.length} attempt${a.length === 1 ? "" : "s"} · ${b.length} best${b.length === 1 ? "" : "s"} · ${S.formatDelta(v.timeMs - a[0].timeMs)} from first<p>${b.map((x) => e(x.date) + " · " + fmt(x.timeMs)).join(" → ")}</p></div>`;
        })
        .join("") ||
      "Choose practice as the timing type to keep training separate."
    );
  }
  function map(track, s) {
    let el = $("map");
    if (!track?.map) {
      el.textContent = "No verified geometry for this circuit.";
      return;
    }
    let z = 1,
      x = 0,
      y = 0,
      drag,
      index = -1,
      points = s.markers;
    el.innerHTML = `<div class="plot" id="plot"></div>${btn("minus", "−")} ${btn("plus", "+")} ${btn("fit", "Fit")} ${btn("addPoint", "Place at centre")}
<p>${e(track.map.name)} · ${e(track.map.location)} · ${track.map.meters} m. Real layout, approximate start / finish. Game layouts may differ. Drag to pan or tap to add a point.</p>
<div id="point"></div>`;
    function draw() {
      $("plot").innerHTML = diagram(track, points);
      $("plot").firstChild.style.transform =
        `translate(${x}px,${y}px) scale(${z})`;
    }
    function show() {
      draw();
      let p = points[index];
      $("point").innerHTML =
        points
          .map((a, i) => btn("pick" + i, i + 1 + " · " + a.name))
          .join(" ") +
        (p
          ? `<div class="fields">${field("pointName", "Marker", p.name)}${sel("category", "Type", [...new Set(["Corner", "Sector", "Racing line", "Braking", "Overtake", "Hazard", "Position", "Custom", p.category])], p.category)}${field("note", "Notes", p.note)}</div>${btn("update", "Save point", "red")} ${btn("remove", "Remove")}`
          : "");
      points.forEach((a, i) =>
        act("pick" + i, () => {
          index = i;
          show();
        }),
      );
      act("update", () => {
        Object.assign(p, {
          name: $("pointName").value,
          category: $("category").value,
          note: $("note").value,
        });
        save();
        show();
        toast("Point saved");
      });
      act("remove", () => {
        points.splice(index, 1);
        index = -1;
        save();
        show();
      });
    }
    function add(px, py) {
      let loc = new DOMPoint(px, py).matrixTransform(
        $("plot").firstChild.getScreenCTM().inverse(),
      );
      if (
        points.length >= 128 ||
        Math.min(loc.x, loc.y) < 0 ||
        Math.max(loc.x, loc.y) > 600
      )
        return toast("Select a point inside the map");
      index = points.length;
      points.push({
        id: uid(),
        x: loc.x / 600,
        y: loc.y / 600,
        name: "Point " + (index + 1),
        category: "Corner",
        note: "",
      });
      save();
      show();
    }
    act("plus", () => {
      z = Math.min(8, z * 1.4);
      draw();
    });
    act("minus", () => {
      z = Math.max(1, z / 1.4);
      draw();
    });
    act("fit", () => {
      x = y = 0;
      z = 1;
      draw();
    });
    act("addPoint", () => {
      let box = $("plot").getBoundingClientRect();
      add(box.left + box.width / 2, box.top + box.height / 2);
    });
    $("plot").onpointerdown = (ev) => {
      drag = [
        ev.clientX,
        ev.clientY,
        x,
        y,
        ev.target.closest("[data-point]")?.dataset.point,
      ];
      $("plot").setPointerCapture(ev.pointerId);
    };
    $("plot").onpointermove = (ev) => {
      if (!drag) return;
      x = drag[2] + ev.clientX - drag[0];
      y = drag[3] + ev.clientY - drag[1];
      draw();
    };
    $("plot").onpointerup = (ev) => {
      if (drag && Math.hypot(x - drag[2], y - drag[3]) < 5) {
        if (drag[4] != null) {
          index = +drag[4];
          show();
        } else add(ev.clientX, ev.clientY);
      }
      drag = null;
    };
    $("plot").onpointercancel = () => (drag = null);
    show();
  }
  function exchange() {
    $("body").insertAdjacentHTML(
      "beforeend",
      `<details><summary>CARTLINK · setups and session exchange</summary><p>Use the same game, platform, circuit, layout and vehicle. Import merges new IDs and replaces matching settings. Local files only.</p>
${btn("exportSession", "Export session")}<label>Import session<input type="file" id="sessionFile" accept=".json"></label></details>`,
    );
    act("exportSession", () => {
      let times = store.listTimes().filter((v) => keyOf(v) === keyOf(r));
      download("race-" + g.id, {
        ...r,
        version: 1,
        format: "trackrecords.session",
        game: g,
        track: t,
        car: c,
        config,
        dashboard: { preset: session.preset, pins: session.pins },
        times,
        personalBests: times.filter(store.isPersonalBest),
        ...Object.fromEntries(
          ["markers", "setups", "challenges", "stints"].map((k) => [
            k,
            session[k],
          ]),
        ),
      });
    });
    $("sessionFile").onchange = async (ev) => {
      try {
        const file = ev.target.files[0];
        if (file.size > 2000000) throw Error();
        let data = JSON.parse(await file.text()),
          backup = store.exportBackup(),
          next = backup.hub.sessions[keyOf(r)];
        if (
          data.format !== "trackrecords.session" ||
          data.version !== 1 ||
          keyOf(data) !== keyOf(r) ||
          !data.config ||
          !Object.values(data.config).every((v) => typeof v === "string")
        )
          throw Error();
        for (let k of ["times", "markers", "setups", "challenges", "stints"]) {
          let arr = k === "times" ? backup.times : next[k];
          if (!Array.isArray(data[k])) throw Error();
          for (let item of data[k]) {
            if (
              !item.id ||
              typeof item.id !== "string" ||
              (k === "markers" && (!item.name || !item.category)) ||
              (k === "setups" && typeof item.name !== "string") ||
              (k === "challenges" && typeof item.title !== "string") ||
              (k === "times" && keyOf(item) !== keyOf(r)) ||
              (k === "markers" &&
                ![item.x, item.y].every(
                  (v) => Number.isFinite(v) && v >= 0 && v <= 1,
                ))
            )
              throw Error();
            if (!arr.some((v) => v.id === item.id)) arr.push(item);
          }
          if (k === "markers" && arr.length > 128) throw Error();
        }
        if (
          data.dashboard?.preset &&
          Object.hasOwn(presets, data.dashboard.preset)
        )
          next.preset = data.dashboard.preset;
        if (Array.isArray(data.dashboard?.pins))
          next.pins = data.dashboard.pins.filter((k) => typeof k === "string");
        next.config = { ...next.config, ...data.config };
        if (!store.importBackup(backup)) throw Error();
        location.reload();
      } catch {
        toast("Invalid session or mismatched selection. No changes saved.");
      }
    };
  }
  return {
    render(parts) {
      cancelAnimationFrame(frame);
      mode = parts[0];
      document.querySelectorAll("nav a").forEach((a) =>
        a.classList.toggle(
          "active",
          a.dataset.nav ===
            ({
              track: "tracks",
              game: "games",
              car: "garage",
              setup: "garage",
            }[mode] ?? mode),
        ),
      );
      if (store.locked()) {
        app.textContent =
          "Local data unreadable. Export the original file before restoring a valid backup.";
        return true;
      }
      if (["", "tracks", "games", "garage"].includes(mode))
        discovery(mode, decodeURIComponent(parts[1] || ""));
      else if (mode === "car") vehicle(parts[1]);
      else if (["record", "engine", "setup", "challenges"].includes(mode))
        screen(
          parts[1]
            ? {
                ...h.last,
                gameId: parts[1],
                trackId: parts[2],
                carId: parts[3],
                ...(parts[4]
                  ? {
                      platform: decodeURIComponent(parts[4]),
                      layout: decodeURIComponent(parts[5] || ""),
                    }
                  : {}),
              }
            : h.last || { gameId: "gran-turismo-7", trackId: "monza" },
        );
      else return false;
      return true;
    },
    game(id) {
      let game = by(games, id);
      if (!game) return;
      h.recent = [id, ...h.recent.filter((k) => k !== id)].slice(0, 4);
      save();
      app
        .querySelector("h1")
        .insertAdjacentHTML(
          "afterend",
          `<div class="card">${tag([game.year, game.developer, game.publisher].filter(Boolean).join(" · "))}<p>${e(game.guide)}</p>${link("engine/" + id, "Race Engineer", "btn red")} <a href="${e(game.sources[0])}">Title reference ↗</a><p>Partial catalogue · unlisted routes and vehicles can be entered manually.</p></div>`,
        );
    },
    track(id) {
      let track = by(tracks, id);
      if (!track) return;
      let obj =
        h.last?.trackId === id
          ? h.last
          : { gameId: track.presentations[0].gameId, trackId: id };
      select(obj);
      app
        .querySelector("h1")
        .insertAdjacentHTML(
          "afterend",
          `<div class="card"><p>${e([g.title, r.platform, r.layout, c?.name].filter(Boolean).join(" · "))}</p>${link(path("engine"), "Race Engineer", "btn red")} ${link(path("record"), "Record a time")}<div id="map"></div>${cf("circuitNotes", "Circuit notes")}</div>`,
        );
      map(track, session);
      bindConfig();
      all(".card h2").forEach((n, i) => {
        let p = track.presentations[i];
        if (p)
          n.insertAdjacentHTML(
            "afterend",
            link(
              "engine/" + p.gameId + "/" + id,
              "Time this circuit →",
              "more",
            ),
          );
      });
    },
    records() {
      app.insertAdjacentHTML(
        "beforeend",
        section("Personal best progression", progress(store.listTimes())) +
          section(
            "Confirmed challenges",
            Object.values(h.sessions)
              .flatMap((s) =>
                s.challenges
                  .filter((a) => a.done)
                  .map(
                    (a) =>
                      `<p>${e(by(games, s.gameId)?.title)} · ${e(a.title)} ${e(a.date)}</p>`,
                  ),
              )
              .join("") || link("challenges", "Find a challenge"),
          ),
      );
    },
  };
}
function raceFuel(distance, done, start, rate, reserve, added, capacity) {
  const fuel = start + added - done * rate,
    need = Math.max(0, distance - done) * rate + reserve;
  if (
    !Number.isInteger(distance) ||
    distance <= 0 ||
    rate <= 0 ||
    Math.min(start, reserve, added, capacity, fuel) < 0 ||
    (capacity && Math.max(start, fuel) > capacity)
  )
    return null;
  return {
    fuel,
    need,
    range: Math.floor(Math.max(0, fuel - reserve) / rate),
    add: Math.max(0, need - fuel),
  };
}
