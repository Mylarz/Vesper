const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME});
 try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 page.setDefaultTimeout(16000);
 page.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 await page.addInitScript(()=>{
   let overlay=true;
   const art=document.createElement("canvas");art.width=art.height=96;const ctx=art.getContext("2d");const gradient=ctx.createLinearGradient(0,0,90,90);gradient.addColorStop(0,"#ee937c");gradient.addColorStop(1,"#353283");ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);const picture=art.toDataURL();
   Object.assign(window,{
    rendererHealth:async ok=>window.ready=ok,
    loadLayout:async()=>localStorage.layout||"{}",
    writeLayout:async raw=>{localStorage.layout=raw},
    startDesktop:async()=>0,desktopAction:async()=>true,
    desktopItems:async()=>Array.from({length:window.testCount||8},(_,i)=>({Key:"desk-"+i,Name:"Shortcut "+i,Kind:"Shortcut"})),
    desktopOpen:async k=>(window.itemOpened=k,true),desktopIcon:async()=>picture,
    engineRunning:async()=>localStorage.engine==="yes",fullDesktop:async()=>true,
    overlayMode:async active=>(overlay=active,true),clipWidgets:async r=>(window.regions=r,true),
    layerState:async()=>({}),systemStatus:async()=>({Overlay:overlay,Monitors:1,AC:true,Memory:5,CPU:3,Charge:80,Total:30,Free:20}),
    dockEntries:async()=>[],dockIcon:async()=>picture,
    mediaInfo:async()=>({Title:"Long song title ".repeat(9),Artist:"Long artist ".repeat(8),Duration:3876000,Position:306000,Playing:true,Art:picture}),
    seekSession:async v=>window.sought=v
   });
 });
 await page.route("http://mock.local/",r=>r.fulfill({contentType:"text/html",body:fs.readFileSync("Vesper.html","utf8")}));
 await page.goto("http://mock.local/");
 await page.waitForFunction(()=>window.ready);
 await page.waitForSelector(".deskIcon");
 assert.equal(await page.locator("nav [data-act]:visible").count(),0);
 await page.locator(".deskIcon").first().dblclick();
 assert.equal(await page.evaluate(()=>window.itemOpened),"desk-0");
 const box=await page.locator(".deskIcon").first().boundingBox();
 await page.mouse.move(box.x+22,box.y+22);
 await page.mouse.down();await page.mouse.move(602,400,{steps:10});await page.mouse.up();
 await page.waitForFunction(()=>state.deskPositions["desk-0"]);
 for(let i=0;i<2;i++){
  await page.click('.deskIcon[title="Shortcut '+i+'"]',{button:"right"});
  await page.click("#iconPin");
 }
 await page.click('nav [aria-label="Shortcut 1"]');
 assert.equal(await page.evaluate(()=>window.itemOpened),"desk-1");
 await page.click('nav [aria-label="Shortcut 0"]',{button:"right"});
 await page.getByText("Edit dock",{exact:true}).click();
 await page.click('[aria-label="Move up Shortcut 1"]');
 await page.keyboard.press("Escape");
 await page.reload();await page.waitForSelector(".dockExtra");
 assert.equal(await page.locator("nav .dockExtra").first().getAttribute("aria-label"),"Shortcut 1");
 assert.ok((await page.locator('.deskIcon[title="Shortcut 0"]').boundingBox()).x>500);
 await page.locator("nav .dockExtra").first().dragTo(page.locator("nav .dockExtra").last());
 await page.waitForFunction(()=>state.pinOrder[0]==="desk-0");
 await page.click("#pill");
 await page.waitForSelector("#timeline");
 await page.screenshot({path:"/tmp/stress.png"});
 for(const width of [1440,1024,720,390,320]){
   await page.setViewportSize({width,height:760});
   for(const zoom of [.75,1,1.45]){
    const rects=await page.evaluate(z=>{
      state.zoom=z;placeIsland();updateTools();
      return ["#pill .art","#player .track","#progressLine","#player .controls","aside","#timeline"].map(s=>$(s).getBoundingClientRect().toJSON())
    },zoom);
    const [art,title,line,controls,bar,slider]=rects;
    assert.ok(art.right<=line.left&&title.bottom<=line.top&&line.bottom<=controls.top&&controls.bottom<=bar.bottom&&slider.width>15,JSON.stringify({width,zoom,rects}));
   }
 }
 await page.setViewportSize({width:1280,height:800});
 await page.evaluate(()=>{window.testCount=400;$("#deskRefresh").click()});
 await page.waitForSelector("#deskPage");
 await page.click("#deskPage");
 await page.evaluate(()=>{localStorage.engine="yes"});
 await page.reload();await page.waitForFunction(()=>window.ready&&externalDesktop());
 assert.equal(await page.isVisible("#sky"),false);
 assert.equal(await page.isVisible(".deskIcon"),false);
 await page.keyboard.press("F2");await page.check('[data-pref="styledExternal"]');
 await page.waitForSelector(".deskIcon");
 await page.click("#ownDesktop");await page.waitForFunction(()=>!externalDesktop());
 assert.ok(await page.isVisible("#sky"));
 await page.evaluate(async()=>{for(let i=0;i<20;i++){await desktopBackground(i%2===1);island(i%2===0)}});
 assert.deepEqual(errors,[]);
 console.log("Desktop drag, launch, pin, reorder, persistence, 15 player layouts, 400 files, engine detection and 20 switches passed");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
