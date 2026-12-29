"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const native = typeof window.desktopAction === "function";
const names = ["Borealis", "Afterglow", "Glacier"];
const state = {
  editorFirst:false, desktopDisplay:-1, iconSpace:true,
  islandAlerts:true,restAfter:0,schedule:false,
  tempo:"Balanced", fadeScenes:true, clock12:false,
  atmosphere: "Off",
  density: 48,
  wind: 14,
  dockFinish: "Glass", dockTint:"#748cb4", iconFinish:"Glass",iconTint:"#85a2c6",
  iconSize:44,showIcons:true,deskPositions:{},deskPins:[],pinOrder:[],
  todos: [],
  running: false,
  sizes: {},
  opacity: {},
  layerOrder: {},
  pins: [],
  order: [],
  effect: 0,
  glass: 26,
  blur: 22,
  accent: "#9df5dc",
  bar: "Classic",
  faceStyle: "Face",
  finish: "Obsidian",
  snap: false,
  locked: false,
  minutes: 25,
  hideDock: false,
  dots: false,
  magnify: 28,
  fps: 30,
  resolution: 1280,
  game: true,
  batterySaver: true,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  loopback: false,
  gain: 100,
  speed: 100,
  bloom: 55,

  night: false,
  profiles: {},
  zoom: 1,
  anchor: 0.5,
  wall: 0,
  paused: matchMedia("(prefers-reduced-motion: reduce)").matches,
  positions: {},
  hidden: all("section")
    .slice(5)
    .map((el) => el.id),
  mood: 0,
};
const paths = {
  allApps: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  settings: "M3 7H7M11 7H21M3 17H13M17 17H21M7 4V10H11V4ZM13 14V20H17V14Z",
  down: "M5 9L12 16L19 9",
  close: "M5 5L19 19M19 5L5 19",
  files: "M2 5Q2 4 4 4H9L12 7H22V19H2ZM2 10H22",
  notes: "M4 3H20V21H4ZM8 8H16M8 12H16M8 16H13",
  calc: "M5 2H19V22H5ZM9 7H15M9 12H10M14 12H15M9 17H10M14 17H15",
  wall: "M2 19L10 6L15 14L18 10L23 19ZM18 4a1 1 0 1 1 0 .1",
  pick: "M9 17V5L21 3V15M9 17a3.5 3 0 1 1-7 0a3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0a3.5 3 0 1 1 7 0",
  island: "M3 10V14M7 6V18M12 2V22M17 7V17M21 10V14",
  prev: "M5 5V19M19 5L8 12L19 19Z",
  next: "M19 5V19M5 5L16 12L5 19Z",
  play: "M6 4V20L20 12Z",
  pause: "M8 5V19M16 5V19",
  reset: "M4 4V10H10M4 10A8.5 8.5 0 1 1 5 17",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
all("[data-icon]").forEach((b) => (b.innerHTML = icon(b.dataset.icon)));
function button(container, key, label, color) {
  const b = document.createElement("button");
  b.dataset.act = key;
  b.setAttribute("aria-label", label);
  b.innerHTML = icon(key === "minimize" ? "down" : key);
  if (color) b.style.background = "linear-gradient(155deg," + color + ")";
  container.append(b);
}
const apps = [
  ["allApps", "All Windows apps", "#78bfff,#4058d8"],
  ["files", "File Explorer", "#60dbff,#2664ef"],
  ["notes", "Notepad", "#ffdf75,#ed932a"],
  ["calc", "Calculator", "#aaaec4,#393e58"],
  ["pick", "Open audio", "#ff839c,#e51e52"],
  ["island", "Media", "#464256,#060815"],
  ["wall", "Wallpaper", "#62e9ce,#177d87"],
  ["settings", "Customize", "#ada7ff,#6451d8"],
  ["minimize", native ? "Collapse dock" : "Full screen", "#607188,#202338"],
];
apps.forEach((a) => {
  if (native || !["allApps", "files", "notes", "calc"].includes(a[0]))
    button($("nav"), ...a);
});
all(".controls").forEach((el) =>
  ["prev", "play", "next", "pick"].forEach((k) =>
    button(
      el,
      k,
      {
        prev: "Previous",
        play: "Play or pause",
        next: "Next",
        pick: "Open local audio",
      }[k],
    ),
  ),
);
let timer;
function toast(s) {
  const el = $("output");
  el.textContent = s;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), 2600);
}
function save() {
  if (mode !== "editor") return;
  const json = JSON.stringify(state);
  if (native) window.writeLayout(json).catch(() => toast("Layout save failed"));
  else
    try {
      localStorage.vesper = json;
    } catch {}
}
const widgets = all("section");
const extras = widgets.slice(5).map((el) => el.id);
const labels = [
  "Calendar",
  "Landscape",
  "Music",
  "Clock",
  "Signal",
  "Digital",
  "World clock",
  "Focus",
  "Notes",
  "Countdown",
  "Memory",
  "Storage",
  "Battery",
  "CPU",
  "Moon",
  "Photo",
  "Vinyl",
  "Snow globe",
  "Weather",
  "Reminders",
  "Cassette",
];

