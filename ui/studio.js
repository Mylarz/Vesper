const fields = all("[data-pref]"),
  back = [],
  forward = [],
  nav = $("nav"),
  elements = [...nav.children],
  movie = $("#movie"),
  timeline = $("#timeline");
const scenes = [
  "Landscape",
  "Dot torus",
  "Aurora",
  "Saturn",
  "Chrome",
  "Galaxy",
  "Crystal",
  "Scope",
  "Horizon",
  "Terrain",
  "Silk",
  "Orbit",
  "Plasma",
  "Singularity",
  "Embers",
  "Geometry",
  "Snowfall",
  "Rain",
  "Night sky",
  "Ripple",
];
const hues = [
  240, 347, 158, 26, 207, 253, 196, 160, 343, 213, 284, 43, 201, 313, 22, 242,
  207, 214, 228, 175,
];
let gaze = 0,
  lastPointer = Date.now(),
  pointer = [0.5, 0.5],
  bands = null,
  blocked = false,
  eco = false,
  streaming = false;
let localImage,
  backgroundURL,
  photoURL,
  meta = null,
  focusEnd = 0,
  remaining = 0,
  art = "",
  transparent = false,
  clipFrame = 0,
  lastBoxes = "";
const limit = () => (eco ? 15 : Number(state.fps));
const snap = (x) => (state.snap ? Math.round(x / 12) * 12 : x);
const level = (i) =>
  Math.min(1, (((audio.paused ? bands : data)?.[i] || 0) * state.gain) / 25500);
const getLayout = () =>
  JSON.stringify([
    state.positions,
    state.hidden,
    state.sizes,
    state.opacity,
    state.layerOrder,
  ]);
