const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    for (const editor of [false, true]) {
      const p = await b.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: editor ? "reduce" : "no-preference",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(11000);
      await p.addInitScript((flag) => {
        let overlay = false,
          wallpaper = false;
        window.regions = 0;
        Object.assign(window, {
          desktopAction: async () => true,
          loadLayout: async () =>
            JSON.stringify({
              editorFirst: flag,
              wall: 0,
              positions: {},
              hidden: [],
              sizes: {},
              widgetEdition: 0,
            }),
          writeLayout: async (raw) => {
            window.layoutWritten = raw;
          },
          startDesktop: async (i, opt) => {
            window.request = [i, opt];
            overlay = !opt;
            return opt ? -1 : 0;
          },
          systemStatus: async () => ({
            Memory: 22,
            Charge: 60,
            CPU: 9,
            Monitors: 1,
            AC: false,
            Overlay: overlay,
            Total: 1,
            Free: 1,
            IdleMS: 0,
          }),
          layerState: async () => ({ wallpaper }),
          setLayer: async (key, id, on) => {
            wallpaper = on;
            return true;
          },
          overlayMode: async (on) => {
            overlay = on;
            return true;
          },
          clipWidgets: async (boxes) => {
            window.boxes = boxes;
            window.regions++;
            return true;
          },
          rendererHealth: async (ok) => (window.ready = ok),
        });
      }, editor);
      await p.goto(pathToFileURL(path.resolve("Vesper.html")).href);
      await p.waitForFunction(() => window.ready);
      assert.deepEqual(await p.evaluate(() => window.request), [-1, editor]);
      assert.equal(await p.isHidden("#sky"), !editor);
      if (!editor) {
        await p.waitForFunction(() => window.boxes?.length > 5);
        assert.ok(
          await p.evaluate(() =>
            boxes.every(
              ([x, y, r, d]) => !(x <= 720 && r >= 720 && y <= 450 && d >= 450),
            ),
          ),
        );
        await p.evaluate(() => {
          window.drawCount = 0;
          const orig = draw;
          draw = () => {
            window.drawCount++;
            orig();
          };
          for (let i = 0; i < 100; i++) animateClip();
        });
        await p.waitForTimeout(800);
        assert.equal(await p.evaluate(() => window.drawCount), 0);
        assert.ok(await p.evaluate(() => window.regions < 6));
        await p.hover("nav [data-act=island]");
        await p.waitForSelector("nav.lens");
        await p.keyboard.press("F2");
        await p.waitForFunction(() =>
          boxes.some(
            ([x, y, r, d]) => x < 720 && r > 720 && y < 450 && d > 450,
          ),
        );
        assert.ok(
          await p.evaluate(
            () =>
              !boxes.some(
                ([x, y, r, d]) =>
                  x <= 0 && y <= 0 && r >= innerWidth && d >= innerHeight,
              ),
          ),
        );
        await p.locator("#pages button").nth(1).click();
        await p.click("#applyScene");
        await p.waitForFunction(
          async () =>
            externalDesktop() && (await window.layerState()).wallpaper,
        );
        await p.keyboard.press("F3");
        await p.waitForFunction(() => !externalDesktop());
      } else {
        await p.keyboard.press("F2");
        await p.locator("#pages button").nth(4).click();
        await p.click("#enableMotion");
        assert.equal(await p.evaluate(() => quiet() || state.paused), false);
      }
      assert.deepEqual(errors, []);
      console.log(
        editor
          ? "Editor preference and motion override passed"
          : "Desktop boot, click-through geometry, battery motion, wallpaper and editor return passed",
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