function move(el, x, y) {
  const parent = el.parentElement;
  el.style.left =
    Math.max(
      0,
      Math.min(
        x,
        parent.clientWidth / Number(el.style.zoom || 1) - el.offsetWidth,
      ),
    ) + "px";
  el.style.top =
    Math.max(
      0,
      Math.min(
        y,
        parent.clientHeight / Number(el.style.zoom || 1) - el.offsetHeight,
      ),
    ) + "px";
}
let islandGeometry = "";
function placeIsland() {
  if (mode === "island") {
    $("aside").style.setProperty("--islandScale",state.zoom);
    const open = $("aside").classList.contains("open"),
      key = [open, state.zoom, state.anchor].join();
    if (key !== islandGeometry) {
      islandGeometry = key;
      window.sizeIsland(open, state.zoom, state.anchor);
    }
    return;
  }
  const el = $("aside");
  el.style.setProperty("--zoom", Math.min(state.zoom,innerWidth/(el.classList.contains("open")?Math.min(340,innerWidth*.95):186)));
  const edge = Math.min(
    innerWidth / 2,
    ((el.classList.contains("open") ? 340 : 186) * state.zoom) / 2,
  );
  el.style.left =
    Math.max(edge, Math.min(innerWidth - edge, innerWidth * state.anchor)) +
    "px";
}
const bar = $("aside");
bar.onpointermove = (e) => {
  const rect = bar.getBoundingClientRect();
  bar.style.setProperty("--light", e.clientX - rect.left + "px");
  if (bar.hasPointerCapture(e.pointerId)) {
    state.anchor = Math.max(0, Math.min(1, e.clientX / innerWidth));
    placeIsland();
  }
};
bar.onpointerdown = (e) => {
  if (e.shiftKey) {
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
  }
};
bar.onlostpointercapture = save;
bar.onwheel = (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  state.zoom = Math.min(
    1.45,
    Math.max(0.75, state.zoom - Math.sign(e.deltaY) * 0.05),
  );
  placeIsland();
  save();
};
function switchProfile(night) {
  if (state.night === night) return;
  back.length = forward.length = 0;
  const {
    positions,
    hidden,
    wall,
    zoom,
    anchor,
    sizes,
    opacity,
    layerOrder,
    effect,
    glass,
    blur,
    accent,
    finish,
  } = state;
  state.profiles[state.night] = {
    positions,
    hidden,
    wall,
    zoom,
    anchor,
    sizes,
    opacity,
    layerOrder,
    effect,
    glass,
    blur,
    accent,
    finish,
  };
  state.night = night;
  Object.assign(
    state,
    state.profiles[night] || {
      positions: {},
      hidden: night ? ["land", "signal", ...extras] : [...extras],
      sizes: {},
      opacity: {},
      layerOrder: {},
      effect: 0,
      wall: 0,
      zoom: 1,
      anchor: 0.5,
    },
  );
}
function migrate(saved) {
  if (
    !saved ||
    !Array.isArray(saved.hidden) ||
    !saved.positions ||
    !names[saved.wall]
  )
    return;
  for (const x of [saved, ...Object.values(saved.profiles || {})]) {
    if (!x.sizes) {
      x.hidden = [...new Set([...(x.hidden || []), ...extras])];
      x.sizes = {};
      x.effect = 0;
    }
    x.opacity ??= {};
    x.layerOrder ??= {};
  }
  if (!Array.isArray(saved.todos)) saved.todos = [];
  if (!saved.profiles) saved.profiles = {};
  for(const k of ["order","pins","widgetCopies","playlist"])if(k in saved&&!Array.isArray(saved[k]))delete saved[k];
  for(const k of ["opacity","sizes","layerOrder","cardData","displays"])if(k in saved&&(!saved[k]||typeof saved[k]!=="object"||Array.isArray(saved[k])))delete saved[k];
  delete saved.__proto__;
  Object.assign(state, saved);
}
function layout() {
  applyPrefs();
  placeIsland();
  document.body.classList.toggle("night", state.night);
  $("#palette").hidden = $("#walls").hidden = state.night;
  $("#walls").style.display = state.night ? "none" : "flex";
  $("[data-act=night]").classList.toggle("active", state.night);
  $("[data-act=standard]").classList.toggle("active", !state.night);
  clock();

  const main = $("main"),
    margin = Math.min(42, innerWidth * 0.03);
  main.style.insetInline = margin + "px";
  if((externalDesktop() || (window.desktopItems && state.showIcons)) && state.iconSpace && innerWidth>=940)main.style.left=(margin+90)+"px";
  main.style.width = "auto";
  for (const el of widgets) {
    el.hidden =
      state.hidden.includes(el.id) ||
      (!native && ["cpu", "system", "storage", "battery"].includes(el.id));
    el.style.zoom = state.sizes[el.id] || 1;
    el.style.setProperty(
      "--alpha",
      (state.opacity[el.id] ?? state.glass) / 100,
    );
    el.style.zIndex = state.layerOrder[el.id] || 1;
    if (el.hidden) continue;
    el.style.left = el.style.top = "";
    const pos = state.positions[el.id];
    if (pos)
      move(
        el,
        pos[0] *
          (main.clientWidth / Number(el.style.zoom || 1) - el.offsetWidth),
        pos[1] *
          (main.clientHeight / Number(el.style.zoom || 1) - el.offsetHeight),
      );
    else move(el, el.offsetLeft, el.offsetTop);
  }
}
let z = 1;
function bindWidgetDrag(el) {
  el.onpointerdown = (e) => {
    if (
      state.locked ||
      e.target.closest("button,input,textarea,form,#tasks div,select,[contenteditable],[data-nodrag]") ||
      e.button !== 0
    )
      return;
    remember();
    const scale = Number(el.style.zoom) || 1;
    const x = e.clientX / scale - el.offsetLeft,
      y = e.clientY / scale - el.offsetTop;
    el.setPointerCapture(e.pointerId);
    el.classList.add("held");
    el.style.zIndex = state.layerOrder[el.id] = ++z;
    el.onpointermove = (p) =>
      move(el, snap(p.clientX / scale - x), snap(p.clientY / scale - y));
    el.onlostpointercapture = () => {
      el.classList.remove("held");
      el.onpointermove = null;
      state.positions[el.id] = [
        el.offsetLeft /
          Math.max(
            1,
            $("main").clientWidth / Number(el.style.zoom || 1) - el.offsetWidth,
          ),
        el.offsetTop /
          Math.max(
            1,
            $("main").clientHeight / Number(el.style.zoom || 1) -
              el.offsetHeight,
          ),
      ];
      save();
    };
  };
}
widgets.forEach(bindWidgetDrag);
function refresh() {
  layout();
  $("#land small").textContent = names[state.wall].toUpperCase();
  for (const [id, items] of [
    ["walls", names],
    ["toggles", widgets.map((el) => el.id)],
  ]) {
    const row = $("#" + id);
    row.replaceChildren();
    items.forEach((s, i) => {
      if (!native && ["cpu", "system", "battery", "storage"].includes(s))
        return;
      const b = document.createElement("button");
      b.textContent = id === "walls" ? s : labels[i];
      b.classList.toggle(
        "active",
        id === "walls" ? i === state.wall : !state.hidden.includes(s),
      );
      b.onclick = () => {
        remember();
        if (id === "walls") {
          state.wall = i;
          state.effect = 0;
          if(externalDesktop()) desktopBackground(true);
        } else
          state.hidden = state.hidden.includes(s)
            ? state.hidden.filter((x) => x !== s)
            : state.hidden.concat(s);
        refresh();
        save();
      };
      row.append(b);
    });
  }
  $("[data-act=motion]").textContent = state.paused
    ? "Resume wallpaper"
    : "Pause wallpaper";
  if (mode !== "island") {
    paint();
    companion();
    updateTools();
  }
}
const audio = $("audio"),
  seek = $("#music input");
