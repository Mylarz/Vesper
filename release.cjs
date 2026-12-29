const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.addInitScript(() => {
      window.reports = [];
      const slots = [];
      const methods = {
        rendererHealth: (ok) => reports.push(ok),
        desktopAction: () => true,
        healthInfo: () => ({ version: "Test", hotkey: true, safe: false }),
        loadLayout: () => "{}",
        writeLayout: (raw) => {
          window.current = raw;
        },
        workspaceList: () =>
          [0, 1, 2, 3].map((i) => (slots[i] ? Date.now() : 0)),
        workspaceSave: (slot, raw) => {
          slots[slot] = raw;
          return true;
        },
        workspaceLoad: (slot, raw) => {
          slots[0] = raw;
          window.restored = JSON.parse(slots[slot]);
          return true;
        },
        reloadEditor: () => {
          window.didReload = true;
        },
      };
      for (const [key, fn] of Object.entries(methods)) {
        window[key] = async (ticket, ...args) => {
          if (ticket !== "test-ticket") throw Error("Bridge identity");
          return fn(...args);
        };
      }
    });
    await p.goto(
      pathToFileURL(path.resolve(process.env.VESPER_TEST_HTML, "editor.html"))
        .href,
    );
    await p.waitForFunction(() => window.reports.length > 0);
    assert.deepEqual(await p.evaluate(() => reports), [true]);
    await p.evaluate(() => {
      state.memo = "my notes";
      state.schedule = true;
      checkSchedule(20);
    });
    assert.equal(await p.evaluate(() => state.night), true);
    await p.evaluate(() => checkSchedule(7));
    assert.equal(await p.evaluate(() => state.night), false);
    await p.evaluate(()=>islandMessage("Vol 75%",75));
    assert.equal(await p.evaluate(()=>document.querySelector("#islandGauge i").style.transform),"scaleX(0.75)");
    await p.keyboard.press("F2");
    await p.locator("#pages button").nth(4).click();
    await p.click("#checkpoints summary");
    await p.locator("#slotList button").first().click();
    await p.waitForSelector("#slotList>div:first-child button:nth-of-type(2)");
    await p.evaluate(() => {
      state.memo = "changed";
    });
    await p.locator("#slotList button").first().click();
    await p.click("#slotNo");
    await p.locator("#slotList button").nth(1).click();
    await p.click("#slotYes");
    await p.waitForFunction(() => window.didReload);
    assert.equal(await p.evaluate(() => window.restored.memo), "my notes");
    await p.keyboard.press("Escape");
    await p.evaluate(() => {
      state.restAfter = 1;
      lastInteraction = Date.now() - 62000;
      updateIdle();
    });
    assert.ok(await p.evaluate(() => resting));
    await p.mouse.move(45, 34);
    assert.ok(await p.evaluate(() => !resting));
    assert.deepEqual(await p.evaluate(() => reports), [true]);
    assert.deepEqual(errors, []);
    console.log(
      "Bundled editor document, bridge ticket, schedule, cancel, backup, restore and idle resume passed",
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
