function installDock() {
  if (mode !== "editor" || !native || typeof window.dockEntries !== "function")
    return;
  const manager = document.createElement("div");
  manager.id = "dockManager";
  manager.innerHTML =
    '<div class="dockHead"><b>My applications</b><button type="button" id="dockAdd">＋ Pin app</button></div><p id="dockNotice" role="status">Choose an application on a local drive. Use the same folder name to group pins. Right-click a dock icon for its windows.</p><div id="dockPins"></div><label>Window previews<input type="checkbox" id="dockLive"></label>';
  $("#dockTop").after(manager);
  const add=make(nav,"+ ",()=>picker.click());
  add.className="addFirst";add.title="Pin an app";add.setAttribute("aria-label","Pin an app");add.hidden=true;
  const edit=()=>{if(panel.open)panel.close();$("dialog").showModal();page(3);manager.scrollIntoView({block:"start"})};
  add.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();edit()};
  const panel = document.createElement("dialog");
  panel.id = "dockPanel";
  panel.setAttribute("aria-label", "Dock applications");
  panel.innerHTML =
    '<div class="dockHead"><b></b><button type="button" aria-label="Close application list">✕</button></div><div class="dockPreview" hidden></div><div class="dockWindows"></div><div class="dockActions"></div>';
  document.body.append(panel);
  const notice = $("#dockNotice"),
    picker = $("#dockAdd"),
    pins = $("#dockPins"),
    live = $("#dockLive");
  const stage = panel.querySelector(".dockPreview");
  live.checked = state.dockLive === true;
  live.onchange = () => {
    state.dockLive = live.checked;
    save();
  };
  panel.querySelector("button").onclick = () => panel.close();
  let rows = [],
    fingerprint = "",
    request = 0,
    preview = 0,
    displayed = "",
    timer = 0;
  const icons = new Map();
  let draggedPin="";

  function picture(b, item) {
    const fallback = item.Name.trim().slice(0, 1).toUpperCase() || "?";
    const span = document.createElement("span");
    span.className = "dockImage";
    span.textContent = fallback;
    b.prepend(span);
    if (!icons.has(item.Key)) {
      if (icons.size > 108) icons.clear();
      icons.set(
        item.Key,
        (item.Desktop?window.desktopIcon(item.Key):window.dockIcon(item.Key)).catch(() => ""),
      );
    }
    icons.get(item.Key).then((url) => {
      if (!url.startsWith("data:image/png;base64,") || !span.isConnected)
        return;
      const img = new Image();
      img.alt = "";
      img.draggable = false;
      img.src = url;
      span.replaceChildren(img);
    });
  }
  function stopPreview() {
    clearTimeout(timer);
    preview++;
    if (displayed !== "") {
      displayed = "";
      window.dockPreview(0, [0, 0, 0, 0]);
    }
    stage.textContent = "";
  }
  function show(entry) {
    if (!live.checked || !panel.open || stage.hidden) return;
    stopPreview();
    const id = preview;
    stage.textContent = "Preview";
    timer = setTimeout(async () => {
      if (id !== preview || !panel.open) return;
      displayed = entry.ID;
      const r = stage.getBoundingClientRect();
      const bounds = [r.x, r.y, r.width, r.height].map((n) =>
        Math.max(0, Math.round(n * devicePixelRatio)),
      );
      const ok = await window.dockPreview(entry.ID, bounds);
      if (id === preview) stage.textContent = ok ? "" : "Preview unavailable";
    }, 260);
  }
  panel.onclose = () => {
    if (panel.open) return;
    stopPreview();
    panel.querySelector(".dockWindows").replaceChildren();
  };
  panel.onscroll = stopPreview;
  window.addEventListener("blur", stopPreview);
  window.addEventListener("resize", () => {
    stopPreview();
    fingerprint = "";
    render();
  });
  async function change(key, step) {
    if(step && window.desktopItems){
      const ids=rows.filter(x=>x.Pinned).map(x=>x.Key),i=ids.indexOf(key);
      if(i<0||!ids[i+step])return;
      [ids[i],ids[i+step]]=[ids[i+step],ids[i]];
      state.pinOrder=ids;save();await refreshWindows();return;
    }
    if(!step && key.startsWith("desk-")){
      state.deskPins=state.deskPins.filter(k=>k!==key);save();await refreshWindows();return;
    }
    if (!(await window.dockChange(key, step)))
      notice.textContent = "Could not update pins.";
    else
      notice.textContent = step ? "Pin order saved." : "Application unpinned.";
    await refreshWindows();
  }
  if (
    !state.folders ||
    typeof state.folders !== "object" ||
    Array.isArray(state.folders)
  )
    state.folders = {};
  const folderName = (item) =>
    typeof state.folders[item.Key] === "string"
      ? state.folders[item.Key].trim().slice(0, 20)
      : "";
  function groupedRows() {
    const folders = new Map(),
      output = [];
    for (const item of rows) {
      const name = item.Pinned && folderName(item);
      if (!name) {
        output.push(item);
        continue;
      }
      const key = name.toLocaleLowerCase();
      if (!folders.has(key)) {
        const folder = { Name: name, Members: [], Windows: [] };
        output.push(folder);
        folders.set(key, folder);
      }
      const folder = folders.get(key);
      folder.Members.push(item);
      folder.Windows.push(...item.Windows);
    }
    return output;
  }
  let pinsKey = "";
  function pinList() {
    const saved = rows.filter((x) => x.Pinned);
    const signature = JSON.stringify(saved.map((x) => [x.Key, x.Name]));
    if (signature === pinsKey) return;
    pinsKey = signature;
    pins.replaceChildren();
    saved.forEach((item, i) => {
      const row = document.createElement("div"),
        name = document.createElement("span");
      row.className = "dockPinRow";
      name.textContent = item.Name;
      row.append(name);
      picture(row, item);
      for (const [text, step, description] of [
        ["↑", -1, "Move up"],
        ["↓", 1, "Move down"],
        ["×", 0, "Unpin"],
      ]) {
        const b = make(row, text, () => change(item.Key, step));
        b.setAttribute("aria-label", description + " " + item.Name);
        b.title = description;
        b.disabled = step !== 0 && (i + step < 0 || i + step >= saved.length);
      }
      const folder = document.createElement("input");
      folder.type = "text";
      folder.placeholder = "Folder";
      folder.maxLength = 20;
      folder.setAttribute("aria-label", "Folder for " + item.Name);
      folder.value = folderName(item);
      folder.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          folder.blur();
        }
      };
      folder.onchange = () => {
        const value = folder.value.trim();
        folder.value = value;
        if (value) state.folders[item.Key] = value;
        else delete state.folders[item.Key];
        save();
        render();
        notice.textContent = value
          ? "Grouped in " + value + ". Use the same name for other apps."
          : "Removed from folder.";
      };
      row.append(folder);
      pins.append(row);
    });
  }
  picker.onclick = async () => {
    picker.disabled = true;
    notice.textContent = "Choose a trusted .exe in the Windows file picker.";
    try {
      await window.dockSelect();
      let result = "pending";
      while (result === "pending") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        result = await window.dockSelection();
      }
      notice.textContent =
        result === "pinned"
          ? "Application pinned."
          : result === "cancelled"
            ? "Selection cancelled."
            : result;
      if (result === "pinned") await refreshWindows();
    } catch {
      notice.textContent = "The file picker could not open.";
    } finally {
      picker.disabled = false;
    }
  };
  async function launch(item) {
    if (panel.open) panel.close();
    if (!(await (item.Desktop?window.desktopOpen(item.Key):window.dockLaunch(item.Key))))
      toast("Application unavailable. Try pinning it again.");
  }
  async function focus(w) {
    if (panel.open) panel.close();
    if (!(await window.focusApp(w.ID))) toast("Window unavailable");
  }
  function open(item, folder = null) {
    if (panel.open) panel.close();
    stopPreview();
    const list = panel.querySelector(".dockWindows"),
      actions = panel.querySelector(".dockActions");
    list.replaceChildren();
    actions.replaceChildren();
    panel.querySelector("b").textContent = item
      ? item.Name
      : folder?.Name || "Dock applications";
    const showPreview =
      !!item?.Windows.length && live.checked && innerHeight >= 450;
    stage.hidden = !showPreview;
    if (item) {
      for (const w of item.Windows) {
        const b = make(
          list,
          w.Title + (w.Minimized ? " · Minimized" : ""),
          () => focus(w),
        );
        b.onpointerenter = b.onfocus = () => show(w);
      }
      if (item.Pinned) {
        make(actions, item.Windows.length ? "Open another" : "Open", () =>
          launch(item),
        );
        make(actions, "Unpin", () => {
          panel.close();
          change(item.Key, 0);
        });
      }
    } else {
      for (const group of folder?.Members || rows) {
        const b = make(
          list,
          group.Name +
            (group.Windows.length ? " · " + group.Windows.length : ""),
          () => {
            panel.close();
            pick(group);
          },
        );
        picture(b, group);
      }
    }
    make(actions,"Edit dock",edit);
    panel.showModal();
    if (showPreview) show(item.Windows[0]);
  }
  function pick(item) {
    if (item.Members) return open(null, item);
    if (item.Windows.length > 1) return open(item);
    if (item.Windows.length === 1) return focus(item.Windows[0]);
    return launch(item);
  }
  function render() {
    const visible = elements.filter((el) => !el.hidden).length;
    add.hidden=visible>0||rows.length>0;
    const limit = Math.max(
      1,
      Math.min(16, Math.floor((innerWidth - 44) / 58) - visible),
    );
    const key = JSON.stringify([rows, limit, state.folders]);
    if (fingerprint === key) return;
    fingerprint = key;
    pinList();
    const engine = rows.find(
      (item) => item.Pinned && /^wallpaper(32|64)$/i.test(item.Name),
    );
    for (const button of all("[data-engine]")) {
      button.disabled = !engine || !window.engineControl;
      button.onclick = async () => {
        if (!engine) return;
        const sent = await window.engineControl(
          engine.Key,
          button.dataset.engine,
        );
        $("#engineStatus").textContent = sent
          ? "Command sent to " + engine.Name + "."
          : "Check the pinned Wallpaper Engine app.";
      };
    }
    if (!engine)
      $("#engineStatus").textContent =
        "Waiting for a pinned Wallpaper Engine app.";
    else if ($("#engineStatus").textContent.startsWith("Waiting"))
      $("#engineStatus").textContent = engine.Name + " pinned.";
    all("nav .dockExtra").forEach((el) => el.remove());
    const grouped = groupedRows();
    const more = grouped.length > limit;
    const shown = grouped.slice(0, Math.max(0, limit - (more ? 1 : 0)));
    for (const item of shown) {
      const b = make(nav, "", () => pick(item));
      b.className = "dockExtra";
      if(item.Pinned && window.desktopItems){
        b.draggable=true;
        b.ondragstart=e=>{
          draggedPin=item.Key;
          e.dataTransfer.effectAllowed="move";
          e.dataTransfer.setData("text/plain",item.Name);
        };
        b.ondragover=e=>{if(draggedPin)e.preventDefault()};
        b.ondragend=()=>{draggedPin=""};
        b.ondrop=e=>{
          e.preventDefault();
          const keys=rows.filter(r=>r.Pinned).map(r=>r.Key);
          const from=keys.indexOf(draggedPin),to=keys.indexOf(item.Key);
          if(from<0||to<0||from===to)return;
          keys.splice(to,0,keys.splice(from,1)[0]);
          draggedPin="";state.pinOrder=keys;save();refreshWindows();
        };
      }
      b.classList.toggle("running", item.Windows.length > 0);
      b.setAttribute("aria-label", item.Name);
      b.oncontextmenu = (e) => {
        e.preventDefault();
        item.Members ? open(null, item) : open(item);
      };
      b.classList.toggle(
        "minimized",
        item.Windows.length > 0 && item.Windows.every((w) => w.Minimized),
      );
      if (item.Members) {
        b.classList.add("dockFolder");
        const grid = document.createElement("span");
        grid.className = "folderGrid";
        for (const member of item.Members.slice(0, 4).reverse())
          picture(grid, member);
        b.append(grid);
      } else picture(b, item);
      if (item.Windows.length > 1) {
        const badge = document.createElement("small");
        badge.textContent = item.Windows.length;
        b.append(badge);
      }
    }
    if (more) {
      const b = make(nav, "•••", () => open(null));
      b.className = "dockExtra dockOverflow";
      b.setAttribute("aria-label", "More applications");
    }
    animateClip();
  }
  refreshWindows = async () => {
    const token = ++request;
    const result = await window.dockEntries(!!state.running);
    if (token !== request) return;
    const pinned=result.filter(x=>x.Pinned);
    for(const key of state.deskPins){
      const item=deskCatalog.get(key);
      if(item)pinned.push({...item,Desktop:true,Pinned:true,Windows:[]});
    }
    if(window.desktopItems){
      const ranks=new Map(state.pinOrder.map((key,i)=>[key,i]));
      pinned.sort((a,b)=>(ranks.get(a.Key)??9999)-(ranks.get(b.Key)??9999));
    }
    rows=[...pinned,...result.filter(x=>!x.Pinned)];
    render();
  };
  window.addEventListener("resize", render);
  const observer = new MutationObserver(render);
  for (const el of elements)
    observer.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  make(manager, "Browse dock apps", () => open(null));
  refreshWindows();
}

