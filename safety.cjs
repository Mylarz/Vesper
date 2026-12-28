const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    for (const recovery of [true, false]) {
      const p = await b.newPage({
        viewport: { width: 1366, height: 768 },
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(15000);
      await p.addInitScript((safe) => {
        const snapshot = JSON.stringify({
          wall: 1,
          hidden: [],
          positions: {},
          memo: "snapshot",
        });
        Object.assign(window, {
          desktopAction: async () => true,
          loadLayout: async () => "{}",
          writeLayout: async (s) => (window.saved = s),
          healthInfo: async () => ({ safe, hotkey: !safe, version: "123" }),
          factoryLayout: async () => {
            window.didReset = true;
            return true;
          },
          diagnosticFile: async () => true,
          sessionSnapshot: async () => snapshot,
          setLayer: async () => false,
          layerState: async () => ({}),
          setStartup: async () => true,
          systemStatus: async () => ({
            Memory: 40,
            CPU: 32,
            AC: true,
            Charge: 91,
            Monitors: 2,
            Startup: false,
            Overlay: false,
            Total: 200,
            Free: 100,
          }),
        });
      }, recovery);
      await p.goto(pathToFileURL(path.resolve("Vesper.html")).href);
      await p.waitForFunction(
        () => document.querySelector("#emergency").innerText.length > 0,
      );
      if (!recovery) {
        await p.keyboard.press("F2");
        await p.click("#displaySave");
        assert.ok(await p.evaluate(() => state.displays[0]));
        await p.locator("#pages button").nth(4).click();
        await p.click("#sessionLoad");
        assert.equal(await p.inputValue("#memo textarea"), "snapshot");
      }
      assert.equal(await p.isDisabled("#overlay"), recovery);
      assert.equal(await p.isDisabled("#wallpaper"), recovery);
      assert.equal(await p.isDisabled("#restore"), recovery);
      assert.equal(await p.isDisabled("[data-pref=loopback]"), recovery);
      assert.ok(
        (await p.textContent("#emergency")).includes(
          recovery ? "unavailable" : "F10",
        ),
      );
      await p.click("#report");
      assert.ok(
        (await p.textContent("#recoveryMessage")).includes("Diagnostics.txt"),
      );
      await p.click("#factory");
      await p.click("#keepLayout");
      assert.equal(await p.evaluate(() => !!window.didReset), false);
      await p.click("#factory");
      await p.click("#resetNow");
      await p.waitForFunction(() => window.didReset);
      assert.deepEqual(errors, []);
      await p.close();
      console.log(
        recovery
          ? "Recovery restrictions and fallback passed"
          : "Display snapshot, restore, reset and diagnostics passed",
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
