const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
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
    p.setDefaultTimeout(7500);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.goto(
      pathToFileURL(path.resolve(process.argv[2] || "Vesper.html")).href,
    );
    await p.waitForSelector("#signal");
    assert.equal(await p.locator("section:visible").count(), 5);
    assert.equal(await p.locator(".vCard").count(), 30);
    assert.equal(await p.evaluate(() => new Set(labels).size), 51);
    await p.keyboard.press("F2");
    await p.locator("#pages button").nth(2).click();
    await p.fill(".vToolbar input", "tally");
    assert.equal(await p.locator("#toggles button:visible").count(), 1);
    await p.click("#toggles button:visible");
    await p.click("[data-act=close]");
    await p.click("#vcTally button:last-child");
    assert.equal(await p.textContent("#vcTally strong"), "1");
    await p.reload();
    assert.equal(await p.textContent("#vcTally strong"), "1");
    await p.click("#vcTally small", { button: "right" });
    await p.getByRole("button", { name: "Add another" }).click();
    await p.waitForSelector("#vcTally_2");
    assert.equal(await p.textContent("#vcTally_2 strong"), "0");
    await p.reload();
    assert.equal(await p.textContent("#vcTally strong"), "1");
    assert.equal(await p.locator("#vcTally_2:visible").count(), 1);
    await p.evaluate(() => {
      localStorage.removeItem("vesper");
    });
    await p.reload();
    const results = await p.evaluate(async () => {
      const failures = [];
      for (const el of all(".vCard")) {
        state.hidden = widgets.filter((e) => e !== el).map((e) => e.id);
        layout();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (
          el.hidden ||
          el.scrollHeight > el.clientHeight + 1 ||
          el.scrollWidth > el.clientWidth + 1
        )
          failures.push([
            el.id,
            el.scrollHeight,
            el.clientHeight,
            el.scrollWidth,
            el.clientWidth,
          ]);
        if (el.querySelector("canvas") && !["vcSketchpad"].includes(el.id)) {
          const c = el.querySelector("canvas");
          if (
            !c
              .getContext("2d")
              .getImageData(0, 0, c.width, c.height)
              .data.some((x) => x)
          )
            failures.push([el.id, "empty canvas"]);
        }
      }
      state.hidden = widgets
        .filter((e) => e.id !== "vcCalculator")
        .map((e) => e.id);
      layout();
      return failures;
    });
    assert.deepEqual(results, []);
    await p.fill("#vcCalculator input:first-child", "14");
    await p.fill("#vcCalculator input:last-child", "5");
    await p.selectOption("#vcCalculator select", "×");
    assert.equal(await p.textContent("#vcCalculator strong"), "70");
    await p.evaluate(() => {
      localStorage.vesper = JSON.stringify({
        wall: 1,
        hidden: extras.slice(0, 16),
        positions: {},
        sizes: {},
        profiles: {
          true: {
            wall: 0,
            zoom: 1,
            anchor: 0.5,
            hidden: ["land", "signal", ...extras.slice(0, 16)],
            sizes: {},
            positions: {},
          },
        },
      });
    });
    await p.reload();
    assert.equal(await p.locator(".vCard:visible").count(), 0);
    await p.evaluate(() => {
      switchProfile(true);
      refresh();
    });
    assert.equal(await p.locator(".vCard:visible").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "51 widget types, 30 add-on layouts, controls, persistence and both profile migrations passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
