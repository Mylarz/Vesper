const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1280, height: 768 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.setDefaultTimeout(7500);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.goto(
      pathToFileURL(path.resolve(process.argv[2] || "Vesper.html")).href,
    );
    await p.keyboard.press("F2");
    await p.locator("#pages button").nth(2).click();
    const count = await p.evaluate(() => {
      const items = all("#toggles button");
      for (const item of items) {
        item.focus();
        if (
          $(".vInfo b").textContent !== item.textContent ||
          !$(".vInfo span").textContent.includes("px")
        )
          throw Error(item.textContent);
      }
      return items.length;
    });
    assert.equal(count, 47);
    assert.equal(await p.locator("section:visible").count(), 5);
    await p.fill(".vToolbar input", "Tally");
    await p.click(".vSizes [aria-label=Large]");
    assert.ok(await p.isHidden("#vcTally"));
    await p.click(".vPlace");
    assert.equal(await p.evaluate(() => state.sizes.vcTally), 1.25);
    assert.ok(await p.isVisible("#vcTally"));
    await p.click(".vSizes [aria-label=Small]");
    await p.click(".vPlace");
    assert.equal(await p.evaluate(() => state.sizes.vcTally), 0.75);
    await p.click("#undo");
    assert.equal(await p.evaluate(() => state.sizes.vcTally), 1.25);
    await p.click("#redo");
    await p.reload();
    assert.equal(await p.evaluate(() => state.sizes.vcTally), 0.75);
    await p.setViewportSize({ width: 390, height: 700 });
    await p.keyboard.press("F2");
    await p.locator("#pages button").nth(2).click();
    assert.ok(
      await p.evaluate(
        () => $("dialog").scrollWidth <= $("dialog").clientWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "47 isolated previews, delayed placement, sizing, undo, redo, persistence and narrow-screen layout passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
