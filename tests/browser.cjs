const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  let browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let ctx = await browser.newContext(),
      p = await ctx.newPage(),
      errors = [],
      out = process.env.OUT || "dist/";
    p.setDefaultTimeout(5000);
    p.on("pageerror", (err) => {
      console.error(err);
      errors.push(err.message);
    });
    let base = "http://127.0.0.1:8150/",
      go = async (url) => {
        await p.goto(base + "#/" + url);
        await p.waitForTimeout(160);
      },
      fill = (id, v) => p.locator("#" + id).fill(String(v)),
      tap = (text) =>
        p.getByRole("button", { name: text, exact: true }).click(),
      shot = async (name) => {
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: out + name + ".png" });
        assert(
          await p.evaluate(() => document.body.scrollWidth <= innerWidth),
          name,
        );
      };
    await go("");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    for (let [width, height, title] of [
      [390, 844, "Mobile"],
      [820, 1060, "Tablet"],
      [1440, 960, "Desktop"],
    ]) {
      await p.setViewportSize({ width, height });
      await shot(title);
    }
    await fill("search", "787B");
    await p.locator("#hits .car").first().click();
    await tap("Favourite");
    await go("engine/gran-turismo-7/monza/gt7-mazda-787b");
    await shot("Engineer");
    await tap("Start");
    await p.waitForTimeout(250);
    await tap("Sector");
    await tap("Lap");
    await tap("Undo");
    await tap("Pause");
    await tap("Resume");
    await tap("Lap");
    await tap("Finish");
    let data = () =>
      p.evaluate(() => JSON.parse(localStorage["trackrecords:v1"]));
    let row = (await data()).times[0];
    assert.equal(row.sectors.length, 2);
    assert.equal(row.method, "browser");
    assert.equal(row.timeMs, row.sectors[0] + row.sectors[1]);
    console.log(
      "Browser timing, pause, resume, undo, sectors, lap and finish",
      row.timeMs,
    );
    await tap("Place at centre");
    await fill("pointName", "T1");
    await fill("note", "Check exit speed");
    await tap("Save point");
    await tap("+");
    await p.locator("#map").scrollIntoViewIfNeeded();
    await shot("Marker");
    await p.selectOption("#preset", "Endurance");
    for (let [k, v] of Object.entries({
      distance: 10,
      starting: 12,
      rate: 2,
      reserve: 1,
      capacity: 30,
      stops: "4, 8",
      loss: 20,
      life: 6,
    }))
      await fill("cfg-" + k, v);
    assert.match(await p.innerText("#fuel"), /add 9.00/);
    assert.match(await p.innerText("#plan"), /40.00/);
    await p.locator("#plan input").first().check();
    await tap("New stint");
    await fill("duration", 1);
    await tap("Set countdown");
    await tap("Run countdown");
    await p.waitForTimeout(1150);
    assert.equal(await p.innerText("#remaining"), "Finished");
    await p.getByText("Racing calculators", { exact: true }).click();
    await fill("math00", 5);
    await fill("math01", 90);
    assert.equal(await p.locator("output").first().innerText(), "200.000 km/h");
    await go("setup");
    await fill("name", "Dry");
    await fill("values", "Final drive 3.9");
    await tap("Save setup");
    await tap("Duplicate");
    await tap("Save setup");
    await go("challenges");
    await tap("Add challenge");
    await tap("Confirm completion");
    await p.locator("summary").filter({ hasText: "CARTLINK" }).click();
    let download = async (title) => {
      let d = p.waitForEvent("download");
      await tap(title);
      return JSON.parse(fs.readFileSync(await (await d).path()));
    };
    let session = await download("Export session");
    assert.equal(session.setups.length, 2);
    assert.equal(session.challenges[0].done, true);
    assert.equal(session.markers[0].note, "Check exit speed");
    assert.equal(session.stints.length, 1);
    fs.writeFileSync(out + "session.json", JSON.stringify(session, null, 2));
    let backup = await download("Export backup");
    await ctx.setOffline(true);
    await p.reload();
    await go("engine");
    assert.match(await p.innerText("#fuel"), /add 9.00/);
    await tap("Start");
    await tap("Lap");
    await tap("Finish");
    await go("track/monza");
    await p.reload();
    await p.waitForSelector("#map");
    await go("game/gran-turismo-7");
    await p.reload();
    await p.waitForSelector("h1");
    await go("times");
    assert.equal((await data()).times.length, 2);
    p.on("dialog", (d) => d.accept());
    let upload = async (id, obj) => {
      await p.setInputFiles(id, {
        name: "data.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(obj)),
      });
      await p.waitForTimeout(450);
    };
    await upload("#import-input", backup);
    assert.deepEqual((await data()).times, backup.times);
    await go("engine");
    await upload("#sessionFile", session);
    assert.equal((await data()).times.length, 1);
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("MobileEngineer");
    await go("times");
    await shot("MobileRecords");
    console.log(
      "Offline navigation and timing, markers, fuel, pit loss, stints, countdown, challenge, setups, export, restore, session merge passed",
    );
    for (let path of [
      "cartlink.json",
      "cartlink-tools.json",
      "cartlink/index.html",
      "cartlink/data.json",
    ])
      assert.equal(
        await p.evaluate(async (url) => (await fetch(url)).status, path),
        200,
      );
    assert.deepEqual(errors, []);
    console.log("Offline endpoints and viewport checks passed");
  } finally {
    await browser.close();
  }
})();
