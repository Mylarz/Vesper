"use strict";
const osQuiet = matchMedia("(prefers-reduced-motion: reduce)");
let lastScene = "",
  fading = null;
const pace = () =>
  state.tempo === "Quick" ? 0.64 : state.tempo === "Relaxed" ? 1.4 : 1;
const quiet = () =>
  resting || state.reduced || (osQuiet.matches && !state.motionOverride) || blocked || document.hidden;
function motionPrefs() {
  document.body.style.setProperty("--pace", String(pace()));
  document.body.classList.toggle("calm", quiet());
  if (quiet()) fading?.remove();
}
function animateUI(node, keys, ms) {
  if (quiet() || !node || node.hidden) return;
  const anim = node.animate(keys, {
    duration: ms * pace(),
    easing: "cubic-bezier(.18,.76,.25,1)",
  });
  anim.id = "vesperUI";
  return anim;
}
function revealCard(node) {
  if (transparent)animateClip();
  animateUI(
      node,
      [
        { opacity: 0.35, translate: "0 9px", scale: ".96" },
        { opacity: 1, translate: "0 0", scale: "1" },
      ],
      275,
    );
}
function pulseMessage(node) {
  animateUI(
    node,
    [
      { opacity: 0.3, translate: "0 5px" },
      { opacity: 1, translate: "0 0" },
    ],
    215,
  );
}
function sceneTransition() {
  const key = [state.effect, state.wall, state.night, state.atmosphere].join(
    "/",
  );
  const previous = lastScene;
  lastScene = key;
  if (previous === key || !previous) return;
  fading?.remove();
  if (
    !state.fadeScenes ||
    quiet() || eco ||
    externalDesktop() ||
    state.effect < 0 ||
    previous.startsWith("-1/") ||
    !sky.width ||
    sky.hidden
  )
    return;
  const copy = document.createElement("canvas");
  copy.className = "stillFrame";
  copy.width = sky.width;
  copy.height = sky.height;
  copy.getContext("2d").drawImage(sky, 0, 0);
  sky.after(copy);
  fading = copy;
  const anim = animateUI(copy, [{ opacity: 1 }, { opacity: 0 }], 440);
  const dispose = () => {
    copy.remove();
    if (fading === copy) fading = null;
  };
  if (anim) anim.onfinish = anim.oncancel = dispose;
  else dispose();
}
function tickAmbient() {
  const node = $("#ambientClock");
  if (!node || node.hidden) return;
  const d = new Date();
  const stamp = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: state.clock12,
    hourCycle: state.clock12 ? "h12" : "h23",
  });
  if (node.firstElementChild.textContent === stamp) return;
  node.firstElementChild.textContent = stamp;
  node.lastElementChild.textContent = d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  pulseMessage(node.firstElementChild);
}
function installMotion() {
  motionPrefs();
  osQuiet.addEventListener("change", motionPrefs);
  document.addEventListener("visibilitychange", motionPrefs);
  const meter = $(".eq");
  meter.textContent = "";
  meter.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 7; i++) {
    const bar = document.createElement("i");
    bar.style.setProperty("--i", i);
    meter.append(bar);
  }
  const playback = () =>
    meter.classList.toggle(
      "playing",
      list.length ? !audio.paused : !!meta?.Playing,
    );
  audio.addEventListener("play", playback);
  audio.addEventListener("pause", playback);
  if (native && mode !== "wallpaper") setInterval(playback, 1000);
  if (mode !== "editor") return;
  installFinder();
  $("#enableMotion").onclick=()=>{
    state.motionOverride=true;
    state.reduced=false;
    state.paused=false;
    applyPrefs();save();
    pulseMessage($("#enableMotion"));
    $("#motionHint").textContent="Animations on. Reduce transitions switches them off.";
  };
  const cards = new MutationObserver((changes) => {
    for (const node of new Set(
      changes.filter((r) => r.oldValue !== null).map((r) => r.target),
    ))
      if (node.matches("section") && !node.hidden) revealCard(node);
  });
  cards.observe($("main"), {
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"],
    attributeOldValue: true,
  });
  let pending = 0,
    point = 0;
  function clear() {
    cancelAnimationFrame(pending);
    pending = 0;
    nav.classList.remove("lens");
    for (const el of nav.children) el.style.removeProperty("--lift");
  }
  nav.addEventListener("pointermove", (e) => {
    if (quiet() || e.pointerType === "touch" || e.buttons || !state.magnify) {
      clear();
      return;
    }
    point = e.clientX;
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const px = point - nav.getBoundingClientRect().left;
      const targets = Array.from(nav.children, (el) => [
        el,
        el.offsetLeft + el.offsetWidth / 2,
      ]);
      nav.classList.add("lens");
      for (const [el, x] of targets) {
        const strength =
          (Math.exp(-(((x - px) / 52) ** 2)) * state.magnify) / 100;
        el.style.setProperty("--lift", strength.toFixed(3));
      }
      updateClip();
    });
  });
  nav.addEventListener("pointerleave", clear);
  nav.addEventListener("dragstart", clear);
  window.addEventListener("blur", clear);
  document.addEventListener(
    "click",
    (e) => {
      const button = e.target.closest("nav button");
      if (button)
        animateUI(
          button,
          [
            { scale: "1" },
            { scale: ".91", offset: 0.24 },
            { scale: "1.06", offset: 0.62 },
            { scale: "1" },
          ],
          320,
        );
    },
    true,
  );
}
function installFinder() {
  const dialog = $("#finder"),
    input = dialog.querySelector("input"),
    results = $("#matches"),
    settings = $("dialog");
  let index = 0,
    commands = [];
  function open() {
    if (dialog.open) {
      dialog.close();
      return;
    }
    if (
      ($("dialog[open]") && !settings.open) ||
      document.body.classList.contains("cleanView")
    )
      return;
    settings.close();
    commands = [];
    const add = (name, type, run) => commands.push({ name, type, run });
    all("#pages button").forEach((el, i) =>
      add(el.textContent, "Settings", () => {
        settings.showModal();
        page(i);
      }),
    );
    if (!transparent && !recoverySession) {
      add("Desk clock", "F6", () => $("#ambientBtn").click());
      add("Clean view", "F4", () => $("#viewScene").click());
    }
    add($("[data-act=motion]").textContent, "Wallpaper", () =>
      $("[data-act=motion]").click(),
    );
    add("Open audio", "Music", () => $("#picker").click());
    for (const [key, name] of [
      ["standard", "Aurora"],
      ["night", "Midnight"],
    ])
      add(name, "Workspace", () => $('[data-act="' + key + '"]').click());
    scenes.forEach((s, i) =>
      add(s, "Scene", () => $("#scenes").children[i].click()),
    );
    for (const b of all("#toggles button"))
      add(
        b.textContent,
        b.classList.contains("active") ? "Hide widget" : "Show widget",
        () => b.click(),
      );
    if (native) {
      add("All Windows apps", "Windows", () =>
        $("nav [data-act=allApps]").click(),
      );
      for (const b of all("nav .dockExtra:not(.dockOverflow)"))
        add(b.getAttribute("aria-label"), "Dock", () => b.click());
    }
    input.value = "";
    render();
    dialog.showModal();
    input.focus();
  }
  function mark() {
    [...results.children].forEach((b, i) =>
      b.classList.toggle("chosen", i === index),
    );
    results.children[index]?.scrollIntoView({ block: "nearest" });
  }
  function render() {
    const q = input.value.toLowerCase().trim().split(/\s+/);
    const items = commands.filter((c) =>
      q.every((word) => (c.name + " " + c.type).toLowerCase().includes(word)),
    );
    index = 0;
    results.replaceChildren();
    for (const c of items) {
      const b = make(results, c.name, () => {
        dialog.close();
        c.run();
      });
      b.tabIndex = -1;
      const tag = document.createElement("span");
      tag.textContent = c.type;
      b.append(tag);
    }
    if (!items.length)
      results.textContent = "No matches. Try a scene or widget name.";
    results.scrollTop = 0;
    mark();
  }
  input.oninput = render;
  input.onkeydown = (e) => {
    const n = results.children.length;
    if (!n) return;
    if (e.key === "Enter") {
      e.preventDefault();
      results.children[index].click();
    } else if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      index = (index + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
      mark();
    }
  };
  $("#findAction").onclick = open;
  $("#cancelFind").onclick = () => dialog.close();
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === "k" && !e.repeat) {
        e.preventDefault();
        open();
      } else if (dialog.open && ["F2", "F3", "Escape"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        dialog.close();
      }
    },
    true,
  );
}
