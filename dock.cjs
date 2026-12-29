const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const errors = [];
    const p = await b.newPage({
      viewport: { width: 1280, height: 760 },
      reducedMotion: "reduce",
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(7500);
    await p.addInitScript(() => {
      let pinned = [
          { Key: "alpha", Name: "Editor", Windows: [], Pinned: true },
        ],
        selecting = false;
      const other = { Key: "beta", Name: "Studio", Windows: [], Pinned: true };
      const group = {
        Key: "g",
        Name: "Browser",
        Windows: [
          { Title: "First", ID: 541, Minimized: true },
          { Title: "Second", ID: 542, Minimized: true },
        ],
        Pinned: false,
      };
      const png = document.createElement("canvas");
      png.width = png.height = 2;
      Object.assign(window, {
        desktopAction: async () => true,
        loadLayout: async () => "{}",
        writeLayout: async () => {},
        focusApp: async (id) => (window.focused = id),
        dockLaunch: async (key) => (window.launched = key),
        dockSelect: async () => (selecting = true),
        dockSelection: async () => {
          if (!selecting) return "cancelled";
          selecting = false;
          pinned.push(other);
          return "pinned";
        },
        dockChange: async (id, step) => {
          const index = pinned.findIndex((x) => x.Key === id);
          if (step) pinned.splice(index + step, 0, pinned.splice(index, 1)[0]);
          else pinned.splice(index, 1);
          return true;
        },
        dockEntries: async (running) => (running ? [...pinned, group] : pinned),
        dockPreview: async (id, bounds) => {
          window.previewed = id;
          window.bounds = bounds;
          return true;
        },
        dockIcon: async () => png.toDataURL(),
      });
    });
    await p.route("http://test.local/", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: fs.readFileSync(process.env.PREVIEW || "Vesper.html", "utf8"),
      }),
    );
    await p.goto("http://test.local/");
    await p.waitForSelector("nav .dockExtra img");
    await p.click('nav [aria-label="Editor"]');
    assert.equal(await p.evaluate(() => window.launched), "alpha");
    await p.keyboard.press("F2");
    await p.locator("#pages button").filter({ hasText: "Dock" }).click();
    await p.click("#dockAdd");
    await p.waitForSelector('[aria-label="Move up Studio"]');
    for (const app of ["Editor", "Studio"]) {
      const folder = p.getByLabel("Folder for " + app, { exact: true });
      await folder.fill("Tools");
      await folder.press("Enter");
    }
    assert.equal(await p.locator("nav .dockFolder img").count(), 2);
    await p.keyboard.press("Escape");
    await p.click("nav .dockFolder");
    await p
      .locator(".dockWindows button")
      .filter({ hasText: "Studio" })
      .click();
    assert.equal(await p.evaluate(() => window.launched), "beta");
    await p.keyboard.press("F2");
    for (const app of ["Editor", "Studio"]) {
      const folder = p.getByLabel("Folder for " + app, { exact: true });
      await folder.fill("");
      await folder.press("Enter");
    }
    await p.click('[aria-label="Move up Studio"]');
    await p.waitForFunction(
      () =>
        document.querySelector("nav .dockExtra")?.getAttribute("aria-label") ===
        "Studio",
    );
    await p.click('[aria-label="Unpin Editor"]');
    await p.waitForFunction(
      () => !document.querySelector('nav [aria-label="Editor"]'),
    );
    await p.check("#dockLive");
    await p.check('[data-pref="running"]');
    await p.keyboard.press("Escape");
    await p.waitForSelector('nav .minimized[aria-label="Browser"]');
    await p.click('nav [aria-label="Browser"]');
    await p.waitForFunction(() => window.previewed === 541);
    assert.equal(await p.textContent("nav .running small"), "2");
    const second = p.locator(".dockWindows button").nth(1);
    await second.hover();
    await p.waitForFunction(() => window.previewed === 542);
    await second.click();
    await p.waitForFunction(
      () => window.previewed === 0 && window.focused === 542,
    );
    await p.setViewportSize({ width: 575, height: 700 });
    await p.click(".dockOverflow");
    await p
      .locator(".dockWindows button")
      .filter({ hasText: "Browser" })
      .click();
    await p.waitForFunction(
      () => document.querySelectorAll(".dockWindows button").length === 2,
    );
    await p.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    console.log(
      "Simulated picker, launch IDs, pins, icons, DWM preview lifecycle, grouped focus and overflow passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
