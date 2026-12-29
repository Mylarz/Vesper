const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  try {
    for (const scenario of ["workspace","windows","editor"]) {
      const editor=scenario==="editor";
      const p = await b.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: editor ? "reduce" : "no-preference",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(11000);
      await p.addInitScript(({flag,external}) => {
        let overlay = false,
          wallpaper = false;
        window.regions = 0;
        window.fullDesktop=async()=>{window.boxes=[[0,0,innerWidth,innerHeight,0]];return true};
        Object.assign(window, {
          desktopAction: async (k) => {window.action=k;return true},
          shortcutMenu:async()=>[{Name:"Writer",Group:"Desktop"},{Name:"Paint",Group:"Start menu"}],
          openShortcut:async(i)=>{window.seen=i;return true},
          loadLayout: async () =>
            JSON.stringify({
              editorFirst: flag,windowsBackground:external,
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
      }, {flag:editor,external:scenario==="windows"});
      await p.goto(pathToFileURL(path.resolve("Vesper.html")).href);
      await p.waitForFunction(() => window.ready);
      assert.deepEqual(await p.evaluate(() => window.request), [-1, editor]);
      assert.equal(await p.isHidden("#sky"),scenario==="windows");
      if(scenario==="workspace"){
        await p.waitForFunction(()=>window.boxes?.[0][2]===innerWidth);
        await p.click("nav [data-act=minimize]");
        await p.waitForSelector("#unfold");
        assert.ok(await p.isHidden("nav"));
        assert.equal(await p.evaluate(()=>window.action),undefined);
        await p.click("#unfold");
        await p.click("nav [data-act=allApps]");
        await p.fill("#appSearch","paint");
        await p.click("#appChoices button");
        assert.equal(await p.evaluate(()=>window.seen),1);
        await p.click("nav [data-act=calc]",{button:"right"});
        await p.uncheck("#pins input[data-key=calc]");
        assert.ok(await p.isHidden("nav [data-act=calc]"));
        await p.click('[aria-label="Move Calculator up"]');
        assert.equal(await p.evaluate(()=>JSON.parse(layoutWritten).order[2]),"calc");
        await p.keyboard.press("Escape");
        await p.evaluate(()=>{state.hidden=state.hidden.filter(x=>x!=="vinyl");refresh();island(true)});
        await p.waitForFunction(()=>$("#pill .art").offsetWidth===120);
        assert.ok(await p.evaluate(()=>$("#pill .art").offsetWidth>=116));
        assert.ok(await p.evaluate(()=>$("#vinyl button").offsetWidth>$("#vinyl").offsetWidth*.78));
        await p.keyboard.press("F2");
        await p.locator("#pages button").nth(1).click();
        await p.setInputFiles("#mediaFile",{name:"photo.png",mimeType:"image/png",buffer:await p.screenshot({clip:{x:1,y:1,width:16,height:16}})});
        await p.waitForFunction(()=>state.effect===-1 && !!localImage?.naturalWidth && !externalDesktop()&&!$("dialog").open);
        assert.ok(await p.evaluate(()=>base.width===0 && ridge.width===0 && curtains.every(c=>c.width===0)));
        assert.deepEqual(errors,[]);
        console.log("Dock collapse, restore, launcher, shortcut toggles, order, expanded artwork, record and local wallpaper passed");
        await p.close();continue;
      }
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
        await p.waitForFunction(()=>{
          const icon=$("nav [data-act=island]").getBoundingClientRect();
          return icon.width>55 && boxes.some(([l,t,r,b,d])=>
            Math.abs(l-icon.left)<5 && Math.abs(t-icon.top)<5 &&
            r>=icon.right && b>=icon.bottom && d>icon.width*.5 && d<icon.width*.6);
        });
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
            transparent && !externalDesktop() && !(await window.layerState()).wallpaper,
        );
        await p.keyboard.press("F3");
        await p.waitForFunction(() => !transparent);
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