let list = [],
  index = 0,
  ctx,
  analyser,
  data,
  url;
async function start(i) {
  if (!ctx) {
    ctx = new AudioContext();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    data = new Uint8Array(analyser.frequencyBinCount);
    ctx
      .createMediaElementSource(audio)
      .connect(analyser)
      .connect(ctx.destination);
  }
  await ctx.resume();
  index = (i + list.length) % list.length;
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(list[index]);
  artwork("");
  audio.src = url;
  all(".track b").forEach(
    (e) => (e.textContent = list[index].name.replace(/\.[^.]+$/, "")),
  );
  all(".track span").forEach(
    (e) =>
      (e.textContent = "Local audio  ·  " + (index + 1) + " / " + list.length),
  );
  seek.hidden = false;
  try {
    await audio.play();
  } catch {
    toast("Unable to play this file");
  }
}
$("#picker").onchange = (e) => {
  if (e.target.files.length) {
    list = Array.from(e.target.files);
    start(0);
    e.target.value = "";
  }
};
audio.ontimeupdate = () =>
  (seek.value = (1000 * audio.currentTime) / audio.duration || 0);
seek.oninput = () => {
  if (!list.length && window.seekSession)
    return window.seekSession(+seek.value / 1000);
  if (isFinite(audio.duration))
    audio.currentTime = (audio.duration * seek.value) / 1000;
};
audio.onended = () => {
  if (list.length > 1) start(index + 1);
};
audio.onplay = audio.onpause = () => {
  all("[data-act=play]").forEach(
    (b) => (b.innerHTML = icon(audio.paused ? "play" : "pause")),
  );
  $("#source").textContent = audio.paused ? "AMBIENT" : "LOCAL AUDIO";
};
function island(open) {
  $("aside").classList.toggle("open", open);
  $("#pill").setAttribute("aria-expanded", open);
  $("#player").inert = !open;
  placeIsland();
}
island(false);
document.onkeydown = (e) => {
  if (e.key === "Escape") island(false);
};
document.onclick = async (e) => {
  const k = e.target.closest("[data-act]")?.dataset.act;
  if (!e.target.closest("aside") && k !== "island") island(false);
  if (!k) return;
  switch (k) {
    case "settings":
      if (mode !== "editor") return;
      $("dialog").showModal();
      break;
    case "close":
      $("dialog").close();
      break;
    case "motion":
      state.paused = !state.paused;
      break;
    case "night":
    case "standard":
      switchProfile(k === "night");
      break;
    case "reset":
      remember();
      state.zoom = 1;
      state.anchor = 0.5;
      state.positions = {};
      state.sizes = {};
      state.opacity = {};
      state.layerOrder = {};
      state.hidden = state.night ? ["land", "signal", ...extras] : [...extras];
      break;
    case "wall":
      if(transparent){$("dialog").showModal();page(1);return}
      state.effect = 0;
      if (state.night) {
        switchProfile(false);
        break;
      }
      state.wall = (state.wall + 1) % names.length;
      break;
    case "mood":
      state.mood = (state.mood + 1) % 3;
      break;
    case "island":
      return island(!$("aside").classList.contains("open"));
    case "pick":
      if (mode !== "editor") return;
      return $("#picker").click();
    case "play":
    case "prev":
    case "next":
      if (list.length) {
        if (k === "play")
          return audio.paused
            ? audio.play().catch(() => toast("Playback failed"))
            : audio.pause();
        return start(index + (k === "prev" ? -1 : 1));
      }
      if (!native) return $("#picker").click();
      return window.desktopAction(k);
    case "allApps":
      if(window.shortcutMenu)return openLauncher();
      return window.desktopAction(k);
    case "minimize":
      if(native) return foldDock(!nav.hidden);
      if (!native)
        return document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
    default:
      if (native && !(await window.desktopAction(k)))
        toast("Unable to open app");
      return;
  }
  refresh();
  save();
};
const TAU = Math.PI * 2,
  { sin, cos } = Math;
