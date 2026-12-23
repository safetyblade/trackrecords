/*
 * TrackRecords — interface.
 *
 * Hash routes:
 *   #/                  home: the coverage register, the games, the
 *                       shared real tracks, and your latest times
 *   #/tracks            every track in the pack
 *   #/track/<id>        one track: its presentations across games,
 *                       and your times on it in each game, side by
 *                       side — every time naming its game and car
 *   #/game/<id>         one game: its tracks and cars, your times
 *                       and personal bests in it
 *   #/record            the manual entry form
 *   #/times             your whole record, newest first
 *   #/feed              the CARTLINK feed, built in the browser
 *
 * Times are compared only inside their own group — same game, track,
 * layout, vehicle, kind, timing method and conditions. A cross game comparison is a line up, never
 * a ranking: the track view names the game and the car on every
 * time it shows, and nothing anywhere adds times from different
 * games together.
 */
(function () {
  "use strict";

  var S = window.TrackRecordsStore;
  var store = S.createStore(window.localStorage);
  var app = document.getElementById("app");
  var toast = document.getElementById("toast");

  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(function () {
      toast.classList.remove("show");
    }, 2600);
  }

  function gameTitle(id) {
    var g = store.gameById(id);
    return g ? g.title : id;
  }
  function trackName(id) {
    var t = store.trackById(id);
    return t ? t.canonicalName : id;
  }
  function carName(id) {
    var c = store.carById(id);
    return c ? c.name : id;
  }
  function inGameTrackName(time) {
    var p = store.presentationFor(time.trackId, time.gameId);
    return p ? p.name : time.customTrack || trackName(time.trackId);
  }

  /* One row of a times table. The game and car are always named —
   * on the track view that is what makes the comparison honest. */
  function timeRow(time, opts) {
    opts = opts || {};
    var pb = store.personalBest(
      time.gameId,
      time.trackId,
      time.layout,
      time.carId,
      time.kind,
      time,
    );
    var isPb = store.isPersonalBest(time);
    var delta = "";
    if (pb && !isPb) {
      delta =
        '<span class="delta">' +
        esc(S.formatDelta(time.timeMs - pb.timeMs)) +
        " to your best</span>";
    }
    var conditions = [
      time.platform,
      time.edition,
      time.rules,
      time.lapNumber ? "Lap " + time.lapNumber : "",
      time.method || "legacy manual",
      time.vehicleClass,
      time.compound,
      time.setup,
      time.distance,
      time.result,
      time.notes,
      time.sectors?.map(S.formatTime).join(" / "),
    ].filter(Boolean);
    if (time.layout) conditions.push(time.layout);
    if (time.assists) conditions.push("Assists: " + time.assists);
    if (time.weather) conditions.push("Weather: " + time.weather);
    return (
      "<tr>" +
      '<td class="time-value">' +
      esc(S.formatTime(time.timeMs)) +
      (isPb ? '<span class="pb-badge">PB</span>' : "") +
      "</td>" +
      "<td>" +
      esc(time.kind) +
      "</td>" +
      (opts.showGame ? "<td>" + esc(gameTitle(time.gameId)) + "</td>" : "") +
      (opts.showTrack ? "<td>" + esc(inGameTrackName(time)) + "</td>" : "") +
      "<td>" +
      esc(time.customCar || carName(time.carId)) +
      "</td>" +
      "<td>" +
      esc(time.date) +
      "</td>" +
      "<td>" +
      esc(conditions.join(" · ")) +
      " " +
      delta +
      "</td>" +
      (opts.deletable
        ? '<td><button type="button" class="btn btn-ghost delete-time" data-id="' +
          esc(time.id) +
          '">Delete</button></td>'
        : "") +
      "</tr>"
    );
  }

  function timesTable(times, opts) {
    if (!times.length) return '<p class="empty">No times recorded yet.</p>';
    return (
      '<table class="times"><thead><tr><th>Time</th><th>Kind</th>' +
      (opts.showGame ? "<th>Game</th>" : "") +
      (opts.showTrack ? "<th>Track</th>" : "") +
      "<th>Car</th><th>Date</th><th>Conditions</th>" +
      (opts.deletable ? "<th></th>" : "") +
      "</tr></thead><tbody>" +
      times
        .map(function (t) {
          return timeRow(t, opts);
        })
        .join("") +
      "</tbody></table>"
    );
  }

  function wireDeleteButtons(rerender) {
    app.querySelectorAll(".delete-time").forEach(function (btn) {
      btn.addEventListener("click", function () {
        store.removeTime(btn.getAttribute("data-id"));
        showToast("Time deleted.");
        rerender();
      });
    });
  }

  function renderTrack(trackId) {
    var track = store.trackById(trackId);
    if (!track) {
      location.hash = "#/tracks";
      return;
    }
    var html =
      '<p class="crumb"><a href="#/tracks">All tracks</a></p>' +
      "<h1>" +
      esc(track.canonicalName) +
      "</h1>" +
      '<p class="meta">' +
      (track.real ? "Real circuit" : "Fictional circuit") +
      " · presented by " +
      track.presentations.length +
      (track.presentations.length === 1 ? " game" : " games") +
      "</p>" +
      "<p>Your times on this track, lined up game by game. Times " +
      "from different games are shown side by side as your record, " +
      "never ranked against each other — each one names its game " +
      "and its car.</p>";
    if (store.listReferenceBests({ trackId: track.id }).length) {
      html +=
        "<p>Where a game sets its own standard on this track — " +
        "a licence gold target, a staff ghost — it is shown under that " +
        "game, labelled Reference, beside your times. Reference bests " +
        "are the games' standards, never merged into your personal " +
        "bests, and no cross game reference best exists.</p>";
    }

    track.presentations.forEach(function (p) {
      var game = store.gameById(p.gameId);
      var times = store.listTimes({ gameId: p.gameId, trackId: track.id });
      html +=
        '<section class="card"><h2>' +
        esc(game.title) +
        "</h2>" +
        '<p class="meta">In this game: ' +
        esc(p.name) +
        (p.layouts.length ? " · layouts: " + esc(p.layouts.join(", ")) : "") +
        "</p>";
      /* Personal bests per car in this game, per layout and kind:
         one line per group that has actually been run. */
      var layoutsRun = [null];
      times.forEach(function (t) {
        if (t.layout && layoutsRun.indexOf(t.layout) === -1)
          layoutsRun.push(t.layout);
      });
      layoutsRun.forEach(function (layout) {
        ["lap", "race", "stage", "trial", "practice"].forEach(function (kind) {
          var bests = store.bestsByCar(p.gameId, track.id, layout, kind);
          if (bests.length) {
            html +=
              '<p class="best-line">Personal bests' +
              (layout ? ", " + esc(layout) : "") +
              ", " +
              kind +
              ": " +
              bests
                .map(function (b) {
                  return (
                    esc(
                      (b.customCar || carName(b.carId)) +
                        " · " +
                        [
                          b.platform,
                          b.rules,
                          b.method || "legacy",
                          b.edition,
                          b.compound,
                          b.setup,
                          b.weather,
                          b.assists,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                    ) +
                    " " +
                    esc(S.formatTime(b.timeMs)) +
                    " (" +
                    esc(b.date) +
                    ")"
                  );
                })
                .join(" · ") +
              "</p>";
          }
        });
      });
      /* The game's own standards on this track, labelled Reference:
         shown beside the visitor's times, never inside them. */
      store
        .listReferenceBests({ gameId: p.gameId, trackId: track.id })
        .forEach(function (r) {
          var car = r.carId ? carName(r.carId) : r.carName;
          html +=
            '<p class="ref-line"><span class="ref-badge">Reference</span> ' +
            esc(r.label) +
            (r.layout ? ", " + esc(r.layout) : "") +
            ", " +
            r.kind +
            ": " +
            esc(car) +
            ' <span class="time-value">' +
            esc(S.formatTime(r.timeMs)) +
            "</span> " +
            '<span class="meta">' +
            esc(r.source) +
            "</span></p>";
        });
      html += timesTable(times.slice().reverse(), {});
      html += "</section>";
    });

    app.innerHTML = html;
  }

  /* ---------------------------- game view ------------------------- */
  function renderGame(gameId) {
    var game = store.gameById(gameId);
    if (!game) {
      location.hash = "#/";
      return;
    }
    var tracks = store.tracksForGame(gameId);
    var cars = store.carsForGame(gameId);
    var html =
      '<p class="crumb"><a href="#/">All games</a></p>' +
      "<h1>" +
      esc(game.title) +
      "</h1>" +
      '<p class="meta">' +
      esc(game.platforms.join(" · ")) +
      " · " +
      esc(game.styleTags.join(" · ")) +
      "</p>" +
      '<p><a class="btn" href="#/record/' +
      game.id +
      '">Record a time in this game</a></p>';

    html += '<section><h2>Tracks in this game</h2><div class="track-grid">';
    tracks.forEach(function (t) {
      var p = store.presentationFor(t.id, gameId);
      var mine = store.listTimes({ gameId: gameId, trackId: t.id });
      html +=
        '<a class="card track-card" href="#/track/' +
        esc(t.id) +
        '">' +
        "<h3>" +
        esc(p.name) +
        "</h3>" +
        '<p class="meta">' +
        (t.real ? "Real circuit · " : "Fictional · ") +
        esc(t.canonicalName) +
        "</p>" +
        (mine.length
          ? '<p class="best-line">' +
            mine.length +
            (mine.length === 1 ? " time" : " times") +
            " recorded</p>"
          : "") +
        "</a>";
    });
    html += "</div></section>";

    html += "<section><h2>Cars in the pack for this game</h2><ul>";
    cars.forEach(function (c) {
      html +=
        '<li><a href="#/car/' +
        c.id +
        '">' +
        esc(c.name) +
        "</a>" +
        (c.class ? ' <span class="meta">· ' + esc(c.class) + "</span>" : "") +
        "</li>";
    });
    html += "</ul></section>";

    /* The game's own benchmark standards, in their own section:
       reference data, never part of the visitor's times. */
    var refs = store.listReferenceBests({ gameId: gameId });
    if (refs.length) {
      html +=
        "<section><h2>Reference bests in this game</h2>" +
        "<p>The game's own benchmark standards — licence gold targets " +
        "and staff ghosts — each with its source. They are reference " +
        "data: shown beside your times, never merged into your " +
        "personal bests.</p>" +
        '<table class="times"><thead><tr><th>Track</th><th>Standard</th>' +
        "<th>Car</th><th>Kind</th><th>Time</th><th>Source</th></tr></thead><tbody>";
      refs.forEach(function (r) {
        var p = store.presentationFor(r.trackId, gameId);
        var car = r.carId ? carName(r.carId) : r.carName;
        html +=
          "<tr><td>" +
          esc(p ? p.name : time.customTrack || trackName(r.trackId)) +
          "</td>" +
          "<td>" +
          esc(r.label) +
          "</td>" +
          "<td>" +
          esc(car) +
          "</td>" +
          "<td>" +
          (r.kind === "lap" ? "Lap" : "Race") +
          "</td>" +
          '<td class="time-value">' +
          esc(S.formatTime(r.timeMs)) +
          "</td>" +
          '<td class="meta">' +
          esc(r.source) +
          "</td></tr>";
      });
      html += "</tbody></table></section>";
    }

    html += "<section><h2>Your times in this game</h2>";
    var mine = store.listTimes({ gameId: gameId });
    html += timesTable(mine.slice().reverse(), {
      showTrack: true,
      deletable: true,
    });
    html += "</section>";

    app.innerHTML = html;
    wireDeleteButtons(route);
  }

  /* ----------------------------- record --------------------------- */
  function renderTimes() {
    var all = store.listTimes().slice().reverse();
    var html =
      "<h1>My Records</h1>" +
      "<p>Your whole record, newest first. A PB badge marks the best " +
      "in its own group: same game, track, layout, vehicle, kind, timing method and conditions.</p>";
    html += timesTable(all, {
      showGame: true,
      showTrack: true,
      deletable: true,
    });
    app.innerHTML = html;
    wireDeleteButtons(route);
  }

  /* ------------------------------- feed --------------------------- */
  function renderFeed() {
    var feed = window.TrackRecordsCartlink.buildFeed(store);
    app.innerHTML =
      "<h1>CARTLINK feed</h1>" +
      "<p>This is the data TrackRecords exposes for CARTDECK, built " +
      "in your browser from the packs and your own times: game, " +
      "track and car identities with the canonical track mapping, " +
      "the reference bests pack — the games' own standards, each " +
      "entry flagged as reference data with its source — and a " +
      "summary of your times with your personal bests per " +
      "track. Every best in the summary names its game and car; no " +
      "cross game best is computed, because times from different " +
      "games are not directly competitive. The feed exists only " +
      "here, when you ask for it.</p>" +
      '<p><button type="button" class="btn" id="download-feed">Download feed as JSON</button></p>' +
      '<pre class="feed">' +
      esc(JSON.stringify(feed, null, 2)) +
      "</pre>";
    document
      .getElementById("download-feed")
      .addEventListener("click", function () {
        var blob = new Blob([JSON.stringify(feed, null, 2)], {
          type: "application/json",
        });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "trackrecords-cartlink-feed.json";
        a.click();
        URL.revokeObjectURL(url);
      });
  }

  const race = RaceUI(store, app, esc, showToast, route);
  function route() {
    var hash = window.location.hash || "#/";
    var parts = hash.replace(/^#\//, "").split("/");
    if (race.render(parts)) {
    } else if (parts[0] === "track" && parts[1]) {
      renderTrack(parts[1]);
      race.track(parts[1]);
    } else if (parts[0] === "game" && parts[1]) {
      renderGame(parts[1]);
      race.game(parts[1]);
    } else if (parts[0] === "times") {
      renderTimes();
      race.records();
    } else if (parts[0] === "feed") {
      renderFeed();
    } else {
      location.hash = "#/";
    }
    app.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* Backup controls in the header. */
  document.getElementById("export-btn").addEventListener("click", function () {
    var backup = store.exportBackup();
    var blob = new Blob(
      [store.locked() ? store.raw() : JSON.stringify(backup, null, 2)],
      { type: "application/json" },
    );
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "trackrecords-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup downloaded.");
  });

  document
    .getElementById("import-input")
    .addEventListener("change", function (event) {
      var file = event.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var backup = JSON.parse(reader.result);
          if (
            !confirm("Replace all local records and settings with this backup?")
          )
            return;
          if (store.importBackup(backup)) {
            showToast("Backup restored.");
            location.reload();
          } else {
            showToast(
              "That file is not a TrackRecords backup for these packs.",
            );
          }
        } catch (e) {
          showToast("That file could not be read as JSON.");
        }
        event.target.value = "";
      };
      reader.readAsText(file);
    });

  if (navigator.serviceWorker) navigator.serviceWorker.register("./sw.js");
  window.addEventListener("hashchange", route);
  route();
})();
