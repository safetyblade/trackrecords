import { chromium } from "playwright";
const ctx = await chromium.launchPersistentContext("", {
  headless: false,
  ignoreDefaultArgs: [
    "--disable-extensions",
    "--disable-default-apps",
    "--disable-component-extensions-with-background-pages",
  ],
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--ozone-platform=headless"],
});
try {
  const p = await ctx.newPage();
  await p.goto("http://127.0.0.1:8150/");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const cdp = await ctx.newCDPSession(p);
  console.log(await cdp.send("Page.getInstallabilityErrors"));
  console.log(await cdp.send("Page.getAppId"));
  try {
    await cdp.send("PWA.install", {
      installUrlOrBundleUrl: "http://127.0.0.1:8150/",
      manifestId: "http://127.0.0.1:8150/",
    });
    console.log("Installed via CDP PWA.install");
  } catch (e) {
    throw e;
  }
} finally {
  await ctx.close();
}
