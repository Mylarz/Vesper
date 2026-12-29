function installDock() {
  if (mode !== "editor" || !native || typeof window.dockEntries !== "function")
    return;
  const controls = $("#control"),
    manager = document.createElement("div");
  manager.id = "dockManager";
  manager.innerHTML =
    '<div class="dockHead"><b>My applications</b><button type="button" id="dockAdd">＋ Pin app</button></div><p id="dockNotice" role="status">Choose an application on a local drive. Use the same folder name to group pins. Right-click a dock icon for its windows.</p><div id="dockPins"></div><label>Window previews<input type="checkbox" id="dockLive"></label>';
  controls.append(manager);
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
        window.dockIcon(item.Key).catch(() => ""),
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
    if (!(await window.dockLaunch(item.Key)))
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
    const limit = Math.max(
      0,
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
    if (more && innerWidth > 550) {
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
    rows = result;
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