function remember() {
  back.push(getLayout());
  if (back.length > 40) back.shift();
  forward.length = 0;
}
function historyStep(src, dest) {
  if (!src.length) return;
  dest.push(getLayout());
  [
    state.positions,
    state.hidden,
    state.sizes,
    state.opacity,
    state.layerOrder,
  ] = JSON.parse(src.pop());
  refresh();
  save();
}
function make(parent, name, action) {
  const b = document.createElement("button");
  b.textContent = name;
  b.onclick = action;
  parent.append(b);
  return b;
}
function page(i) {
  all("article").forEach((el, k) => (el.hidden = i !== k));
  all("#pages button").forEach((el, k) =>
    el.classList.toggle("active", i === k),
  );
}
function adjust(el, delta) {
  if (state.locked) return;
  remember();
  state.sizes[el.id] = Math.max(
    0.75,
    Math.min(1.75, (state.sizes[el.id] || 1) + delta),
  );
  layout();
  save();
  animateClip();
}
function editor(el) {
  const row = $("#editTools");
  row.replaceChildren();
  const run = (key, f) =>
    make(row, key, () => {
      $("#edit").close();
      f();
    });
  run("Smaller", () => adjust(el, -0.15));
  run("Larger", () => adjust(el, 0.15));
  run("Opacity", () => {
    remember();
    state.opacity[el.id] = ((state.opacity[el.id] || 25) + 20) % 100;
    layout();
    save();
  });
  run("Bring forward", () => {
    remember();
    state.layerOrder[el.id] = ++z;
    layout();
    save();
  });
  run("Stack with…", () => stackMenu(el));
  run("Cycle stack", () => cycle(el));
  run("Hide", () => {
    remember();
    state.hidden.push(el.id);
    refresh();
    save();
  });
  $("#edit").showModal();
}
function applyPrefs() {
  const b = document.body;
  b.dataset.mode = mode;
  motionPrefs();
  b.dataset.finish = state.finish;
  b.dataset.bar = state.bar;
  b.dataset.dock = state.dockFinish;
  b.style.setProperty("--dockTint", state.dockTint);
  b.style.setProperty("--iconTint",state.iconTint);
  b.style.setProperty("--iconSize",state.iconSize+"px");
  b.dataset.icons=state.iconFinish;
  scheduleIcons();
  b.style.setProperty("--accent", state.accent);
  b.style.setProperty("--glassBlur", state.blur + "px");
  b.style.setProperty("--mag", 1 + state.magnify / 100);
  b.classList.toggle("reduce", state.reduced);
  b.classList.toggle("dots", state.dots);
  b.classList.toggle("auto", state.hideDock);
  fields.forEach((el) => {
    if (el.type === "checkbox") el.checked = state[el.dataset.pref];
    else el.value = state[el.dataset.pref];
  });
  all("#scenes button").forEach((el, i) =>
    el.classList.toggle("active", state.effect === i),
  );
  elements.forEach((el) => (el.hidden = state.pins.includes(el.dataset.act)));
  all("#pins input").forEach(el=>el.checked=!state.pins.includes(el.dataset.key));
  syncCapture();
  movie.hidden = !(backgroundURL && !localImage && state.effect === -1);
  if (externalDesktop() || resting || movie.hidden || state.paused || blocked) movie.pause();
  else movie.play().catch(() => toast("Video unavailable"));
  sky.hidden = !movie.hidden;
}
function initStudio() {
  if(typeof installWidgets==="function")installWidgets();
  if(typeof installVisuals==="function")installVisuals();
  document.body.classList.toggle("web", !native);
  if (mode === "island") {
    bar.onpointerdown = null;
    bar.onwheel = null;
  }
  if (state.effect === -1) state.effect = 0;
  z = Math.max(2, ...Object.values(state.layerOrder));
  extras.forEach((id, i) => {
    const el = $("#" + id);
    el.style.left = (0.22 + (i % 3) * 0.17) * 100 + "%";
    el.style.top = (0.11 + Math.floor(i / 3) * 0.19) * 100 + "%";
  });
  ["Workspace", "Scenes", "Widgets", "Dock & island", "Performance"].forEach(
    (s, i) => make($("#pages"), s, () => page(i)),
  );
  page(0);
  scenes.forEach((s, i) => {
    const b = make($("#scenes"), s, () => {
      state.effect = i;
      if(externalDesktop()) desktopBackground(true);
      refresh();
      save();
    });
    b.style.setProperty("--tint", "hsl(" + hues[i] + " 55% 40%)");
  });
  fields.forEach(
    (el) =>
      (el.oninput = () => {
        const key = el.dataset.pref;
        state[key] =
          el.type === "checkbox"
            ? el.checked
            : typeof state[key] === "number"
              ? Number(el.value)
              : el.value;
        if(key==="reduced" && state.reduced){state.motionOverride=false;$("#motionHint").textContent="Transitions off."}
        if (key === "running") refreshWindows();
        if (key === "minutes") {
          state.minutes = Math.min(120, Math.max(1, state.minutes));
          resetFocus();
        }
        layout();
        if (mode !== "island" && (state.paused || key === "resolution")) {
          paint();
          companion();
        }
        if(el.type!=="range")save();
      }),
  );
  for(const el of fields)if(el.type==="range")el.addEventListener("change",save);
  $("#undo").onclick = () => historyStep(back, forward);
  $("#redo").onclick = () => historyStep(forward, back);
  widgets.forEach((el) => {
    el.oncontextmenu = (e) => {
      e.preventDefault();
      editor(el);
    };
    el.onwheel = (e) => {
      if (e.altKey) {
        e.preventDefault();
        adjust(el, e.deltaY < 0 ? 0.1 : -0.1);
      }
    };
  });
  window.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,select")) return;
    if (e.ctrlKey && ["z", "y"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "y" || e.shiftKey) historyStep(forward, back);
      else historyStep(back, forward);
    }
    if (e.key === "F2" && mode === "editor") $("dialog").showModal();
    if (e.key === "F3" && mode === "editor") toggleOverlay();
  });
  document.addEventListener("pointermove", (e) => {
    pointer = [e.clientX / innerWidth, e.clientY / innerHeight];
    lastPointer = Date.now();
    const box = $("#face").getBoundingClientRect();
    gaze = Math.round(
      Math.max(-1, Math.min(1, (e.clientX - box.x - box.width / 2) / 170)),
    );
    if(e.buttons)updateClip();
  });
  document.addEventListener("click", (e) => {
    if (["standard", "night"].includes(e.target.closest("button")?.dataset.act))
      back.length = forward.length = 0;
  });
  initDock();
  initTools();
  initExtras();
  if (native) initWindows();
  if (mode !== "editor") {
    let lastConfig = "";
    setInterval(async () => {
      const raw = await window.loadLayout();
      if (!raw || raw === lastConfig) return;
      lastConfig = raw;
      try {
        const changes = JSON.parse(raw);
        migrate(changes);
        if (state.effect === -1) state.effect = 0;
        refresh();
      } catch {}
    }, 1500);
  }
  if(typeof installDock==="function")installDock();
}
function foldDock(fold){
  nav.hidden=fold;
  $("#unfold").hidden=!fold;
  nav.classList.toggle("shown",!fold);
  if(!fold)animateUI(nav,[{opacity:0,translate:"0 12px"},{opacity:1,translate:"0 0"}],220);
  updateClip();
}
function initDock() {
  let dragging = null;
  for (const key of state.order) {
    const el = elements.find((b) => b.dataset.act === key);
    if (el) nav.append(el);
  }
  elements.forEach((el) => {
    el.draggable = true;
    el.ondragstart = (e) => {
      dragging = el;
      e.dataTransfer.setData("text/plain", el.dataset.act);
    };
    el.ondragover = (e) => {
      if (dragging) e.preventDefault();
    };
    el.ondrop = (e) => {
      e.preventDefault();
      if (!dragging || el === dragging) return;
      nav.insertBefore(
        dragging,
        el.compareDocumentPosition(dragging) & 4 ? el : el.nextSibling,
      );
      state.order = [...nav.children].map((b) => b.dataset.act).filter(Boolean);
      renderButtons();
      save();
    };
    el.ondragend = () => (dragging = null);
  });
  function renderButtons(){
    const row=$("#pins"),buttons=[...nav.children].filter(b=>elements.includes(b));
    row.replaceChildren();
    buttons.forEach((b,i)=>{
      const key=b.dataset.act,name=b.getAttribute("aria-label");
      const item=document.createElement("div"),label=document.createElement("label"),check=document.createElement("input");
      check.type="checkbox";
      check.dataset.key=key;
      check.checked=!state.pins.includes(key);
      check.disabled=false;
      check.onchange=()=>{
        state.pins=state.pins.filter(x=>x!==key);
        if(!check.checked)state.pins.push(key);
        applyPrefs();save();updateClip();
      };
      label.append(check,name);
      item.append(label);
      for(const delta of [-1,1]){
        const move=make(item,delta<0?"↑":"↓",()=>{
          const other=buttons[i+delta];
          if(!other)return;
          if(delta<0)other.before(b);else other.after(b);
          state.order=[...nav.children].filter(n=>elements.includes(n)).map(n=>n.dataset.act);
          renderButtons();save();updateClip();
        });
        move.disabled=!buttons[i+delta];
        move.setAttribute("aria-label","Move "+name+(delta<0?" up":" down"));
      }
      row.append(item);
    });
  }
  $("#personalDock").hidden=!window.desktopItems;
  $("#personalDock").onclick=()=>{
    state.pins=elements.map(el=>el.dataset.act);
    state.running=false;applyPrefs();refreshWindows();save();
  };
  $("#resetDock").onclick=()=>{
    state.order=[];state.pins=[];
    nav.prepend(...elements);
    renderButtons();applyPrefs();save();updateClip();
  };
  renderButtons();
  $("#unfold").onclick=()=>foldDock(false);
  nav.oncontextmenu=e=>{
    if(e.target.closest(".dockExtra"))return;
    e.preventDefault();$("dialog").showModal();page(3);
    $("#dockTop").scrollIntoView({block:"start"});
  };
  $("#edge").onpointerenter = () => nav.classList.add("shown");
  nav.onpointerleave = () => nav.classList.remove("shown");
}
function resetFocus() {
  focusEnd = 0;
  remaining = state.minutes * 60;
  $("#begin").textContent = "Start";
  updateTools();
}
function updateTools() {
  const d = new Date();
  $("#digital strong").textContent = d.toTimeString().slice(0, 5);
  $("#digital span").textContent = d.toLocaleDateString();
  if (!$("#world").hidden)
    $("#world div").textContent = ["London", "Tokyo", "New York"]
      .map(
        (n, i) =>
          n +
          "  " +
          d.toLocaleTimeString("en-GB", {
            timeZone: ["Europe/London", "Asia/Tokyo", "America/New_York"][i],
            hour: "2-digit",
            minute: "2-digit",
          }),
      )
      .join("\n");
  if (focusEnd) {
    remaining = Math.max(0, Math.ceil((focusEnd - Date.now()) / 1000));
    if (!remaining) {
      focusEnd = 0;
      $("#begin").textContent = "Restart";
      toast("Focus session complete");
    }
  }
  $("#focus strong").textContent =
    String(Math.floor(remaining / 60)).padStart(2, "0") +
    ":" +
    String(remaining % 60).padStart(2, "0");
  const seconds = Math.max(0, Math.ceil((new Date(state.target) - d) / 1000));
  $("#reminder strong").textContent = !state.target
    ? "Set time"
    : seconds > 86400
      ? Math.floor(seconds / 86400) + " days"
      : seconds > 0
        ? Math.floor(seconds / 3600) +
          "h " +
          (Math.floor(seconds / 60) % 60) +
          "m " +
          (seconds % 60) +
          "s"
        : "Time’s up";
  if (!$("#moon").hidden) {
    const phase =
      ((((Date.now() / 86400000 - 10962.76) / 29.53059) % 1) + 1) % 1;
    const c = $("#moon canvas").getContext("2d");
    disk(c, 48, 48, 46, "#10192f");
    c.fillStyle = "#fff2ce";
    for (let y = -45; y <= 45; y++) {
      const r = Math.sqrt(2025 - y * y),
        lim = r * cos(phase * TAU);
      c.fillRect(48 + (phase < 0.5 ? lim : -r), 48 + y, r - lim, 1);
    }
    $("#moon span").textContent =
      Math.round(50 * (1 - cos(phase * TAU))) + "% illuminated";
  }
  if(!timeline.matches(":active"))timeline.value = seek.value;
  const line=$("#progressLine");
  line.hidden=seek.hidden;
  if(!line.hidden){
    const duration=list.length?audio.duration:meta?.Duration/1000;
    const timeLabel=n=>Number.isFinite(n)?Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0"):"–:––";
    line.firstElementChild.textContent=timeLabel(duration*Number(timeline.value)/1000);
    line.lastElementChild.textContent=timeLabel(duration);
  }
  timeline.hidden = seek.hidden;
  for (const id of ["vinyl", "tape"])
    $("#" + id).classList.toggle(
      "playing",
      !!(!audio.paused || (!list.length && meta?.Playing)),
    );
  $("#tape span").textContent = $("#music .track b").textContent;
  if (
    mode === "editor" &&
    !$("#weather").hidden &&
    state.location &&
    Date.now() > nextWeather
  )
    forecast();

  $("#stats").textContent =
    (blocked ? "Paused for fullscreen" : limit() + " fps limit") +
    " · " +
    W +
    " × " +
    H +
    " · " +
    widgets.filter((x) => !x.hidden).length +
    " visible widgets";
}
function initTools() {
  const memo = $("#memo textarea"),
    target = $("#reminder input");
  memo.value = state.memo || "";
  target.value = state.target || "";
  memo.oninput = () => {state.memo=memo.value;};
  memo.onchange = () => {
    state.memo = memo.value;
    save();
  };
  target.onchange = () => {
    state.target = target.value;
    save();
  };
  $("#begin").onclick = () => {
    if (!remaining) resetFocus();
    focusEnd = focusEnd ? 0 : Date.now() + remaining * 1000;
    $("#begin").textContent = focusEnd ? "Pause" : "Start";
  };
  $("#restart").onclick = resetFocus;
  resetFocus();
  setInterval(updateTools, 1000);
  timeline.oninput = () => {
    seek.value = timeline.value;
    seek.oninput();
  };
  $("#choosePhoto").onclick = () => $("#picture").click();
  $("#picture").onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = URL.createObjectURL(file);
    $("#photo").style.backgroundImage = "url(" + photoURL + ")";
    $("#photo button").textContent = "Change";
  };
  $("#import").onclick = () => $("#mediaFile").click();
  $("#clearMedia").onclick = () => {
    if (backgroundURL) URL.revokeObjectURL(backgroundURL);
    movie.removeAttribute("src");
    movie.load();
    localImage = backgroundURL = null;
    state.effect = 0;
    refresh();
    save();
  };
  $("#mediaFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (backgroundURL) URL.revokeObjectURL(backgroundURL);
    backgroundURL = URL.createObjectURL(file);
    localImage = null;
    if (file.type.startsWith("image/")) {
      localImage = new Image();
      localImage.src = backgroundURL;
      try {
        await localImage.decode();
      } catch {
        localImage = null;
        toast("Unsupported image");
        return;
      }
    } else movie.src = backgroundURL;
    state.effect = -1;
    state.paused=false;
    e.target.value="";
    if(native && !recoverySession) await desktopBackground(true);
    refresh();
    save();
  };
  $("#returnAudio").onclick = () => {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    list = [];
    seek.hidden = true;
    if (url) URL.revokeObjectURL(url);
    updateMedia();
  };
}
function artwork(src) {
  if (src === art) return;
  art = src;
  all(".art").forEach(
    (el) => (el.style.backgroundImage = src ? "url(" + src + ")" : ""),
  );
  document.body.style.setProperty("--album", "none");
  if (src) document.body.style.setProperty("--album", "url(" + src + ")");
}
async function updateMedia() {
  if (!window.mediaInfo || list.length || document.hidden) return;
  meta = await window.mediaInfo();
  if (list.length) return;
  artwork(meta?.Art || "");
  all(".track b").forEach(
    (el) => (el.textContent = meta?.Title || "System audio"),
  );
  all(".track span").forEach(
    (el) => (el.textContent = meta?.Artist || "Windows media"),
  );
  all(".controls [data-act=play]").forEach(
    (b) => (b.innerHTML = icon(meta?.Playing ? "pause" : "play")),
  );
  seek.hidden = !(meta?.Duration > 0);
  if (!seek.hidden) seek.value = (1000 * meta.Position) / meta.Duration;
}
let gaugeTimeout;
function islandMessage(text,amount) {
  if(!state.islandAlerts || mode==="wallpaper" || blocked || resting)return;
  const gauge=$("#islandGauge");
  clearTimeout(gaugeTimeout);
  gauge.classList.toggle("showGauge",Number.isFinite(amount));
  gauge.firstElementChild.style.transform="scaleX("+Math.max(0,Math.min(1,(amount||0)/100))+")";
  gaugeTimeout=setTimeout(()=>gauge.classList.remove("showGauge"),1800);
  const b = $("#pill b");
  b.textContent = text;
  pulseMessage(b);
  b.style.color = state.accent;
  b.dataset.until = Date.now() + 1800;
  setTimeout(() => {
    if (+b.dataset.until <= Date.now()) {
      b.style.color = "";
      clock();
    }
  }, 1850);
}
function syncCapture() {
  if (!window.listenSystem || mode === "island") return;
  const active =
    state.loopback && !resting && !state.paused && !blocked && !document.hidden;
  if (streaming === active) return;
  streaming = active;
  bands = null;
  if (!list.length) $("#source").textContent = "AMBIENT";
  window.listenSystem(active);
}
function initWindows() {
  document.addEventListener("visibilitychange", syncCapture);
  let oldVolume = -1,
    oldPower = null;
  if (window.systemVolume)
    setInterval(async () => {
      if (document.hidden || !state.islandAlerts || resting || blocked) return;
      const v = await window.systemVolume();
      if (v >= 0 && oldVolume >= 0 && v !== oldVolume)
        islandMessage(v ? "Vol " + v + "%" : "Muted",v);
      oldVolume = v;
    }, 1200);

  if (mode !== "wallpaper") {
    updateMedia();
    setInterval(updateMedia, 2100);
  }
  let inFlight = false;
  setInterval(async () => {
    if (!streaming || blocked || document.hidden || inFlight || state.paused)
      return;
    inFlight = true;
    try {
      bands = await window.readBands();
      if (!list.length) $("#source").textContent = bands ? "SYSTEM" : "AMBIENT";
    } finally {
      inFlight = false;
    }
  }, 45);
  async function poll() {
    if (!window.systemStatus) return;
    const s = await window.systemStatus();
    if(Number.isFinite(s.IdleMS)){lastInteraction=Date.now()-s.IdleMS;updateIdle()}
    if (mode === "editor" && !document.hidden && !s.Fullscreen && !resting) refreshWindows();
    if (s.Charge <= 100 && oldPower !== null && oldPower !== s.AC)
      islandMessage(s.AC ? "Charging" : s.Charge + "%",s.Charge);
    oldPower = s.AC;
    eco = state.batterySaver && !s.AC;
    blocked = state.game && s.Fullscreen;
    motionPrefs();
    syncCapture();
    if (!movie.hidden) {
      if (externalDesktop() || resting || blocked || state.paused) movie.pause();
      else if (movie.paused) movie.play().catch(() => {});
    }
    for (const [id, value] of [
      ["system", s.Memory],
      ["cpu", s.CPU],
      ["storage", s.Total ? 100 * (1 - s.Free / s.Total) : 0],
    ]) {
      $("#" + id + " strong").textContent =
        id === "storage"
          ? (s.Free / 1073741824).toFixed(0) + " GB free"
          : value + "%";
      $("#" + id + " progress").value = value;
    }
    $("#battery strong").textContent = s.Charge <= 100 ? s.Charge + "%" : "AC";
    $("#battery span").textContent = s.AC ? "Plugged in" : "Battery";
    if (mode !== "editor") return;
    if (transparent !== s.Overlay) updateOverlay(s.Overlay);
    $("#stream").textContent = !streaming
      ? state.loopback
        ? "Audio analysis suspended"
        : "Audio analysis off"
      : bands
        ? "Listening to Windows output"
        : "Waiting for a compatible playback device";
    const sel = $("#display");
    if (sel.options.length !== s.Monitors) {
      sel.replaceChildren();
      for (let i = 0; i < s.Monitors; i++)
        sel.add(new Option("Display " + (i + 1), i));
      if(state.desktopDisplay>=0 && state.desktopDisplay<s.Monitors)sel.value=String(state.desktopDisplay);
    }
    $("#login").checked = s.Startup;
    const active = await window.layerState();
    for (const [id, key] of [
      ["wallpaper", "wallpaper"],
      ["floating", "island"],
    ]) {
      const b = $("#" + id);
      b.textContent = (active[key] ? "Stop " : "Start ") + key;
      b.classList.toggle("active", !!active[key]);
    }
  }
  poll();
  setInterval(poll, 2600);
  $("#login").onchange = async (e) => {
    if (!(await window.setStartup(e.target.checked)))
      $("#feedback").textContent = "Windows rejected startup change";
    poll();
  };
  for (const [id, key] of [
    ["wallpaper", "wallpaper"],
    ["floating", "island"],
  ]) {
    $("#" + id).onclick = async () => {
      const active = await window.layerState(),
        enable = !active[key];
      const ok = await window.setLayer(
        key,
        Number($("#display").value),
        enable,
      );
      $("#feedback").textContent = ok
        ? enable
          ? "Starting " + key + "…"
          : "Stopped " + key
        : "Could not start layer";
      setTimeout(async () => {
        const actual = await window.layerState();
        $("#feedback").textContent = actual[key]
          ? key + (transparent?" running on desktop.":" running. Press F3 to view.")
          : enable
            ? "Layer unavailable. See the Vesper log."
            : "Layer stopped.";
        poll();
      }, 3000);
    };
  }
  $("#restore").onclick = async () => {
    await applySnapshot(await window.restoreBackup());
  };
  $("#apps").onclick = async () => {
    const row = $("#windows");
    row.replaceChildren();
    for (const item of await window.listApps())
      make(row, item.Title, async () => {
        $("#switcher").close();
        $("dialog").close();
        if (!(await window.focusApp(item.ID))) toast("Window unavailable");
      });
    $("#switcher").showModal();
  };
  $("#dismiss").onclick = () => $("#switcher").close();
}
// At most one outstanding region update. Ignore changes to hidden gallery
// content and avoid starting an animation loop per transitioning dock icon.
let clipPending=false,clipDirty=false,clipUntil=0,clipPump=0;
function updateClip(){
 if(!transparent||clipFrame)return;
 clipFrame=requestAnimationFrame(()=>{clipFrame=0;flushClip()});
}
function flushClip(){
 if(!transparent)return;
 if(clipPending){clipDirty=true;return}
 const modal=all("dialog[open]");
 if(!externalActive){
  const w=Math.ceil(innerWidth*devicePixelRatio),h=Math.ceil(innerHeight*devicePixelRatio);
  if(w>1&&h>1)sendRegion([[0,0,w,h,0]]);
  return;
 }
 const nodes=[...all("#desktopGrid:not([hidden]) > button"),$("#unfold"),...widgets.filter(el=>!el.hidden),$("header"),nav,bar,$("output"),...modal];
 if(state.hideDock)nodes.push($("#edge"));
 if(!nav.hidden)nodes.push(...nav.children);
 const pixels=[];
 for(const el of nodes){
  if(el.hidden)continue;
  const r=el.getBoundingClientRect();
  if(r.width<1||r.height<1||r.bottom<=0||r.top>=innerHeight||r.left>=innerWidth||r.right<=0)continue;
  const css=getComputedStyle(el);
  if(css.visibility==="hidden")continue;
  const corner=css.borderTopLeftRadius, radius=parseFloat(corner)||0;
  const scale=corner.includes("%")?Math.min(r.width,r.height)/100:r.width/(el.offsetWidth||r.width);
  const diameter=Math.min(r.width,r.height,2*radius*scale);
  const pad=el.parentNode===nav?2:0;
  const d=devicePixelRatio;
  pixels.push([Math.floor((r.left-pad)*d),Math.floor((r.top-pad)*d),Math.ceil((r.right+pad)*d),Math.ceil((r.bottom+pad)*d),Math.round(diameter*d)]);
 }
 if(!pixels.length)return;
 sendRegion(pixels);
}
function sendRegion(pixels){
 const key=JSON.stringify(pixels);
 if(key===lastBoxes)return;
 lastBoxes=key;clipPending=true;
 async function recover(){
   if(!transparent||key!==lastBoxes)return;
   if(await window.overlayMode(false,0)){updateOverlay(false);toast("Desktop clipping failed. Returned to editor.")}
 }
 (externalActive||!window.fullDesktop?window.clipWidgets(pixels):window.fullDesktop()).then(ok=>ok===false?recover():null,recover).finally(()=>{
   clipPending=false;
   if(clipDirty){clipDirty=false;updateClip()}
 });
}
function animateClip(){
 if(!externalDesktop())return;
 clipUntil=performance.now()+(quiet()?0:550);
 if(clipPump)return;
 const step=()=>{
   clipPump=0;
   if(!transparent)return;
   flushClip();
   if(performance.now()<clipUntil)clipPump=requestAnimationFrame(step);
 };
 clipPump=requestAnimationFrame(step);
}
let externalActive=false;
function externalDesktop(){return transparent && externalActive}
function updateOverlay(on){
  transparent=!!on;
  externalActive=transparent&&!!state.windowsBackground;
  document.body.classList.toggle("externalDesktop",externalActive);
  if(externalActive)movie.pause();
  $("#overlay").textContent=on?"Open editor":"Show desktop";
  lastBoxes="";
  layout();
  if(on){flushClip();animateClip()}
  paint();
}
async function toggleOverlay(){
 if(!window.overlayMode||recoverySession)return;
 $("dialog").close();
 const display=Number($("#display").value);
 const enter=!transparent;
 if(await window.overlayMode(enter,display)){
   if(enter){state.desktopDisplay=display;save()}
   updateOverlay(enter);
 }else toast("Display unavailable. Choose a display in Workspace.");
}
$("#overlay").onclick=toggleOverlay;
async function desktopBackground(generated){
 if(recoverySession||!window.overlayMode)return;
 const display=Number($("#display").value),info=$("#feedback");
 if(!Number.isInteger(display)||display<0)return toast("Choose a display first");
 try{
   if((await window.layerState()).wallpaper)await window.setLayer("wallpaper",display,false);
   if(!await window.overlayMode(true,display))throw Error("Select an available display.");
   state.desktopDisplay=display;
   state.windowsBackground=!generated;
   state.backgroundChoice=generated?"scene":"windows";
   $("dialog").close();
   updateOverlay(true);
   info.textContent=generated?"Using Vesper desktop.":"Using Windows desktop.";
   await window.writeLayout(JSON.stringify(state));
 }catch(error){info.textContent=error.message;toast(error.message)}
}
$("#ownDesktop").onclick=()=>desktopBackground(true);
$("#engineBackground").onclick=$("#externalDesktop").onclick=()=>desktopBackground(false);
$("#applyScene").onclick=()=>desktopBackground(true);
if(mode==="editor"&&native){
 document.addEventListener("transitionrun",e=>{
  if(e.target.closest("nav,aside,main section") && ["transform","width","height","bottom","scale"].includes(e.propertyName))animateClip();
 });
 window.addEventListener("resize",animateClip);
 const resizeClip=new ResizeObserver(updateClip);
 for(const box of all("dialog,nav,aside,header,output"))resizeClip.observe(box);
 document.addEventListener("animationstart",e=>{if(e.target.matches("dialog,output,section"))animateClip()});
 document.addEventListener("pointerup",animateClip);

 new MutationObserver(changes=>{
  if(!transparent)return;
  if(changes.some(({target})=>target.matches("dialog,nav,header,aside,main section,output,body")||target.matches("nav button")))updateClip();
 }).observe(document.body,{attributes:true,subtree:true,attributeFilter:["hidden","open","class"]});
}
function companion() {
  const c = $("#face").getContext("2d");
  if (state.faceStyle !== "Face") {
    c.clearRect(0, 0, 240, 240);
    if (state.faceStyle === "Clock") {
      c.fillStyle = state.accent;
      c.font = "bold 54px monospace";
      c.textAlign = "center";
      c.fillText(new Date().toTimeString().slice(0, 5), 120, 139);
    } else
      for (let i = 0; i < 20; i++)
        for (let j = 0; j < 20; j++) {
          const active =
            state.faceStyle === "Pulse"
              ? Math.abs(j - 10) < 1 + 9 * (level(i * 4) || energy)
              : (j + Math.floor(t * (4 + (i % 6))) + i * i) % 17 < 5;
          if ((i - 10) ** 2 + (j - 10) ** 2 < 98)
            disk(
              c,
              10 + i * 11,
              10 + j * 11,
              active ? 3.5 : 1.5,
              active ? state.accent : "#ffffff28",
            );
        }
  }
  if (!$("#snow").hidden) {
    const g = $("#snow canvas").getContext("2d");
    g.clearRect(0, 0, 190, 150);
    disk(g, 95, 71, 66, "#ceeaff3b");
    g.save();
    g.clip();
    for (let j = 0; j < 4; j++) {
      g.fillStyle = ["#a6d9fc", "#8baacc", "#446495", "#1f3554"][j];
      g.beginPath();
      g.moveTo(0, 150);
      for (let x = 0; x < 190; x++)
        g.lineTo(x, 76 + j * 13 + sin(0.056 * x + j) * 12);
      g.lineTo(190, 150);
      g.fill();
    }
    for (let i = 0; i < 80; i++)
      disk(
        g,
        95 + 62 * sin(i * 31.7) + 4 * sin(t + i),
        (i * 63.1 + t * 18) % 145,
        1 + (i % 3) * 0.45,
        "white",
      );
    g.restore();
  }
}
function renderScene(target = sky, id = state.effect) {
  const c = target.getContext("2d"), W=target.width,H=target.height,
    R = Math.min(W, H),
    e = energy;
  if (id === -1) {
    if (localImage?.naturalWidth) {
      const k = Math.max(W / localImage.width, H / localImage.height),
        w = localImage.width * k,
        h = localImage.height * k;
      c.drawImage(localImage, (W - w) / 2, (H - h) / 2, w, h);
    }
    return !!backgroundURL;
  }
  c.save();
  const hue = hues[id];
  const color = (x = 0, a = 1, l = 67) =>
    "hsla(" + (hue + x) + ",87%," + l + "%," + a + ")";
  const g = c.createRadialGradient(
    W / 2,
    H * 0.53,
    0,
    W / 2,
    H * 0.5,
    R * 0.84,
  );
  g.addColorStop(0, color(0, 1, 14 + state.bloom * 0.1 + e * 12));
  g.addColorStop(1, "#020410");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.translate(W / 2, H / 2);
  const peak = (i) =>
    audio.paused && !bands
      ? 0.3 + 0.23 * sin(i * 0.34 + t * 2)
      : level(Math.abs(i) % 120);
  const line = (points, fn, stroke, width = 1) => {
    c.beginPath();
    for (let i = 0; i <= points; i++) {
      const [x, y] = fn(i);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  };
  switch (id) {
    case 1:
      for (let j = 0; j < 23; j++) {
        const phi = (j * TAU) / 23;
        for (let i = 0; i < 156; i++) {
          const a = (i / 156) * TAU,
            r =
              R *
              (0.31 +
                0.048 * cos(phi) +
                0.036 * sin(a * 3 + t) +
                peak(i) * 0.055);
          const x = r * cos(a),
            y = r * sin(a) * 0.59 + R * 0.078 * sin(phi + t + a * 2);
          disk(
            c,
            x,
            y,
            R * 0.0028 * (1 + 0.5 * sin(a)),
            j % 7 ? color(5, 0.39 + 0.32 * cos(phi), 85) : color(0, 0.92),
          );
        }
      }
      c.shadowBlur = state.bloom;
      c.shadowColor = color();
      disk(c, 0, 0, R * (0.013 + e * 0.058), color());
      break;
    case 2:
    case 10:
      for (let j = 0; j < 64; j++) {
        line(
          130,
          (i) => {
            const x = i / 130 - 0.5;
            return [
              x * W,
              (sin(x * 7 + t * 0.4 + j * 0.022) * 0.134 +
                cos(x * 12 + j * 0.027 - t * 0.5) * 0.045 +
                (j - 32) * 0.003 +
                e * 0.038 * sin(x * 17)) *
                H,
            ];
          },
          color(j * 1.1, 0.18 + j * 0.005, 64 + (j % 12)),
          id === 2 ? H * 0.012 : 1.25,
        );
      }
      break;
    case 3: {
      c.rotate(-0.27);
      const radius = R * (0.223 + e * 0.056);
      const ring = (from, to) => {
        for (let j = 0; j < 35; j++) {
          c.beginPath();
          c.ellipse(
            0,
            0,
            radius * (1.23 + j * 0.025 + peak(j) * 0.04),
            radius * (0.21 + j * 0.004),
            0,
            from,
            to,
          );
          c.strokeStyle = color(j * 0.3, j % 9 ? 0.55 : 0.04, 62 + (j % 26));
          c.lineWidth = 2;
          c.stroke();
        }
      };
      ring(Math.PI, TAU);
      const sphere = c.createRadialGradient(
        -radius * 0.6,
        -radius * 0.65,
        0,
        0,
        0,
        radius,
      );
      sphere.addColorStop(0, "#fff9ce");
      sphere.addColorStop(0.52, "#ed9551");
      sphere.addColorStop(0.94, "#4b2031");
      sphere.addColorStop(1, "#ffd495");
      disk(c, 0, 0, radius, sphere);
      c.save();
      c.clip();
      for (let j = -16; j <= 16; j++) {
        c.fillStyle = color(j, 0.13 + 0.08 * cos(j * 22 + t), j % 3 ? 34 : 88);
        c.fillRect(-radius, (j * radius) / 16, 2 * radius, radius / 20);
      }
      c.restore();
      ring(0, Math.PI);
      break;
    }
    case 4:
    case 12:
      for (let j = 0; j < 75; j++) {
        line(
          180,
          (i) => {
            const a = (TAU * i) / 180,
              r =
                R *
                (0.16 +
                  0.00186 * j +
                  0.04 * sin(a * 3 + t + j * 0.04) +
                  0.027 * cos(5 * a - t + j * 0.052) +
                  e * 0.054);
            return [r * cos(a) * 1.12, r * sin(a)];
          },
          color(
            id === 4 ? 0 : j * 1.9,
            0.55,
            id === 4 ? 52 + 45 * cos(j * 0.25 + t) : 63,
          ),
          1.6,
        );
      }
      break;
    case 5:
    case 13:
      for (let i = 1; i <= 1800; i++) {
        const d = (i * 17.14571) % 1,
          r = R * (0.045 + d * 0.65);
        const a =
          (TAU * (i % 4)) / 4 +
          d * 6 +
          (t / (d + 1)) * 0.52 +
          sin(i * 51.7) * 0.36;
        disk(
          c,
          r * cos(a),
          r * sin(a) * 0.58 + sin(i * 1.41) * R * 0.054,
          0.4 + (i % 5) * 0.32 + e * 1.4,
          color(d * 75, 0.24 + (0.53 * (i % 8)) / 8, 76),
        );
      }
      if (id === 13) {
        c.shadowBlur = state.bloom;
        c.shadowColor = color();
        disk(c, 0, 0, R * (0.142 + e * 0.066), color(20, 1, 91));
        disk(c, 0, 0, R * (0.135 + e * 0.066), "#010107");
      }
      break;
    case 6:
    case 8:
      for (let i = 0; i < 92; i++) {
        const v = peak(i),
          x = ((i - 46) * W) / 104,
          h = R * (0.025 + v * 0.39);
        c.fillStyle = color(i * 0.56, 0.86);
        c.fillRect(x, id === 6 ? -h / 2 : -h, W / 140, h);
        if (id === 8) {
          c.fillStyle = color(i * 0.56, 0.19);
          c.fillRect(x, 3, W / 140, h * 0.6);
        }
      }
      break;
    case 7:
      {
        const pcm = new Uint8Array(256);
        if (analyser) analyser.getByteTimeDomainData(pcm);
        c.shadowBlur = state.bloom * 0.4;
        c.shadowColor = color();
        line(
          255,
          (i) => [
            (i / 255 - 0.5) * W * 0.84,
            R *
              (!audio.paused
                ? (pcm[i] - 128) / 310
                : sin(i * 0.18 + t * 4) * peak(i >> 2) * 0.34),
          ],
          color(),
          2,
        );
      }
      break;
    case 9:
      for (let j = 0; j < 42; j++)
        line(
          96,
          (i) => [
            (i / 96 - 0.5) * W * (0.55 + j * 0.03),
            H *
              (j * 0.013 -
                0.13 -
                0.13 * sin(i * 0.12 + t + j * 0.12) -
                peak(i) * 0.17),
          ],
          color(j, 0.74),
          1,
        );
      break;
    case 11:
      for (let j = 0; j < 9; j++) {
        const r = R * (0.116 + j * 0.035 + peak(j * 5) * 0.025);
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.49, t * 0.12 + j * 0.28, 0, TAU);
        c.strokeStyle = color(j * 6, 0.44);
        c.stroke();
        const a = t * (0.38 + j * 0.09) + j;
        c.save();
        c.rotate(t * 0.12 + j * 0.28);
        disk(c, r * cos(a), r * 0.49 * sin(a), 3 + peak(j) * 10, color(j * 6));
        c.restore();
      }
      disk(c, 0, 0, R * (0.035 + e * 0.073), "#ffeb9d");
      break;
    case 15:
      for (let j = 0; j < 32; j++) {
        const r = R * (((j + t * 3) % 32) / 32) ** 2;
        c.rotate(0.089 + e * 0.008);
        line(
          6,
          (i) => [r * cos((i * TAU) / 6), r * sin((i * TAU) / 6)],
          color(j * 2, 0.6),
          1 + (r / R) * 2,
        );
      }
      break;
    case 19:
      for (let j = 0; j < 30; j++) {
        const r = R * (((j + t * 3) % 30) / 30);
        c.beginPath();
        c.ellipse(
          (pointer[0] - 0.5) * W,
          (pointer[1] - 0.5) * H,
          r,
          r * 0.62,
          0,
          0,
          TAU,
        );
        c.strokeStyle = color(j * 2, 0.6 * (1 - r / R));
        c.lineWidth = 1 + 3 * peak(j);
        c.stroke();
      }
      break;
    default:
      if (id === 16 || id === 18) {
        if(target===sky && base.width){
          c.drawImage(base, -W / 2, -H / 2);
          c.drawImage(ridge, -W / 2, -H / 2);
        }else c.drawImage(previewLandscape,-W/2,-H/2,W,H);
      }
      for (let i = 0; i < 540; i++) {
        const x = (((i * 7.281651) % 1) - 0.5) * W + sin(i + t * 0.56) * 18;
        const y =
          (((i * 3.1531 +
            t *
              (id === 17 ? 0.6 : id === 18 ? 0.002 : 0.047) *
              (1 + (i % 4) * 0.3)) %
            1) -
            0.5) *
          H;
        if (id === 17) {
          c.fillStyle = "#a5ceff66";
          c.fillRect(x, y, 1, 9 + (i % 22));
        } else
          disk(
            c,
            x,
            id === 14 ? -y : y,
            0.5 + (i % 4) * 0.55,
            color(i % 20, 0.45 + 0.37 * sin(t + i), id === 14 ? 60 : 92),
          );
      }
  }
  c.restore();
  return true;
}

