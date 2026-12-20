/*
 * TrackRecords — DOM test.
 *
 * Drives the real page in jsdom: loads index.html and the shipped
 * scripts, then walks the routes a visitor walks — home, the track
 * register, a shared real track's page, and the record form — and
 * records a time through the actual form, checking that it lands in
 * localStorage, is marked as a personal best, and shows on the
 * track's cross game page with its game and car named.
 *
 * Run (the site must be served, as app.js expects a browser):
 *   python3 -m http.server 8140 --directory . &
 *   NODE_PATH=<path-to-jsdom>/node_modules node tests/dom-test.js
 * Override the origin with TRACKRECORDS_ORIGIN if needed.
 */
"use strict";

const assert = require("node:assert");
const { JSDOM } = require("jsdom");

const ORIGIN = process.env.TRACKRECORDS_ORIGIN || "http://127.0.0.1:8140";

let passed = 0;
function ok(name) {
  passed += 1;
  console.log("ok - " + name);
}

function tick(window, ms) {
  return new Promise((r) => setTimeout(r, ms || 60));
}

async function main() {
  const dom = await JSDOM.fromURL(ORIGIN + "/index.html", {
    resources: "usable",
    runScripts: "dangerously",
    pretendToBeVisual: true
  });
  const { window } = dom;
  await new Promise((resolve) => {
    if (window.document.readyState === "complete") resolve();
    else window.addEventListener("load", resolve);
  });
  await tick(window);

  const doc = window.document;
  const main = doc.getElementById("app");

  assert.ok(main.textContent.includes("9 games, 26 tracks"), "home states coverage from the packs");
  assert.ok(main.textContent.includes("14 real circuits"), "home counts the real circuits");
  assert.ok(main.textContent.includes("Gran Turismo 7"), "home lists pack games");
  assert.ok(main.textContent.includes("WeatherTech Raceway Laguna Seca"),
    "home shows the shared real tracks");
  ok("home renders the coverage register, games and shared tracks");

  window.location.hash = "#/tracks";
  await tick(window);
  assert.strictEqual(main.querySelectorAll(".track-card").length, 26,
    "track register shows every track in the pack");
  ok("track register lists all 26 tracks");

  /* Record a time through the real form: Gran Turismo 7, Brands
     Hatch Grand Prix layout, in the Mazda 787B. */
  window.location.hash = "#/record";
  await tick(window);
  const gameSel = doc.getElementById("f-game");
  gameSel.value = "gran-turismo-7";
  gameSel.dispatchEvent(new window.Event("change", { bubbles: true }));
  await tick(window, 20);
  const trackSel = doc.getElementById("f-track");
  trackSel.value = "brands-hatch";
  trackSel.dispatchEvent(new window.Event("change", { bubbles: true }));
  await tick(window, 20);
  const layoutWrap = doc.getElementById("f-layout-wrap");
  assert.strictEqual(layoutWrap.hidden, false, "layout picker appears for a multi layout track");
  doc.getElementById("f-layout").value = "Grand Prix";
  doc.getElementById("f-car").value = "gt7-mazda-787b";
  const timeInput = doc.getElementById("f-time");
  timeInput.value = "1:42.350";
  timeInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  await tick(window, 20);
  assert.ok(doc.getElementById("f-time-preview").textContent.includes("102350 ms"),
    "the form previews the parsed milliseconds");
  doc.getElementById("f-date").value = "2026-12-19";
  doc.getElementById("record-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true })
  );
  await tick(window);

  const stored = JSON.parse(window.localStorage.getItem("trackrecords:v1"));
  assert.strictEqual(stored.times.length, 1);
  assert.strictEqual(stored.times[0].timeMs, 102350);
  assert.strictEqual(stored.times[0].layout, "Grand Prix");
  ok("recording through the form stores whole milliseconds and the layout");

  /* The save lands on the track page, PB badge showing. */
  assert.ok(window.location.hash.includes("#/track/brands-hatch"), "save lands on the track page");
  assert.ok(main.textContent.includes("Personal bests, Grand Prix, lap"), "PB line names layout and kind");
  assert.ok(main.textContent.includes("Mazda 787B"), "the PB names its car");
  assert.ok(main.querySelector(".pb-badge"), "the time carries the PB badge");
  ok("track page shows the new personal best with its car named");

  /* Laguna Seca's page lines the games up side by side. */
  window.location.hash = "#/track/laguna-seca";
  await tick(window);
  assert.ok(main.textContent.includes("Gran Turismo 2"), "Laguna page names GT2");
  assert.ok(main.textContent.includes("Assetto Corsa"), "Laguna page names Assetto Corsa");
  assert.ok(main.textContent.includes("never ranked against each other"),
    "the cross game line up carries its honesty note");
  ok("a shared real track lines its games up without ranking them");

  window.location.hash = "#/feed";
  await tick(window);
  const feed = JSON.parse(main.querySelector(".feed").textContent);
  assert.strictEqual(feed.site, "trackrecords");
  assert.strictEqual(feed.gameStyle, "racing");
  assert.strictEqual(feed.tracks.length, 26);
  const row = feed.timesSummary.find((r) => r.trackId === "brands-hatch");
  assert.strictEqual(row.gameId, "gran-turismo-7");
  assert.strictEqual(row.personalBests[0].carName, "Mazda 787B");
  assert.strictEqual(row.personalBests[0].timeMs, 102350);
  ok("CARTLINK feed view builds the feed in the browser, bests naming game and car");

  console.log("\n" + passed + " DOM checks passed");
  window.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
