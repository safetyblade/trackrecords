/*
 * TrackRecords — CARTLINK exposure.
 *
 * CARTLINK is the shared shape Johno's plugin sites use to expose
 * their data for CARTDECK. This adapter publishes the site's
 * reference context: the games pack, the tracks pack with its
 * canonical track mapping (one track record per circuit, with each
 * game's presentation of it), and the cars pack — so a time is
 * always read against the circuit identity it belongs to, whichever
 * game it was set in. It also publishes the reference bests pack:
 * the games' own benchmark standards, each entry flagged
 * "reference": true and carrying its label and source, in its own
 * section — reference data, never the visitor's data, and never
 * folded into the times summary.
 *
 * Because the visitor asks for it here, the feed also carries a
 * times summary: per game, track, layout and kind, the visitor's
 * personal best with the car named and the date it was set, and a
 * count of the times recorded. A cross game best is never computed:
 * times from different games are not directly competitive, and the
 * summary says so in its own fields — every best names its game.
 *
 * The visitor's times are their own record. The site never
 * publishes them anywhere by itself; this feed is produced only
 * when the visitor opens the CARTLINK feed view or downloads it.
 *
 * Feed shape (adapter version 1) — see README.md for the document.
 */
(function (global) {
  "use strict";

  var ADAPTER_VERSION = 1;

  function buildFeed(store, now) {
    var coverage = store.coverage();

    var games = store.listGames().map(function (g) {
      return {
        id: g.id,
        title: g.title,
        platforms: g.platforms,
        styleTags: g.styleTags,
        trackCount: coverage.tracksPerGame[g.id],
        carCount: coverage.carsPerGame[g.id],
      };
    });

    var tracks = store.listTracks().map(function (t) {
      return {
        id: t.id,
        canonicalName: t.canonicalName,
        real: t.real,
        presentations: t.presentations.map(function (p) {
          return { gameId: p.gameId, name: p.name, layouts: p.layouts };
        }),
      };
    });

    var cars = store.listCars().map(function (c) {
      return { id: c.id, gameId: c.gameId, name: c.name, class: c.class };
    });

    /*
     * The reference bests: the games' own standards, published as
     * reference data in their own section. Every entry is flagged
     * reference: true, names its game, track and car, and carries
     * the label of its standard and its source. They are not the
     * visitor's times, they never enter the times summary below,
     * and no cross game reference best is computed from them.
     */
    var referenceBests = store.listReferenceBests().map(function (r) {
      var car = r.carId ? store.carById(r.carId) : null;
      return {
        reference: true,
        id: r.id,
        gameId: r.gameId,
        trackId: r.trackId,
        layout: r.layout,
        carId: r.carId,
        carName: car ? car.name : r.carName,
        kind: r.kind,
        timeMs: r.timeMs,
        time: store.formatTime ? store.formatTime(r.timeMs) : null,
        label: r.label,
        source: r.source,
      };
    });

    /*
     * The times summary: one row per group the visitor has actually
     * run (game, track, layout, kind), carrying the personal best
     * per car — each best naming its game, track, layout and car,
     * so nothing in the feed ever reads as a cross game ranking.
     */
    var groups = {};
    store.listTimes().forEach(function (t) {
      var key = [t.gameId, t.trackId, t.layout || "", t.kind].join("|");
      if (!groups[key]) {
        groups[key] = {
          gameId: t.gameId,
          trackId: t.trackId,
          layout: t.layout,
          kind: t.kind,
          timeCount: 0,
          bestsByCar: store.bestsByCar(t.gameId, t.trackId, t.layout, t.kind),
        };
      }
      groups[key].timeCount += 1;
    });
    var timesSummary = Object.keys(groups)
      .sort()
      .map(function (key) {
        var g = groups[key];
        return {
          gameId: g.gameId,
          trackId: g.trackId,
          layout: g.layout,
          kind: g.kind,
          timeCount: g.timeCount,
          personalBests: g.bestsByCar.map(function (b) {
            var car = store.carById(b.carId);
            return {
              carId: b.carId,
              carName: car ? car.name : b.customCar || null,
              conditions: Object.fromEntries(
                [
                  "platform",
                  "edition",
                  "rules",
                  "vehicleClass",
                  "compound",
                  "weather",
                  "assists",
                  "method",
                  "setup",
                  "distance",
                  "customTrack",
                ].map((k) => [k, b[k]]),
              ),
              timeMs: b.timeMs,
              time: store.formatTime ? store.formatTime(b.timeMs) : null,
              date: b.date,
            };
          }),
        };
      });

    return {
      adapter: "cartlink",
      adapterVersion: ADAPTER_VERSION,
      site: "trackrecords",
      siteVersion: 1,
      gameStyle: "racing",
      generatedAt: (now || new Date()).toISOString(),
      coverage: coverage,
      games: games,
      tracks: tracks,
      cars: cars,
      referenceBests: referenceBests,
      timesSummary: timesSummary,
    };
  }

  var api = {
    ADAPTER_VERSION: ADAPTER_VERSION,
    buildFeed: buildFeed,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.TrackRecordsCartlink = api;
  }
})(typeof window !== "undefined" ? window : this);