let nextWeather = 0,
  appKey = "";
function stackMenu(el) {
  const row = $("#editTools");
  row.replaceChildren();
  widgets.forEach((other, i) => {
    if (other.hidden || el === other) return;
    make(row, labels[i], () => {
      remember();
      const main = $("main").getBoundingClientRect(),
        b = other.getBoundingClientRect(),
        r = el.getBoundingClientRect();
      state.positions[el.id] = [
        (b.x - main.x) / Math.max(1, main.width - r.width),
        (b.y - main.y) / Math.max(1, main.height - r.height),
      ];
      state.layerOrder[el.id] = ++z;
      $("#edit").close();
      layout();
      save();
    });
  });
  if (!row.children.length)
    make(row, "No other visible widgets", () => $("#edit").close());
  $("#edit").showModal();
}
function cycle(el) {
  const a = el.getBoundingClientRect();
  const others = widgets.filter((x) => {
    const b = x.getBoundingClientRect();
    return (
      x !== el &&
      !x.hidden &&
      Math.abs(a.left - b.left) < 10 &&
      Math.abs(a.top - b.top) < 10
    );
  });
  if (!others.length) return toast("No widget underneath");
  remember();
  const next = others.sort(
    (x, y) => Number(x.style.zIndex) - Number(y.style.zIndex),
  )[0];
  state.layerOrder[next.id] = ++z;
  layout();
  revealCard(next);
  save();
}
function renderTasks() {
  const row = $("#tasks div");
  row.replaceChildren();
  state.todos.forEach((s, i) => {
    const b = make(row, "○  " + s, () => {
      state.todos.splice(i, 1);
      save();
      renderTasks();
    });
    b.title = "Complete reminder";
  });
}
async function requestJSON(url) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(9000),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw Error("Unavailable");
  return r.json();
}
async function forecast() {
  const loc = state.location;
  if (!loc) return;
  nextWeather = Date.now() + 1800000;
  $("#weather strong").textContent = "…";
  try {
    const d = await requestJSON(
      "https://api.open-meteo.com/v1/forecast?" +
        new URLSearchParams({
          latitude: loc.lat,
          longitude: loc.lon,
          current: "temperature_2m",
          daily: "temperature_2m_max,temperature_2m_min,sunrise,sunset",
          timezone: "auto",
          forecast_days: 2,
        }),
    );
    if (loc !== state.location) return;
    const daily = d.daily;
    $("#weather strong").textContent =
      Math.round(d.current.temperature_2m) + "°C";
    $("#weather span").textContent =
      loc.name +
      " · Tomorrow " +
      Math.round(daily.temperature_2m_min[1]) +
      "° / " +
      Math.round(daily.temperature_2m_max[1]) +
      "°\n↑ " +
      daily.sunrise[0].slice(-5) +
      "   ↓ " +
      daily.sunset[0].slice(-5) +
      " · Open-Meteo";
  } catch {
    if (loc === state.location) {
      $("#weather strong").textContent = "Offline";
      $("#weather span").textContent = "Open-Meteo unavailable";
    }
  }
}
function initExtras() {
  renderTasks();
  $("#tasks form").onsubmit = (e) => {
    e.preventDefault();
    const input = $("#tasks input");
    if (input.value.trim() && state.todos.length < 60) {
      state.todos.push(input.value.trim());
      input.value = "";
      renderTasks();
      save();
    }
  };
  $("#weatherCity").onclick = () => {
    $("dialog").showModal();
    page(2);
    $("details").open = true;
    $("#cities input").focus();
  };
  $("#cities").onsubmit = async (e) => {
    e.preventDefault();
    const row = $("#results");
    row.textContent = "Searching…";
    try {
      const r = await requestJSON(
        "https://geocoding-api.open-meteo.com/v1/search?count=4&name=" +
          encodeURIComponent($("#cities input").value.trim()),
      );
      row.textContent = r.results?.length ? "" : "No matching cities";
      for (const city of r.results || [])
        make(
          row,
          [city.name, city.admin1, city.country].filter(Boolean).join(", "),
          () => {
            state.location = {
              name: city.name,
              lat: city.latitude,
              lon: city.longitude,
            };
            state.hidden = state.hidden.filter((x) => x !== "weather");
            nextWeather = 0;
            refresh();
            save();
            $("dialog").close();
          },
        );
    } catch {
      row.textContent = "Search unavailable";
    }
  };
  $("#forget").onclick = () => {
    delete state.location;
    $("#weather strong").textContent = "Set city";
    $("#weather span").textContent = "Open-Meteo";
    $("#results").replaceChildren();
    $("#cities").reset();
    save();
  };
  widgets.forEach((el) =>
    el.addEventListener("dblclick", (e) => {
      if (!e.target.closest("button,input,textarea")) cycle(el);
    }),
  );
}
async function refreshWindows() {
  if (!window.listApps) return;
  const items = state.running
    ? (await window.listApps()).slice(
        0,
        Math.max(1, Math.min(6, Math.floor(innerWidth / 60) - 9)),
      )
    : [];
  const key = JSON.stringify(items);
  if (key === appKey) return;
  appKey = key;
  all("nav .running").forEach((el) => el.remove());
  for (const item of items) {
    const b = make(
      nav,
      item.Title.trim().slice(0, 1).toUpperCase(),
      async () => {
        if (!(await window.focusApp(item.ID))) toast("Window unavailable");
      },
    );
    b.className = "running";
    b.title = item.Title;
    b.setAttribute("aria-label", item.Title.slice(0, 30));
  }
  animateClip();
}
