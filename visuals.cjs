const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const path=require("node:path")
const fs=require("node:fs")
const {pathToFileURL}=require("node:url")
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
 const errors=[]
 const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"})
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)})
 p.setDefaultTimeout(15000)
 await p.goto(pathToFileURL(path.resolve(process.env.VESPER_HTML||"Vesper.html")).href)
 await p.waitForFunction(()=>document.querySelectorAll("#scenes button").length>=36)
 const measured=await p.evaluate(()=>{
 const c=document.createElement("canvas")
 c.width=384;c.height=224
 const ctx=c.getContext("2d",{willReadFrequently:true})
 function hash(id,amplitude){
 bands=new Uint8Array(128).fill(amplitude)
 signal()
 renderScene(c,id)
 const values=ctx.getImageData(0,0,c.width,c.height).data
 let sum=0
 for(let k=0;k<values.length;k+=37)sum=(Math.imul(sum,31)+values[k])>>>0
 return sum
 }
 const hashes=[],flat=[]
 for(let id=1;id<scenes.length;id++){
 const a=hash(id,0),b=hash(id,203)
 hashes.push(a);if(a===b)flat.push(scenes[id])
 }
 bands=null
 return {unique:new Set(hashes).size,flat}
 })
 assert.equal(measured.unique,35)
 assert.deepEqual(measured.flat,[])
 console.log("35 distinct non-landscape scenes responded to simulated audio.")
 await p.evaluate(()=>{document.querySelector("dialog").showModal();page(1)})
 await p.waitForFunction(()=>document.querySelector("#scenes button:last-child canvas").getContext("2d").getImageData(80,40,1,1).data[3]===255)
 await p.locator("#scenes button").nth(20).click()
 await p.locator("#playlist button").first().click()
 await p.locator("#scenes button").nth(25).click()
 await p.locator("#playlist button").first().click()
 assert.deepEqual(await p.evaluate(()=>state.playlist),[20,25])
 if(process.env.CAPTURE)await p.screenshot({path:path.join(process.env.CAPTURE,"gallery.jpg")})
 await p.evaluate(()=>page(2))
 await p.selectOption('[data-pref=faceStyle]',"Sketch")
 await p.waitForSelector("#pixelGrid")
 const before=await p.evaluate(()=>state.pixelMap.join(""))
 await p.click("#pixelGrid",{position:{x:10,y:12}})
 assert.notEqual(await p.evaluate(()=>state.pixelMap.join("")),before)
 for(const name of ["Mochi","Firefly","Fox"])await p.selectOption('[data-pref=faceStyle]',name)
 await p.click('[data-act=close]')
 await p.reload()
 assert.deepEqual(await p.evaluate(before=>[state.effect,state.faceStyle,state.playlist,state.pixelMap.join("")!==before],before),[25,"Fox",[20,25],true])
 if(process.env.CAPTURE)await p.screenshot({path:path.join(process.env.CAPTURE,"meridian.jpg")})
 assert.deepEqual(errors,[])
 console.log("Scene thumbnails, playlist, companion presets and persistent pixel editing passed.")
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
