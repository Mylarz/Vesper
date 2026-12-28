const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const errors = [];
    const p = await browser.newPage({
      viewport: { width: 1280, height: 760 },
      reducedMotion: "reduce",
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(15000);
    await p.goto(pathToFileURL(path.resolve("Vesper.html")).href);
    await p.waitForSelector("#signal");
    assert.equal(await p.locator("section:visible").count(), 5);
    await p.click("#pill");
    assert.equal(await p.getAttribute("#pill", "aria-expanded"), "true");
    await p.keyboard.press("Escape");
    await p.click("nav [data-act=settings]");
    await p.click("[data-act=night]");
    await p.click("[data-act=close]");
    assert.equal(await p.locator("section:visible").count(), 3);
    await p.reload();
    await p.waitForSelector("body.night", { state: "attached" });
    await p.click("nav [data-act=wall]");
    await p.waitForSelector("body:not(.night)", { state: "attached" });
    await p.mouse.move(70, 102);
    await p.mouse.down();
    await p.mouse.move(505, 400);
    await p.mouse.up();
    assert.ok(
      await p.evaluate(
        () => JSON.parse(localStorage.vesper).positions.calendar[0] > 0.25,
      ),
    );
    await p.keyboard.press("Control+z");
    assert.equal(await p.evaluate(() => state.positions.calendar), undefined);
    await p.keyboard.press("Control+y");
    await p.evaluate(() => {
      state.positions = {};
      state.paused = true;
      refresh();
      document.querySelector("dialog").showModal();
    });
    await p.locator("#pages button").nth(2).click();
    await p.locator("#toggles button").filter({ hasText: "Notes" }).click();
    await p.click("[data-act=close]");
    await p.fill("#memo textarea", "remember this");
    await p.click("#calendar");
    await p.reload();
    assert.equal(await p.inputValue("#memo textarea"), "remember this");
    console.log("Profiles, widgets, persistence, island, undo and redo passed");
    const count = await p.evaluate(() => {
      state.paused = true;
      state.hidden.push("memo");
      state.resolution = 960;
      refresh();
      const results = new Set();
      for (let i = 0; i < scenes.length; i++) {
        state.effect = i;
        t = 0.4;
        draw();
        const ctx = sky.getContext("2d");
        const hash = ctx
          .getImageData(0, 0, W, H)
          .data.reduce(
            (s, n, i) => (i % 167 === 0 ? (s * 31 + n) >>> 0 : s),
            0,
          );
        results.add(hash);
      }
      for (const s of ["Pulse", "Face", "Matrix", "Clock"]) {
        state.faceStyle = s;
        signal();
        companion();
      }
      return results.size;
    });
    assert.equal(count, 20);
    console.log(count + " distinct rendered scenes");
    await p.evaluate(() => {
      state.effect = 1;
      refresh();
    });
    if (process.env.CAPTURE)
      await p.screenshot({ path: path.join(process.env.CAPTURE, "torus.jpg") });
    await p.evaluate(() => {
      document.querySelector("dialog").showModal();
      page(1);
    });
    if (process.env.CAPTURE)
      await p.screenshot({
        path: path.join(process.env.CAPTURE, "controls.jpg"),
      });
    await p.setViewportSize({ width: 390, height: 820 });
    await p.locator("#scenes button").nth(3).click();
    await p.click("[data-act=close]");
    assert.equal(await p.evaluate(() => state.effect), 3);
    await p.evaluate(() => {
      localStorage.vesper = JSON.stringify({
        wall: 1,
        hidden: [],
        positions: {},
        profiles: {
          true: { wall: 0, hidden: ["land", "signal"], positions: {} },
        },
      });
    });
    await p.reload();
    assert.equal(await p.locator("section:visible").count(), 5);
    await p.evaluate(() => {
      switchProfile(true);
      refresh();
    });
    assert.equal(await p.locator("section:visible").count(), 3);
    console.log("Legacy profile migration passed");
    const pcm = Buffer.alloc(44100 * 2 * 12 + 44);
    pcm.write("RIFF");
    pcm.writeUInt32LE(pcm.length - 8, 4);
    pcm.write("WAVEfmt ", 8);
    pcm.writeUInt32LE(16, 16);
    pcm.writeUInt16LE(1, 20);
    pcm.writeUInt16LE(1, 22);
    pcm.writeUInt32LE(44100, 24);
    pcm.writeUInt32LE(88200, 28);
    pcm.writeUInt16LE(2, 32);
    pcm.writeUInt16LE(16, 34);
    pcm.write("data", 36);
    pcm.writeUInt32LE(pcm.length - 44, 40);
    for (let i = 44; i < pcm.length; i += 2)
      pcm.writeInt16LE(Math.floor(Math.random() * 2000) - 1000, i);
    await p.setInputFiles("#picker", {
      name: "Noise.wav",
      mimeType: "audio/wav",
      buffer: pcm,
    });
    await p.waitForFunction(() => audio.currentTime > 0.1);
    await p.evaluate(() => {
      signal();
      if (!data.some((v) => v > 0)) throw Error("No audio signal");
      seek.value = 500;
      seek.oninput();
    });
    await p.waitForFunction(() => audio.currentTime >= 6);
    await p.evaluate(() =>
      document.querySelector("#music [data-act=play]").click(),
    );
    assert.equal(await p.evaluate(() => audio.paused), true);
    console.log("Local playback, audio analysis, seeking and pause passed");
    assert.deepEqual(errors, []);
    console.log("Small viewport and scene picker passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
