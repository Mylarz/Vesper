// Fixed seeds keep paused frames and resized previews stable.
const particles = Array.from({ length: 460 }, (_, i) => {
  const rand = (n) => (((Math.sin((i + 1) * n) * 43758.5453) % 1) + 1) % 1;
  return [rand(41), rand(89), rand(152), rand(7) * 6.28];
});
function draw() {
  drawBackground();
  const kind = state.atmosphere;
  if (kind === "Off" || state.effect < 0 || !W || !H) return;
  const c = sky.getContext("2d"),
    scale = Math.min(W, H) / 780;
  const time = state.reduced ? 0 : t;
  const count = Math.min(
    particles.length,
    Math.round((eco ? 1.6 : 4.6) * state.density),
  );
  c.save();
  c.resetTransform();
  c.globalCompositeOperation = "source-over";
  c.lineCap = "round";
  c.strokeStyle = "#c8e3ff";
  for (let i = 0; i < count; i++) {
    const [u, v, z, phase] = particles[i];
    const d = 0.28 + 0.72 * z * z,
      r = scale * d;
    const drift = time * state.wind * 0.00055 * d;
    const x =
      ((((u + drift + Math.sin(time * 0.6 + phase) * 0.021 * d) % 1) + 1) % 1) *
      W;
    if (kind === "Rain") {
      const y =
        ((v + time * (0.34 + 0.55 * d)) % 1) * (H + 32 * scale) - 32 * scale;
      const len = (9 + 21 * d) * scale;
      c.globalAlpha = 0.07 + 0.31 * d;
      c.lineWidth = Math.max(0.55, r * 1.35);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + len * state.wind * 0.004, y + len);
      c.stroke();
    } else if (kind === "Fireflies") {
      if (i % 4) continue;
      const y = H * (0.4 + 0.55 * v + 0.05 * Math.sin(phase + time * 0.42));
      const glow = 0.5 + 0.5 * Math.sin(phase + time * (0.6 + d));
      c.globalAlpha = glow * 0.14;
      disk(c, x, y, 10 * r, "#ffe170");
      c.globalAlpha = glow * 0.32;
      disk(c, x, y, 4 * r, "#ffdb68");
      c.globalAlpha = glow;
      disk(c, x, y, 1.9 * r, "#fff9c1");
    } else if (kind === "Snow") {
      const y = ((v + time * (0.016 + 0.07 * d)) % 1) * (H + 12) - 6;
      c.globalAlpha = 0.2 + 0.64 * d;
      disk(c, x, y, 2.4 * r, "#f6fbff");
      if (z > 0.88) {
        c.globalAlpha = 0.13;
        disk(c, x, y, 4 * r, "#fffdff");
      }
    }
  }
  c.restore();
}
function installAtmosphere() {
  if (mode !== "editor") return;
  const capture = $("#captureScene"),
    status = $("#captureStatus");
  function clean(on,ambient=false) {
    if (on && (transparent || recoverySession)) return;
    if (on) $("dialog").close();
    $("#ambientClock").hidden=!(on && ambient);
    tickAmbient();
    document.body.classList.toggle("cleanView", on);
    for (const node of all("header,main,aside,nav,#edge")) node.inert = on;
    if (on) toast("Esc or double-click to return");
  }
  $("#ambientBtn").onclick=()=>clean(true,true);
  $("#viewScene").onclick = () => clean(true);
  for (const surface of [sky, movie])
    surface.addEventListener("dblclick", () =>
      clean(!document.body.classList.contains("cleanView")),
    );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const active = document.body.classList.contains("cleanView");
      if(e.key==="F6" && !$("dialog[open]")){e.preventDefault();clean(!active||$("#ambientClock").hidden,true);return}
      if (active && ["Escape", "F2", "F3"].includes(e.key)) clean(false);
      if (
        e.key === "F4" &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !$("dialog[open]")
      ) {
        e.preventDefault();
        clean(!active);
      }
    },
    true,
  );
  capture.onclick = async () => {
    if (state.effect < 0) {
      status.textContent = "Select a generated scene to export.";
      return;
    }
    capture.disabled = true;
    status.textContent = "Saving frame…";
    try {
      if(externalDesktop())draw();
      const data = sky.toDataURL("image/png");
      if (!data.startsWith("data:image/png;base64,")) throw Error();
      const size = sky.width + " × " + sky.height;
      if (native) {
        const name = await window.exportScene(data.split(",")[1]);
        if (!name) throw Error();
        status.textContent =
          size + " · %LOCALAPPDATA%\\Vesper\\Frames\\" + name;
      } else {
        const a = document.createElement("a");
        a.download = "Vesper-" + Date.now() + ".png";
        a.href = data;
        a.click();
        status.textContent = size + " · PNG download requested";
      }
    } catch {
      status.textContent = "Export failed. Try a smaller rendering width.";
    } finally {
      capture.disabled = false;
    }
  };
}