async function openLauncher(){
  const panel=$("#launcher"),input=$("#appSearch"),results=$("#appChoices");
  if(panel.open)return;
  input.value="";
  results.textContent="Loading shortcuts…";
  panel.showModal();
  input.focus();
  $("#launcherClose").onclick=()=>panel.close();
  $("#windowsApps").onclick=()=>{panel.close();window.desktopAction("allApps")};
  let items=[];
  function render(){
    results.replaceChildren();
    const q=input.value.trim().toLowerCase();
    items.forEach(({Name,Group},i)=>{
      if(!(Name+" "+Group).toLowerCase().includes(q))return;
      const b=make(results,Name,async()=>{
        if(await window.openShortcut(i))panel.close();
        else b.textContent="Unavailable · "+Name;
      });
      const group=document.createElement("small");
      group.textContent=Group;b.append(group);
    });
    if(!results.children.length)results.textContent="No matching shortcuts";
    results.scrollTop=0;updateClip();
  }
  input.oninput=render;
  input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)results.querySelector("button")?.click()};
  try{items=await window.shortcutMenu();render()}
  catch{results.textContent="Shortcuts unavailable"}
}

// Desktop item keys stay stable when Windows changes directory enumeration order.
const deskCatalog=new Map(),deskPictures=new Map();
let iconsReady=false,iconFrame=0,iconPage=0,draggingIcon=false;
const pendingPictures=[];
let readingPictures=false;
// Avoid flooding the WebView message queue while Windows resolves shortcuts.
async function readPictures(){
  if(readingPictures)return;
  readingPictures=true;
  try{
    while(pendingPictures.length){
      const tasks=pendingPictures.splice(0,4);
      await Promise.all(tasks.map(async({key,finish})=>{
        try{finish(await window.desktopIcon(key))}catch{finish("")}
      }));
      if(pendingPictures.length)await new Promise(r=>setTimeout(r,12));
    }
  }finally{readingPictures=false}
}
function scheduleIcons(){
  if(!iconsReady||iconFrame)return;
  iconFrame=requestAnimationFrame(()=>{iconFrame=0;if(!draggingIcon)placeIcons()});
}
function installSurface(){
  iconsReady=true;
  const panel=$("#deskPrefs");
  panel.hidden=false;
  async function reload(){
    $("#deskRefresh").disabled=true;
    try{
      const items=await window.desktopItems();
      deskCatalog.clear();deskPictures.clear();
      for(const item of items)deskCatalog.set(item.Key,item);
      iconPage=0;
      scheduleIcons();
      await refreshWindows();
    }catch{toast("Desktop items unavailable")}
    finally{$("#deskRefresh").disabled=false}
  }
  $("#deskRefresh").onclick=reload;
  $("#deskReset").onclick=()=>{state.deskPositions={};iconPage=0;save();scheduleIcons()};
  $("#iconClose").onclick=()=>$("#iconMenu").close();
  window.addEventListener("keydown",e=>{
    if(e.key==="F5"&&!$("dialog[open]")){e.preventDefault();reload()}
  });
  document.addEventListener("pointerup",e=>{if(e.target.closest("main section"))scheduleIcons()});
  if(window.engineRunning&&!state.backgroundChoice&&!$("#externalDesktop").hidden){
    const enginePoll=setInterval(async()=>{
      if(state.backgroundChoice||externalDesktop()){clearInterval(enginePoll);return}
      if(!transparent||document.hidden||$("dialog[open]")||draggingIcon)return;
      if(await window.engineRunning().catch(()=>false)){
        if(!state.backgroundChoice&&transparent&&!$("dialog[open]")){
          clearInterval(enginePoll);
          state.windowsBackground=true;
          updateOverlay(true);
        }
      }
    },6000);
  }
  reload();
}
async function toggleDeskPin(item){
  if(state.deskPins.includes(item.Key))state.deskPins=state.deskPins.filter(k=>k!==item.Key);
  else if(state.deskPins.length<64)state.deskPins.push(item.Key);
  else return toast("Unpin a desktop item first");
  save();await refreshWindows();
}
function iconOptions(item){
  const panel=$("#iconMenu");
  panel.querySelector("b").textContent=item.Name;
  $("#iconOpen").onclick=()=>{panel.close();openItem(item)};
  $("#iconPin").textContent=state.deskPins.includes(item.Key)?"Unpin from dock":"Pin to dock";
  $("#iconPin").onclick=()=>{panel.close();toggleDeskPin(item)};
  panel.showModal();
}
async function openItem(item){
  if(!await window.desktopOpen(item.Key))toast("Item unavailable. Press F5 to refresh.");
}
function placeIcons(){
  const grid=$("#desktopGrid");
  const windows=externalDesktop();
  grid.hidden=!state.showIcons||(windows&&!state.styledExternal);
  $("#deskNote").textContent=windows?
    (state.styledExternal?"To avoid duplicates, hide Windows icons under View → Show desktop icons in the Windows desktop menu.":"Windows icons are active. Enable styled icons to use your Vesper layout here."):
    "Drag to arrange. Double-click to open. Right-click to pin. F5 refreshes.";
  if(grid.hidden){grid.replaceChildren();updateClip();return}
  const size=Number(state.iconSize),w=Math.max(84,size+26),h=size+43;
  const maxX=Math.max(10,innerWidth-w-10),maxY=Math.max(54,innerHeight-106-h);
  const blocks=widgets.filter(x=>!x.hidden).map(x=>x.getBoundingClientRect());
  function fits(x,y){return !blocks.some(b=>x<b.right+4&&x+w>b.left-4&&y<b.bottom+4&&y+h>b.top-4)}
  const spots=[];
  for(let x=10;x<=maxX;x+=w+4)for(let y=54;y<=maxY;y+=h+4)if(fits(x,y))spots.push([x,y]);
  if(!spots.length)spots.push([10,54]);
  // One region per visible icon in Windows wallpaper mode.
  spots.length=Math.min(240,spots.length);
  const items=[...deskCatalog.values()],pages=Math.ceil(items.length/spots.length);
  iconPage=Math.max(0,Math.min(pages-1,iconPage));
  const buttons=[],occupied=[];
  function free(x,y){return !occupied.some(([a,b])=>Math.abs(a-x)<w&&Math.abs(b-y)<h)}
  const shown=items.slice(iconPage*spots.length,(iconPage+1)*spots.length);
  // On crowded pages snap to a free cell instead of covering another item.
  const dense=shown.length>spots.length/4;
  shown.sort((a,b)=>Number(!!state.deskPositions[b.Key])-Number(!!state.deskPositions[a.Key]));
  for(const item of shown){
    const saved=state.deskPositions[item.Key];
    let x,y;
    if(Array.isArray(saved)&&saved.length===2&&saved.every(v=>Number.isFinite(v)&&v>=0&&v<=1)){
      x=10+saved[0]*(maxX-10);y=54+saved[1]*(maxY-54);
    }
    if(dense && x!==undefined){
      let distance=Infinity,closest=null;
      for(const point of spots){
        const d=(point[0]-x)**2+(point[1]-y)**2;
        if(d<distance&&free(...point)){closest=point;distance=d}
      }
      if(closest)[x,y]=closest;
    }
    if(x===undefined||!fits(x,y)||!free(x,y)){
      [x,y]=spots.find(([a,b])=>free(a,b))||spots[occupied.length];
    }
    occupied.push([x,y]);
    const b=document.createElement("button"),tile=document.createElement("span"),text=document.createElement("span");
    b.className="deskIcon";b.title=item.Name;b.setAttribute("aria-label",item.Name);
    b.style.cssText="left:"+x+"px;top:"+y+"px;width:"+w+"px;height:"+h+"px";
    text.textContent=item.Name;tile.textContent=item.Name[0]||"•";b.append(tile,text);
    if(!deskPictures.has(item.Key)){
      deskPictures.set(item.Key,new Promise(finish=>pendingPictures.push({key:item.Key,finish})));
      readPictures();
    }
    deskPictures.get(item.Key).then(url=>{
      if(!url?.startsWith("data:image/png;base64,")||!b.isConnected)return;
      const image=new Image();image.alt="";image.draggable=false;image.src=url;tile.replaceChildren(image);
    });
    let start=null;
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY];
    };
    b.onpointermove=e=>{
      if(!start)return;
      let dx=e.clientX-start[0],dy=e.clientY-start[1];
      if(!draggingIcon&&Math.hypot(dx,dy)<5)return;
      draggingIcon=true;b.classList.add("moving");
      b.style.left=Math.max(10,Math.min(maxX,x+dx))+"px";
      b.style.top=Math.max(54,Math.min(maxY,y+dy))+"px";
      updateClip();
    };
    b.onpointerup=e=>{
      if(!draggingIcon||nav.hidden)return;
      const r=nav.getBoundingClientRect();
      if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
        draggingIcon=false;start=null;b.classList.remove("moving");
        if(!state.deskPins.includes(item.Key))toggleDeskPin(item);
        scheduleIcons();
      }
    };
    b.onlostpointercapture=()=>{
      start=null;if(!draggingIcon)return;
      draggingIcon=false;b.classList.remove("moving");
      const a=parseFloat(b.style.left),c=parseFloat(b.style.top);
      if(fits(a,c)){
        state.deskPositions[item.Key]=[(a-10)/Math.max(1,maxX-10),(c-54)/Math.max(1,maxY-54)];save();
      }
      scheduleIcons();
    };
    b.ondblclick=()=>openItem(item);
    b.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();openItem(item)}};
    b.oncontextmenu=e=>{e.preventDefault();iconOptions(item)};
    buttons.push(b);
  }
  if(pages>1){
    const next=document.createElement("button");next.id="deskPage";
    next.textContent=(iconPage+1)+" / "+pages+" ›";next.title="Next page of desktop icons";
    next.onclick=()=>{iconPage=(iconPage+1)%pages;scheduleIcons()};
    buttons.push(next);
  }
  grid.replaceChildren(...buttons);updateClip();
}
