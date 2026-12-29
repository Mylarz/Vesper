const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    for (const reduced of [false, true]) {
      const p = await b.newPage({
        viewport: reduced
          ? { width: 390, height: 700 }
          : { width: 1440, height: 900 },
        reducedMotion: reduced ? "reduce" : "no-preference",
      });
      p.setDefaultTimeout(7500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(pathToFileURL(path.resolve("Vesper.html")).href);
      await p.keyboard.press("Control+k");
      assert.ok(await p.isVisible("#finder"));
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector("#finder").scrollWidth <=
            document.querySelector("#finder").clientWidth,
        ),
      );
      await p.fill("#finder input", "clock");
      await p.keyboard.press("ArrowDown");
      assert.equal(await p.textContent("#matches .chosen span"), "Hide widget");
      await p.keyboard.press("Enter");
      assert.ok(await p.isHidden("#clock"));
      await p.keyboard.press("Control+k");
      await p.fill("#finder input", "show clock");
      await p.keyboard.press("Enter");
      assert.ok(await p.isVisible("#clock"));
      await p.keyboard.press("Control+k");
      await p.fill("#finder input", "prism scene");
      await p.keyboard.press("Enter");
      assert.equal(await p.evaluate(() => scenes[state.effect]), "Prism");
      assert.equal(await p.locator(".stillFrame").count(), reduced ? 0 : 1);
      await p.waitForSelector(".stillFrame", { state: "detached" });
      await p.keyboard.press("F6");
      assert.ok(await p.isVisible("#ambientClock"));
      assert.match(await p.textContent("#ambientClock time"), /^\d\d:\d\d$/);
      await p.keyboard.press("Escape");
      await p.hover("nav [data-act=island]");
      if (!reduced) await p.waitForSelector("nav.lens");
      else assert.equal(await p.locator("nav.lens").count(), 0);
      await p.click("#pill");
      assert.ok(await p.isVisible("aside.open"));
      await p.keyboard.press("F2");
      await p.click("#findAction");
      await p.fill("#finder input", "Performance");
      await p.keyboard.press("Enter");
      await p.selectOption("[data-pref=tempo]", "Quick");
      await p.reload();
      assert.equal(await p.evaluate(() => state.tempo), "Quick");
      assert.deepEqual(errors, []);
      await p.close();
      console.log(
        "Search, widget visibility, fades, clock, dock and preferences passed",
        reduced ? "small reduced motion" : "desktop",
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
