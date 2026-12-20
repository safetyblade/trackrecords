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
 * layout, car and kind. A cross game comparison is a line up, never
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
    window.setTimeout(function () { toast.classList.remove("show"); }, 2600);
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
    return p ? p.name : trackName(time.trackId);
  }

  /* One row of a times table. The game and car are always named —
   * on the track view that is what makes the comparison honest. */
  function timeRow(time, opts) {
    opts = opts || {};
    var pb = store.personalBest(time.gameId, time.trackId, time.layout, time.carId, time.kind);
    var isPb = store.isPersonalBest(time);
    var delta = "";
    if (pb && !isPb) {
      delta = '<span class="delta">' + esc(S.formatDelta(time.timeMs - pb.timeMs)) +
        " to your best</span>";
    }
    var conditions = [];
    if (time.layout) conditions.push(time.layout);
    if (time.assists) conditions.push("Assists: " + time.assists);
    if (time.weather) conditions.push("Weather: " + time.weather);
    return (
      "<tr>" +
      '<td class="time-value">' + esc(S.formatTime(time.timeMs)) +
      (isPb ? '<span class="pb-badge">PB</span>' : "") + "</td>" +
      "<td>" + esc(time.kind === "lap" ? "Lap" : "Race") + "</td>" +
      (opts.showGame ? "<td>" + esc(gameTitle(time.gameId)) + "</td>" : "") +
      (opts.showTrack ? "<td>" + esc(inGameTrackName(time)) + "</td>" : "") +
      "<td>" + esc(carName(time.carId)) + "</td>" +
      "<td>" + esc(time.date) + "</td>" +
      "<td>" + esc(conditions.join(" · ")) + " " + delta + "</td>" +
      (opts.deletable
        ? '<td><button type="button" class="btn btn-ghost delete-time" data-id="' +
          esc(time.id) + '">Delete</button></td>'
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
      times.map(function (t) { return timeRow(t, opts); }).join("") +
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

  function gameCard(game) {
    var cov = store.coverage();
    var mine = store.listTimes({ gameId: game.id });
    return (
      '<article class="card game-card">' +
      '<h3><a href="#/game/' + esc(game.id) + '">' + esc(game.title) + "</a></h3>" +
      '<p class="meta">' + esc(game.platforms.join(" · ")) + "</p>" +
      '<p class="tag-line">' + esc(game.styleTags.join(" · ")) + "</p>" +
      '<p class="meta">' + cov.tracksPerGame[game.id] + " tracks · " +
      cov.carsPerGame[game.id] + " cars in the pack</p>" +
      (mine.length
        ? '<p class="best-line">' + mine.length +
          (mine.length === 1 ? " time" : " times") + " recorded</p>"
        : "") +
      '<p><a href="#/game/' + esc(game.id) + '">View game</a></p>' +
      "</article>"
    );
  }

  function trackCard(track) {
    var mine = store.listTimes({ trackId: track.id });
    return (
      '<a class="card track-card" href="#/track/' + esc(track.id) + '">' +
      "<h3>" + esc(track.canonicalName) + "</h3>" +
      '<p class="meta">' + (track.real ? "Real circuit" : "Fictional circuit") +
      " · in " + track.presentations.length +
      (track.presentations.length === 1 ? " game" : " games") + "</p>" +
      (mine.length
        ? '<p class="best-line">' + mine.length +
          (mine.length === 1 ? " time" : " times") + " recorded</p>"
        : "") +
      "</a>"
    );
  }

  /* ------------------------------- home --------------------------- */
  function renderHome() {
    var cov = store.coverage();
    var latest = store.listTimes().slice(-5).reverse();
    var html =
      '<section class="intro">' +
      "<h1>Every track. Every game. One record.</h1>" +
      "<p>Record a lap or a race time once — game, track, car, date, " +
      "and the conditions that mattered — and TrackRecords keeps it " +
      "against your other times on the same track: in the same game, " +
      "and across the games that share a real track, each time " +
      "naming its game and car so the comparison stays honest.</p>" +
      '<p class="meta">' + cov.games + " games, " + cov.tracks +
      " tracks (" + cov.realTracks + " real circuits, " +
      cov.sharedRealTracks.length + " of them shared across games) and " +
      cov.cars + " cars in the packs.</p>" +
      '<p class="meta">The packs also carry ' + cov.referenceBests +
      " reference bests — the games' own gold targets and staff ghosts, " +
      "each with its source — across " + cov.referenceGames +
      " games and " + cov.referenceTracks + " tracks.</p>" +
      '<p><a class="btn" href="#/record">Record a time</a></p>' +
      '<div class="checker" aria-hidden="true"></div>' +
      "</section>";

    html += '<section><h2>Games in the pack</h2><div class="game-grid">';
    store.listGames().forEach(function (g) { html += gameCard(g); });
    html += "</div></section>";

    if (cov.sharedRealTracks.length) {
      html += '<section><h2>Real tracks shared across games</h2><div class="track-grid">';
      cov.sharedRealTracks.forEach(function (s) {
        html += trackCard(store.trackById(s.trackId));
      });
      html += "</div></section>";
    }

    html += "<section><h2>Your latest times</h2>";
    html += latest.length
      ? timesTable(latest, { showGame: true, showTrack: true })
      : '<p class="empty">No times yet. Record your first one and the record starts.</p>';
    html += "</section>";

    app.innerHTML = html;
  }

  /* ------------------------------ tracks -------------------------- */
  function renderTracks() {
    var html = "<h1>Tracks</h1>" +
      '<p class="meta">Every circuit in the pack. A real circuit is ' +
      "one record however many games present it; each game’s own " +
      "name for it is kept on the track’s page.</p>" +
      '<div class="track-grid">';
    store.listTracks().forEach(function (t) { html += trackCard(t); });
    html += "</div>";
    app.innerHTML = html;
  }

  /* --------------------------- track view ------------------------- */
  function renderTrack(trackId) {
    var track = store.trackById(trackId);
    if (!track) { renderTracks(); return; }
    var html =
      '<p class="crumb"><a href="#/tracks">All tracks</a></p>' +
      "<h1>" + esc(track.canonicalName) + "</h1>" +
      '<p class="meta">' + (track.real ? "Real circuit" : "Fictional circuit") +
      " · presented by " + track.presentations.length +
      (track.presentations.length === 1 ? " game" : " games") + "</p>" +
      "<p>Your times on this track, lined up game by game. Times " +
      "from different games are shown side by side as your record, " +
      "never ranked against each other — each one names its game " +
      "and its car.</p>";
    if (store.listReferenceBests({ trackId: track.id }).length) {
      html += "<p>Where a game sets its own standard on this track — " +
        "a licence gold target, a staff ghost — it is shown under that " +
        "game, labelled Reference, beside your times. Reference bests " +
        "are the games' standards, never merged into your personal " +
        "bests, and no cross game reference best exists.</p>";
    }

    track.presentations.forEach(function (p) {
      var game = store.gameById(p.gameId);
      var times = store.listTimes({ gameId: p.gameId, trackId: track.id });
      html += '<section class="card"><h2>' + esc(game.title) + "</h2>" +
        '<p class="meta">In this game: ' + esc(p.name) +
        (p.layouts.length ? " · layouts: " + esc(p.layouts.join(", ")) : "") + "</p>";
      /* Personal bests per car in this game, per layout and kind:
         one line per group that has actually been run. */
      var layoutsRun = [null];
      times.forEach(function (t) {
        if (t.layout && layoutsRun.indexOf(t.layout) === -1) layoutsRun.push(t.layout);
      });
      layoutsRun.forEach(function (layout) {
        ["lap", "race"].forEach(function (kind) {
          var bests = store.bestsByCar(p.gameId, track.id, layout, kind);
          if (bests.length) {
            html += '<p class="best-line">Personal bests' +
              (layout ? ", " + esc(layout) : "") + ", " + kind + ": " +
              bests.map(function (b) {
                return esc(carName(b.carId)) + " " + esc(S.formatTime(b.timeMs)) +
                  " (" + esc(b.date) + ")";
              }).join(" · ") + "</p>";
          }
        });
      });
      /* The game's own standards on this track, labelled Reference:
         shown beside the visitor's times, never inside them. */
      store.listReferenceBests({ gameId: p.gameId, trackId: track.id })
        .forEach(function (r) {
          var car = r.carId ? carName(r.carId) : r.carName;
          html += '<p class="ref-line"><span class="ref-badge">Reference</span> ' +
            esc(r.label) + (r.layout ? ", " + esc(r.layout) : "") +
            ", " + r.kind + ": " + esc(car) + ' <span class="time-value">' +
            esc(S.formatTime(r.timeMs)) + "</span> " +
            '<span class="meta">' + esc(r.source) + "</span></p>";
        });
      html += timesTable(times.slice().reverse(), {});
      html += "</section>";
    });

    app.innerHTML = html;
  }

  /* ---------------------------- game view ------------------------- */
  function renderGame(gameId) {
    var game = store.gameById(gameId);
    if (!game) { renderHome(); return; }
    var tracks = store.tracksForGame(gameId);
    var cars = store.carsForGame(gameId);
    var html =
      '<p class="crumb"><a href="#/">All games</a></p>' +
      "<h1>" + esc(game.title) + "</h1>" +
      '<p class="meta">' + esc(game.platforms.join(" · ")) + " · " +
      esc(game.styleTags.join(" · ")) + "</p>" +
      '<p><a class="btn" href="#/record">Record a time in this game</a></p>';

    html += '<section><h2>Tracks in this game</h2><div class="track-grid">';
    tracks.forEach(function (t) {
      var p = store.presentationFor(t.id, gameId);
      var mine = store.listTimes({ gameId: gameId, trackId: t.id });
      html +=
        '<a class="card track-card" href="#/track/' + esc(t.id) + '">' +
        "<h3>" + esc(p.name) + "</h3>" +
        '<p class="meta">' + (t.real ? "Real circuit · " : "Fictional · ") +
        esc(t.canonicalName) + "</p>" +
        (mine.length
          ? '<p class="best-line">' + mine.length +
            (mine.length === 1 ? " time" : " times") + " recorded</p>"
          : "") +
        "</a>";
    });
    html += "</div></section>";

    html += '<section><h2>Cars in the pack for this game</h2><ul>';
    cars.forEach(function (c) {
      html += "<li>" + esc(c.name) +
        (c.class ? ' <span class="meta">· ' + esc(c.class) + "</span>" : "") + "</li>";
    });
    html += "</ul></section>";

    /* The game's own benchmark standards, in their own section:
       reference data, never part of the visitor's times. */
    var refs = store.listReferenceBests({ gameId: gameId });
    if (refs.length) {
      html += "<section><h2>Reference bests in this game</h2>" +
        "<p>The game's own benchmark standards — licence gold targets " +
        "and staff ghosts — each with its source. They are reference " +
        "data: shown beside your times, never merged into your " +
        "personal bests.</p>" +
        '<table class="times"><thead><tr><th>Track</th><th>Standard</th>' +
        "<th>Car</th><th>Kind</th><th>Time</th><th>Source</th></tr></thead><tbody>";
      refs.forEach(function (r) {
        var p = store.presentationFor(r.trackId, gameId);
        var car = r.carId ? carName(r.carId) : r.carName;
        html += "<tr><td>" + esc(p ? p.name : trackName(r.trackId)) + "</td>" +
          "<td>" + esc(r.label) + "</td>" +
          "<td>" + esc(car) + "</td>" +
          "<td>" + (r.kind === "lap" ? "Lap" : "Race") + "</td>" +
          '<td class="time-value">' + esc(S.formatTime(r.timeMs)) + "</td>" +
          '<td class="meta">' + esc(r.source) + "</td></tr>";
      });
      html += "</tbody></table></section>";
    }

    html += "<section><h2>Your times in this game</h2>";
    var mine = store.listTimes({ gameId: gameId });
    html += timesTable(mine.slice().reverse(), { showTrack: true, deletable: true });
    html += "</section>";

    app.innerHTML = html;
    wireDeleteButtons(function () { renderGame(gameId); });
  }

  /* ----------------------------- record --------------------------- */
  function today() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  function renderRecord() {
    var games = store.listGames();
    var html =
      "<h1>Record a time</h1>" +
      "<p>Manual entry, as you set it. Times are stored in " +
      "milliseconds and shown back to you formatted; type the time " +
      "as the game showed it — 1:23.456, 83.5, or 2:03:04.5 all " +
      "read correctly.</p>" +
      '<form id="record-form" class="record-form">' +
      '<label><span>Game</span><select id="f-game">' +
      games.map(function (g) {
        return '<option value="' + esc(g.id) + '">' + esc(g.title) + "</option>";
      }).join("") +
      "</select></label>" +
      '<label><span>Track</span><select id="f-track"></select></label>' +
      '<label id="f-layout-wrap" hidden><span>Layout</span><select id="f-layout"></select></label>' +
      '<label><span>Car</span><select id="f-car"></select></label>' +
      '<div class="kind-row" role="radiogroup" aria-label="Kind">' +
      '<label><input type="radio" name="f-kind" value="lap" checked> Lap time</label>' +
      '<label><input type="radio" name="f-kind" value="race"> Full race time</label>' +
      "</div>" +
      '<label><span>Time</span><input type="text" id="f-time" ' +
      'placeholder="1:23.456" autocomplete="off" required>' +
      '<span class="parse-preview" id="f-time-preview"></span></label>' +
      '<label><span>Date</span><input type="date" id="f-date" value="' + today() + '" required></label>' +
      '<label><span>Assists (optional)</span><input type="text" id="f-assists" ' +
      'placeholder="e.g. ABS on, racing line off"></label>' +
      '<label><span>Weather (optional)</span><input type="text" id="f-weather" ' +
      'placeholder="e.g. dry, wet, night"></label>' +
      '<p class="form-error" id="f-error" role="alert"></p>' +
      '<p><button type="submit" class="btn">Save time</button></p>' +
      "</form>";
    app.innerHTML = html;
    wireRecordForm();
  }

  function wireRecordForm() {
    var gameSel = document.getElementById("f-game");
    var trackSel = document.getElementById("f-track");
    var layoutWrap = document.getElementById("f-layout-wrap");
    var layoutSel = document.getElementById("f-layout");
    var carSel = document.getElementById("f-car");
    var timeInput = document.getElementById("f-time");
    var preview = document.getElementById("f-time-preview");

    function fillTracks() {
      var tracks = store.tracksForGame(gameSel.value);
      trackSel.innerHTML = tracks.map(function (t) {
        var p = store.presentationFor(t.id, gameSel.value);
        return '<option value="' + esc(t.id) + '">' + esc(p.name) + "</option>";
      }).join("");
      fillLayouts();
      fillCars();
    }
    function fillLayouts() {
      var p = store.presentationFor(trackSel.value, gameSel.value);
      var layouts = p ? p.layouts : [];
      if (layouts.length) {
        layoutSel.innerHTML = layouts.map(function (l) {
          return '<option value="' + esc(l) + '">' + esc(l) + "</option>";
        }).join("");
        layoutWrap.hidden = false;
      } else {
        layoutSel.innerHTML = "";
        layoutWrap.hidden = true;
      }
    }
    function fillCars() {
      var cars = store.carsForGame(gameSel.value);
      carSel.innerHTML = cars.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) +
          (c.class ? " · " + esc(c.class) : "") + "</option>";
      }).join("");
    }

    gameSel.addEventListener("change", fillTracks);
    trackSel.addEventListener("change", fillLayouts);
    timeInput.addEventListener("input", function () {
      var ms = S.parseTime(timeInput.value);
      preview.textContent = ms === null
        ? (timeInput.value.trim() ? "That does not read as a time yet." : "")
        : "Reads as " + S.formatTime(ms) + " (" + ms + " ms)";
    });
    fillTracks();

    document.getElementById("record-form").addEventListener("submit", function (event) {
      event.preventDefault();
      var error = document.getElementById("f-error");
      var ms = S.parseTime(timeInput.value);
      if (ms === null) {
        error.textContent = "Enter the time as the game showed it, such as 1:23.456.";
        return;
      }
      var p = store.presentationFor(trackSel.value, gameSel.value);
      var layout = p && p.layouts.length ? layoutSel.value : null;
      try {
        var saved = store.addTime({
          gameId: gameSel.value,
          trackId: trackSel.value,
          layout: layout,
          carId: carSel.value,
          kind: document.querySelector('input[name="f-kind"]:checked').value,
          timeMs: ms,
          date: document.getElementById("f-date").value,
          assists: document.getElementById("f-assists").value,
          weather: document.getElementById("f-weather").value
        });
        showToast("Time saved: " + S.formatTime(saved.timeMs) + " at " +
          inGameTrackName(saved) + ".");
        window.location.hash = "#/track/" + saved.trackId;
      } catch (e) {
        error.textContent = e.message;
      }
    });
  }

  /* ------------------------------ times --------------------------- */
  function renderTimes() {
    var all = store.listTimes().slice().reverse();
    var html = "<h1>Your times</h1>" +
      "<p>Your whole record, newest first. A PB badge marks the best " +
      "in its own group: same game, track, layout, car and kind.</p>";
    html += timesTable(all, { showGame: true, showTrack: true, deletable: true });
    app.innerHTML = html;
    wireDeleteButtons(renderTimes);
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
      '<pre class="feed">' + esc(JSON.stringify(feed, null, 2)) + "</pre>";
    document.getElementById("download-feed").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(feed, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "trackrecords-cartlink-feed.json";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function route() {
    var hash = window.location.hash || "#/";
    var parts = hash.replace(/^#\//, "").split("/");
    if (parts[0] === "tracks") {
      renderTracks();
    } else if (parts[0] === "track" && parts[1]) {
      renderTrack(parts[1]);
    } else if (parts[0] === "game" && parts[1]) {
      renderGame(parts[1]);
    } else if (parts[0] === "record") {
      renderRecord();
    } else if (parts[0] === "times") {
      renderTimes();
    } else if (parts[0] === "feed") {
      renderFeed();
    } else {
      renderHome();
    }
    app.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* Backup controls in the header. */
  document.getElementById("export-btn").addEventListener("click", function () {
    var backup = store.exportBackup();
    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "trackrecords-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup downloaded.");
  });

  document.getElementById("import-input").addEventListener("change", function (event) {
    var file = event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var backup = JSON.parse(reader.result);
        if (store.importBackup(backup)) {
          showToast("Backup restored.");
          route();
        } else {
          showToast("That file is not a TrackRecords backup for these packs.");
        }
      } catch (e) {
        showToast("That file could not be read as JSON.");
      }
      event.target.value = "";
    };
    reader.readAsText(file);
  });

  window.addEventListener("hashchange", route);
  route();
})();
