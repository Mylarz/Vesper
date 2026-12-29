const { chromium } = require("playwright"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "no-preference",
    });
    p.on("pageerror", console.error);
    await p.goto(
      pathToFileURL(path.resolve(process.argv[2] || "Vesper.html")).href,
    );
    console.log(
      await p.evaluate(async () => {
        state.paused = true;
        state.effect = 0;
        state.resolution = 1280;
        paint();
        const run = (fn) => {
          let samples = [];
          for (let i = 0; i < 34; i++) {
            t += 0.033;
            let start = performance.now();
            fn();
            if (i > 3) samples.push(performance.now() - start);
          }
          return samples.sort((a, b) => a - b)[15];
        };
        const cost = run(() => {
          signal();
          companion();
          draw();
          sky.getContext("2d").getImageData(1, 1, 1, 1);
        });
        state.paused = false;
        let count = 0;
        const orig = draw;
        draw = () => {
          count++;
          orig();
        };
        const start = performance.now();
        await new Promise((r) => setTimeout(r, 2400));
        return {
          W,
          H,
          medianDrawMs: cost,
          editorFPS: Math.round((1000 * count) / (performance.now() - start)),
        };
      }),
    );
  } finally {
    await browser.close();
  }
})();
