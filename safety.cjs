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
          widgetEdition: 1,
          widgetCopies: ["Custom text"],
          cardData: {
            vcCustomtext: { text: "First" },
            vcCustomtext_2: { text: "Second" },
          },
        });
        Object.assign(window, {
          desktopAction: async () => true,
          loadLayout: async () => sessionStorage.layout || "{}",
          writeLayout: async (s) => (sessionStorage.layout = s),
          reloadEditor: () => setTimeout(() => location.reload(), 10),
          healthInfo: async () => ({ safe, hotkey: !safe, version: "123" }),
          factoryLayout: async () => {
            sessionStorage.clear();
            sessionStorage.reset = "yes";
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
        await p.waitForSelector("#vcCustomtext_2 textarea", {
          state: "attached",
        });
        assert.equal(await p.inputValue("#memo textarea"), "snapshot");
        assert.equal(await p.inputValue("#vcCustomtext_2 textarea"), "Second");
        assert.equal(await p.inputValue("#vcCustomtext textarea"), "First");
        await p.evaluate(() => save());
        assert.equal(
          await p.evaluate(
            () =>
              JSON.parse(sessionStorage.layout).cardData.vcCustomtext_2.text,
          ),
          "Second",
        );
        await p.keyboard.press("F2");
        await p.locator("#pages button").nth(4).click();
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
      assert.equal(await p.evaluate(() => !!sessionStorage.reset), false);
      await p.click("#factory");
      await Promise.all([p.waitForEvent("load"), p.click("#resetNow")]);
      await p.waitForFunction(
        () =>
          sessionStorage.reset &&
          document.querySelector("#emergency").innerText.length > 0,
      );
      assert.equal(await p.locator("#vcCustomtext_2").count(), 0);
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
