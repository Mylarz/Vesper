const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const errors = [];
    for (const mode of ["editor", "wallpaper", "island"]) {
      const p = await b.newPage({
        viewport:
          mode === "island"
            ? { width: 186, height: 41 }
            : { width: 1152, height: 720 },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      await p.addInitScript(() => {
        let overlay = false,
          layers = {},
          layout = "{}";
        Object.assign(window, {
          desktopAction: async (s) => (window.lastAction = s),
          dockEntries: async (include) => [
            ...(include
              ? [
                  {
                    Key: "running1",
                    Name: "Example",
                    Pinned: false,
                    Windows: [{ Title: "Example window", ID: 5 }],
                  },
                ]
              : []),
            { Key: "pin1", Name: "wallpaper64", Pinned: true, Windows: [] },
          ],
          dockIcon: async () => "",
          engineControl: async (key, action) =>
            (window.lastCommand = [key, action]),
          loadLayout: async () => layout,
          writeLayout: async (s) => (layout = s),
          sizeIsland: async (open) => (window.expanded = open),
          mediaInfo: async () => ({
            Title: "Example title",
            Artist: "Artist",
            Playing: true,
            Duration: 30000,
            Position: 9000,
            Art: "",
          }),
          systemStatus: async () => ({
            CPU: 12,
            Memory: 70,
            Monitors: 2,
            AC: true,
            Free: 1234,
            Total: 2345,
            Charge: 92,
            Overlay: overlay,
          }),
          layerState: async () => layers,
          setLayer: async (k, i, on) => {
            layers[k] = on;
            return true;
          },
          setStartup: async () => true,
          overlayMode: async (on) => {
            overlay = on;
            return true;
          },
          clipWidgets: async (items) =>
            window.failClip ? false : (window.boxes = items),
          listApps: async () => [{ Title: "Example window", ID: 5 }],
          focusApp: async () => true,
          listenSystem: async () => {},
          readBands: async () => Array(128).fill(60),
        });
      });
      await p.route("http://test.local/", (r) =>
        r.fulfill({
          contentType: "text/html",
          body: fs
            .readFileSync("Vesper.html", "utf8")
            .replace('const mode="editor"', 'const mode="' + mode + '"'),
        }),
      );
      await p.route("https://geocoding-api.open-meteo.com/**", (r) =>
        r.fulfill({
          json: { results: [{ name: "Example", latitude: 50, longitude: 10 }] },
          headers: { "access-control-allow-origin": "*" },
        }),
      );
      await p.route("https://api.open-meteo.com/**", (r) =>
        r.fulfill({
          json: {
            current: { temperature_2m: 15 },
            daily: {
              temperature_2m_min: [10, 9],
              temperature_2m_max: [15, 13],
              sunrise: ["07:00"],
              sunset: ["17:00"],
            },
          },
          headers: { "access-control-allow-origin": "*" },
        }),
      );
      await p.goto("http://test.local/");
      await p.waitForFunction((m) => document.body.dataset.mode === m, mode);
      if (mode === "editor") {
        await p.waitForFunction(
          () =>
            document.querySelector("#music b").textContent === "Example title",
        );
        await p.click('nav [data-act="allApps"]');
        assert.equal(await p.evaluate(() => window.lastAction), "allApps");
        await p.keyboard.press("F2");
        await p.click("#engineDetails summary");
        for (const command of ["pause", "play", "nextWallpaper"]) {
          await p.click('[data-engine="' + command + '"]');
          assert.deepEqual(await p.evaluate(() => window.lastCommand), [
            "pin1",
            command,
          ]);
        }
        await p.evaluate(() => window.setLayer("wallpaper", 0, true));
        await p.click("#externalDesktop");
        await p.waitForFunction(
          () => externalDesktop() && window.boxes?.length > 5,
        );
        assert.equal(
          await p.evaluate(async () => (await window.layerState()).wallpaper),
          false,
        );
        assert.ok(await p.isHidden("#sky"));
        assert.ok(await p.isVisible("nav"));
        await p.keyboard.press("F3");
        await p.waitForFunction(() => !externalDesktop() && !transparent);
        assert.ok(await p.isVisible("#sky"));
        await p.evaluate(() => {
          window.failClip = true;
        });
        await p.keyboard.press("F3");
        await p.waitForFunction(
          () =>
            !transparent &&
            document
              .querySelector("output")
              .textContent.includes("clipping failed"),
        );
        await p.evaluate(() => {
          window.failClip = false;
          window.boxes = [];
        });
        await p.keyboard.press("F3");
        await p.waitForFunction(() => window.boxes?.length > 5);
        await p.keyboard.press("F3");
        await p.keyboard.press("F2");
        await p.locator("#pages button").nth(2).click();
        await p.click("#cards summary");
        await p.fill("#cities input", "Example");
        await p.click("#cities button");
        await p.click("#results button");
        await p.waitForFunction(
          () =>
            document.querySelector("#weather strong").textContent === "15°C",
        );
        await p.evaluate(() => {
          state.running = true;
          state.loopback = true;
          applyPrefs();
          refreshWindows();
        });
        await p.waitForSelector(".running");
        assert.equal(await p.evaluate(() => streaming), false);
        await p.evaluate(() => {
          state.paused = false;
          state.effect = 8;
          applyPrefs();
        });
        await p.waitForFunction(() => bands?.length === 128);
        await p.evaluate(() => {
          state.paused = true;
          applyPrefs();
        });
        assert.equal(await p.evaluate(() => streaming), false);
        await p.evaluate(() => {
          for (const widget of widgets) {
            state.hidden = [];
            layout();
            updateTools();
            companion();
            if (widget.hidden) throw Error(widget.id);
          }
        });
        assert.equal(await p.locator("section:visible").count(), 51);
      } else if (mode === "island") {
        await p.click("#pill");
        assert.equal(await p.evaluate(() => window.expanded), true);
      } else assert.equal(await p.locator("nav:visible").count(), 0);
      console.log("Simulated Windows bridge", mode, "passed");
      await p.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