function disk(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function clock() {
  tickAmbient();
  const d = new Date(),
    date = (opts) => d.toLocaleDateString("en-US", opts);
  $("#date").textContent = date({
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  $("#month").textContent = date({ month: "long" }).toUpperCase();
  $("#week").textContent = date({ weekday: "long" });
  $("#day").textContent = d.getDate();
  if (!(+$("#pill b").dataset.until > Date.now()))
    $("#pill b").textContent = d.toTimeString().slice(0, 5);
  const c = $("#clock canvas").getContext("2d");
  c.clearRect(0, 0, 360, 360);
  c.save();
  c.translate(180, 180);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = state.night ? "bold 31px Georgia" : "500 33px Arial";
  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60;
    disk(
      c,
      sin(a) * 166,
      -cos(a) * 166,
      i % 5 ? 1.5 : 3,
      state.night ? "#13142099" : "#ffffffaa",
    );
    if (i % 5 === 0) {
      c.fillStyle = state.night ? "#191829" : "white";
      c.fillText(
        state.night
          ? "XII I II III IV V VI VII VIII IX X XI".split(" ")[i / 5]
          : i / 5 || 12,
        sin(a) * 135,
        -cos(a) * 135,
      );
    }
  }
  function hand(a, len, width, color) {
    c.save();
    c.rotate(a);
    c.lineCap = "round";
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(0, -len);
    c.stroke();
    c.restore();
  }
  hand(
    ((d.getHours() + d.getMinutes() / 60) * TAU) / 12,
    78,
    10,
    state.night ? "#173895" : "white",
  );
  hand((d.getMinutes() * TAU) / 60, 111, 7, state.night ? "#173895" : "white");
  hand((d.getSeconds() * TAU) / 60, 145, 3, "#ff8b76");
  disk(c, 0, 0, 6, "#ff8b76");
  c.restore();
}
let t = 0,
  energy = 0;
function signal() {
  const c = $("#face").getContext("2d"),
    m = $(".meter canvas").getContext("2d");
  c.clearRect(0, 0, 240, 240);
  m.clearRect(0, 0, 300, 108);
  const blink =
    Date.now() - lastPointer > 45000 || (!state.paused && t % 4 < 0.13);
  if(!$("#signal").hidden && state.faceStyle==="Face") for (let y = -10; y <= 10; y++)
    for (let x = -10; x <= 10; x++) {
      if (x * x + y * y > 112) continue;
      const dx = Math.abs(x - gaze) - 4;
      const eye = blink
        ? y === -2 && Math.abs(dx) < 3
        : state.mood === 1
          ? Math.abs(dx) < 2 && y >= -4 && y <= 0
          : state.mood === 2
            ? y === -2 && Math.abs(dx) < 3
            : Math.abs(dx) <= 2 &&
              y >= -5 + Math.floor(dx * dx * 0.55) &&
              y <= -3 + Math.floor(dx * dx * 0.55);
      const mouth = Math.abs(x) <= 2 && y === Math.round(4 - x * x * 0.3);
      const blush = y === 2 && [6, 7].includes(Math.abs(x));
      disk(
        c,
        120 + x * 10,
        120 + y * 10,
        eye || mouth || blush ? 4 : 1.55,
        blush ? "#ff5368" : eye || mouth ? "#fff" : "#ffffff21",
      );
    }
  if (analyser && !audio.paused) analyser.getByteFrequencyData(data);
  energy = 0;
  const wave = $("#wave").getContext("2d");
  wave.clearRect(0, 0, 600, 180);
  if (state.night && !$("#music").hidden) {
    const grad = wave.createLinearGradient(0, 0, 0, 180);
    grad.addColorStop(0, "white");
    grad.addColorStop(0.72, "#b9c9ff");
    grad.addColorStop(0.73, "#93aaff76");
    grad.addColorStop(1, "#93aaff00");
    wave.fillStyle = grad;
    for (let k = 0; k < 52; k++) {
      const amp =
        audio.paused && !bands
          ? 0.1 +
            0.72 *
              sin(k * 0.06) ** 2 *
              (0.68 + 0.21 * cos(t + k * 0.35) + 0.1 * sin(k * 13 + t))
          : level(k);
      wave.beginPath();
      wave.roundRect(2 + k * 11.5, 124 - amp * 120, 7, 10 + amp * 167, 4);
      wave.fill();
    }
  }
  for (let i = 0; i < 37; i++) {
    const v =
      audio.paused && !bands
        ? 0.08 + 0.53 * Math.pow(sin(i * 0.26 + t) * cos(i * 0.1 - t * 0.7), 2)
        : level(i * 2);
    energy += v / 37;
    const h = 4 + 90 * v;
    m.fillStyle = i < 22 ? "#aaffef" : "#ddd8ff";
    m.fillRect(i * 8 + 3, 54 - h / 2, 4, h);
  }
}
const sky = $("#sky"),
  scene = $("#scene"),
  base = document.createElement("canvas"),
  ridge = document.createElement("canvas");
const previewLandscape=document.createElement("canvas");
const reflection = document.createElement("canvas");
const curtains = [document.createElement("canvas"),document.createElement("canvas")];
let W, H, landscapeKey="",previewKey="",curtainKey="";
function paint() {
  sceneTransition();
  W = Math.max(1,Math.min(state.resolution,innerWidth));
  H = Math.max(1,Math.round((innerHeight * W) / Math.max(1,innerWidth)));
  if(sky.width!==W||sky.height!==H){sky.width=W;sky.height=H}
  const key=[W,H,state.wall].join("/");
  const aurora=!externalDesktop()&&!state.night&&!state.effect;
  const needsLandscape=aurora||(!externalDesktop()&&[16,18].includes(state.effect));
  if(key!==previewKey||(needsLandscape&&key!==landscapeKey)){
    landscapeKey=key;
    buildLandscape();
  }
  if(!aurora){
    for(const canvas of [reflection,...curtains])if(canvas.width)canvas.width=0;
    curtainKey="";
  }
  if(!needsLandscape){
    for(const canvas of [base,ridge])if(canvas.width)canvas.width=0;
    landscapeKey="";
  }
  signal();
  if(!externalDesktop())draw();
}
function buildLandscape(){
  previewKey=landscapeKey;
  for (const el of [base,ridge]) {el.width=W;el.height=H}
  reflection.width=W;reflection.height=Math.ceil(H*.48);
  const c=base.getContext("2d"),r=ridge.getContext("2d");
  let seed = 501;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bg = c.createLinearGradient(0, 0, 0, H * 0.76);
  bg.addColorStop(0, "#03091e");
  bg.addColorStop(0.55, ["#192858", "#361c50", "#102c4a"][state.wall]);
  bg.addColorStop(1, ["#7965aa", "#e47c79", "#478fac"][state.wall]);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < W * 1.6; i++)
    disk(
      c,
      rand() * W,
      rand() * H * 0.74,
      rand() ** 4 * 1.25 + 0.22,
      "rgba(255,255,255," + rand() * 0.78 + ")",
    );
  for (let j = 0; j < 4; j++) {
    r.fillStyle = ["#26264b99", "#151936cc", "#0c1128", "#060918"][j];
    r.beginPath();
    r.moveTo(0, H);
    let n = 0;
    for (let x = 0; x <= W; x++) {
      const f = x / W;
      n = n * 0.94 + rand() * 2.2 - 1.1;
      const mountain =
        0.036 * sin(12 * f + j) +
        0.024 * sin(25 * f + j * 4) +
        0.007 * sin(97 * f + j) +
        0.004 * sin(218 * f) +
        0.004 * sin(57 * f);
      r.lineTo(
        x,
        H *
          (0.65 +
            0.027 * j +
            mountain * (1 - j * 0.16) -
            0.15 * Math.pow(2 * f - 1, 4)) +
          n -
          (j === 3 ? rand() * 7 : 0),
      );
    }
    r.lineTo(W, H);
    r.fill();
  }
  previewLandscape.width=240;
  previewLandscape.height=136;
  const preview=previewLandscape.getContext("2d");
  preview.drawImage(base,0,0,240,136);
  preview.drawImage(ridge,0,0,240,136);
  scene.width = 320;
  scene.height = 320;
  const s = scene.getContext("2d");
  s.drawImage(base, W * 0.31, 0, W * 0.38, H * 0.73, 0, 0, 320, 320);
  disk(s, 203, 127, 45, "#ffefe3");
  s.drawImage(ridge, 0, H * 0.31, W, H * 0.52, 0, 0, 320, 320);
}
function drawBackground() {
  if (state.effect && renderScene()) return;
  if (state.night) {
    const c = sky.getContext("2d");
    c.save();
    c.fillStyle = "#02030a";
    c.fillRect(0, 0, W, H);
    c.translate(W * (0.05 + 0.05 * sin(t * 0.4)), H * (0.4 + energy * 0.12));
    c.rotate(-0.43);
    c.scale(1, 0.51);
    const radius = W * 0.68;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    for (const [a, b] of [
      [0, "#283f9e"],
      [0.35, "#567aff"],
      [0.54, "#b0b0ff"],
      [0.62, "#4855e8"],
      [0.75, "#161c5a"],
      [1, "#02030a"],
    ])
      g.addColorStop(a, b);
    c.fillStyle = g;
    c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    c.restore();
    const shade = c.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "#01040dfc");
    shade.addColorStop(0.78, "#01040d00");
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);
    return;
  }

  if(!landscapeKey){landscapeKey=[W,H,state.wall].join("/");buildLandscape()}
  const c=sky.getContext("2d"),water=Math.max(1,Math.floor(H*.775));
  const pad=Math.ceil(W*.125);
  if(!reflection.width){reflection.width=W;reflection.height=Math.ceil(H*.48)}
  if(curtainKey!==landscapeKey){
    curtainKey=landscapeKey;
    bakeCurtains(pad,water);
  }
  c.drawImage(base,0,0);
  c.globalCompositeOperation="lighter";
  for(let j=0;j<2;j++){
    const dx=pad*(1+.87*sin(.22*t+j*3));
    const dy=H*(.024*sin(.55*t+2*j)+.045*(energy-.2));
    c.globalAlpha=.89+.11*cos(.6*t+2*j);
    c.drawImage(curtains[j],dx,0,W,water,0,dy,W,water);
  }
  c.globalAlpha=1;
  c.globalCompositeOperation="source-over";
  c.drawImage(ridge,0,0);
  // Only copy the part of the landscape reflected in the water.
  const top=Math.max(0,water-reflection.height);
  reflection.getContext("2d").drawImage(sky,0,-top);
  const strip=Math.max(2,Math.round(H/190));
  for(let y=water;y<H;y+=strip){
    const p=(y-water)/(H-water),dx=sin(y*576.3+t*1.2)*(2+22*p);
    c.drawImage(reflection,0,Math.max(0,water-top-strip-5-(y-water)*1.95),W,strip,dx-26,y,W+52,strip);
  }
  const shade = c.createLinearGradient(0, water, 0, H);
  shade.addColorStop(0, "#06091942");
  shade.addColorStop(1, "#020617da");
  c.fillStyle = shade;
  c.fillRect(0, water, W, H - water);
}
// Pre-render the light curtains once per size and palette.
function bakeCurtains(pad,water){
  for (let j = 0; j < 2; j++) {
    const sheet=curtains[j];
    sheet.width=W+2*pad;
    sheet.height=water;
    const c=sheet.getContext("2d");
    const g = c.createLinearGradient(0, -H * 0.48, 0, H * 0.045);
    const rgb = [
      ["54,255,183", "122,86,255"],
      ["255,81,104", "245,149,62"],
      ["66,221,255", "56,107,255"],
    ][state.wall][j];
    for (const [a, b] of [
      [0, 0],
      [0.5, 0.09],
      [0.83, 0.41],
      [0.91, 0.73],
      [0.94, 0.56],
      [1, 0],
    ])
      g.addColorStop(a, "rgba(" + rgb + "," + b + ")");
    c.fillStyle = g;
    for (let x = -pad; x < W+pad; x += 2) {
      const f = x / W;
      const y =
        H *
        (0.4 +
          j * 0.055 +
          0.113 * sin(f * 7.8 + t * 0.18 + j * 0.82) +
          0.046 * sin(f * 14 - t * 0.27) +
          0.013 * sin(f * 24 + t * 0.3) +
          0.009);
      c.setTransform(1, 0, 0.24 * cos(t * 0.13 + f * 4), 1, x+pad, y);
      c.globalAlpha =
        (0.73 +
          0.12 * sin(x * 0.32 + t) +
          0.08 * cos(x * 0.72) +
          0.05 * sin(x * 2.7)) *
        (0.67 + 0.33 * sin(f * 11 + j * 3 + t * 0.2));
      c.fillRect(0, -H * 0.48, 2.4, H * 0.525);
    }
  }
}
let last = 0,lastRenderTime=0;
function frame(now) {
  const hiddenWidgets=externalDesktop() && $("#signal").hidden && $("#snow").hidden && !state.night && audio.paused && !streaming;
  const sleeping=blocked || resting || document.hidden || (state.paused && audio.paused);
  const step = hiddenWidgets ? 125 : 1000 / limit();
  if (
    mode !== "island" &&
    !sleeping && now-last>=step-0.7
  ) {
    if (!state.paused)
      t += (Math.min(0.15, (now - lastRenderTime) / 1000) * state.speed) / 100;
    lastRenderTime=now;
    last = now-last>2*step ? now : last+step;
    const startRender=performance.now();
    signal();
    companion();
    if (!state.paused && state.effect !== -1 && !externalDesktop()) draw();
    renderFrames++;renderTime+=performance.now()-startRender;
  }
  if (mode !== "island") {
    if (sleeping)
      setTimeout(() => requestAnimationFrame(frame), 200);
    else requestAnimationFrame(frame);
  }
}
async function boot() {
  try {
    const saved = JSON.parse(
      native ? await window.loadLayout() : localStorage.vesper || "null",
    );
    if (
      saved &&
      names[saved.wall] &&
      Array.isArray(saved.hidden) &&
      saved.positions
    )
      migrate(saved);
  } catch {}
  if (!native) {
    all(".track span").forEach((e) => (e.textContent = "Open local audio"));
    all(".track b").forEach((e) => (e.textContent = "Music"));
  }
  if(native && mode==="editor" && window.desktopItems){
    if(!state.personalized){
      state.pins=elements.map(el=>el.dataset.act);
      state.personalized=true;
      state.running=false;
    }
    for(const k of ["deskPins","pinOrder"])if(!Array.isArray(state[k]))state[k]=[];
    if(!state.deskPositions||typeof state.deskPositions!=="object"||Array.isArray(state.deskPositions))state.deskPositions={};
    if(window.engineRunning&&!state.backgroundChoice)
      state.windowsBackground=await window.engineRunning().catch(()=>false);
  }
  if(native && mode==="editor" && window.startDesktop){
    if(window.shellHost && await window.shellHost()){
      state.windowsBackground=false;
      state.running=true;
      state.hideDock=false;
      state.pins=state.pins.filter(x=>!["allApps","settings"].includes(x));
      $("#externalDesktop").hidden=true;
      $("#login").disabled=true;
      $("#feedback").textContent="Shell host mode · Vesper does not change Windows sign-in settings.";
    }
    const display=await window.startDesktop(Number.isInteger(state.desktopDisplay)?state.desktopDisplay:-1,!!state.editorFirst);
    if(display>=0){
      state.desktopDisplay=display;
      transparent=true;
      externalActive=!!state.windowsBackground;
      document.body.classList.toggle("externalDesktop",externalActive);
    }
  }
  initStudio();
  await setupSafety();
  if(mode==="editor"&&window.desktopItems&&!recoverySession)installSurface();
  installAtmosphere();
  installMotion();
  clock();
  setInterval(clock, 1000);
  refresh();
  if(transparent){
   $("#overlay").textContent="Open editor";
   flushClip();
   setTimeout(()=>{if(transparent){layout();flushClip()}},220);
  }
  if (mode !== "island") requestAnimationFrame(frame);
  window.onresize = () => {
    layout();
    if (mode !== "island") paint();
  };
}
