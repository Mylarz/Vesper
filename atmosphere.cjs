const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(pathToFileURL(path.resolve("Vesper.html")).href);
    await p.keyboard.press("F2");
    await p.locator("#pages button").nth(1).click();
    const frames = new Set();
    for (const kind of ["Off", "Rain", "Fireflies", "Snow"]) {
      await p.selectOption('[data-pref="atmosphere"]', kind);
      frames.add(await p.evaluate(() => sky.toDataURL()));
    }
    assert.equal(frames.size, 4);
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#captureScene"),
    ]);
    assert.equal(
      fs.readFileSync(await file.path()).toString("base64"),
      await p.evaluate(() => sky.toDataURL().split(",")[1]),
    );
    await p.click("#viewScene");
    assert.ok(await p.isHidden("nav"));
    await p.keyboard.press("Escape");
    assert.ok(await p.isVisible("nav"));
    await p.keyboard.press("F4");
    assert.ok(await p.isHidden("main"));
    await p.mouse.dblclick(560, 410);
    assert.ok(await p.isVisible("main"));
    await p.keyboard.press("F2");
    await p.locator("#pages button").nth(3).click();
    await p.selectOption('[data-pref="dockFinish"]', "Frost");
    await p.reload();
    await p.waitForSelector('body[data-dock="Frost"]');
    assert.deepEqual(
      await p.evaluate(() => [
        state.atmosphere,
        document.body.classList.contains("cleanView"),
      ]),
      ["Snow", false],
    );
    assert.deepEqual(errors, []);
    console.log(
      "Atmosphere rendering, exact canvas export, clean view, shortcuts and preferences passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
