let recoverySession = false;
let renderFrames = 0,
  renderTime = 0,
  previousTick = performance.now();
async function applySnapshot(raw) {
  if (!raw) return toast("No saved snapshot available");
  try {
    await window.writeLayout(raw);
    window.reloadEditor();
  } catch {
    toast("Restore failed. Check layout storage.");
  }
}
function refreshRecoveryControls() {
  if (mode !== "editor") return;
  const disabled = [
    "#floating",
    "#wallpaper",
    "#overlay",
    "#externalDesktop",
    "#ownDesktop",
    "#engineBackground",
    "#applyScene",
    "#enableMotion",
    "#restore",
    "[data-pref=loopback]",
    "#sessionLoad",
    "#resetLoad",
  ];
  for (const selector of disabled) $(selector).disabled = recoverySession;
}
async function setupSafety() {
  if (mode !== "editor" || !window.healthInfo) return;
  const h = await window.healthInfo();
  recoverySession = !!h.safe;
  $("#emergency").textContent = h.hotkey
    ? "Emergency exit registered · Ctrl + Alt + Shift + F10"
    : "Emergency shortcut unavailable. Use the tray or Task Manager.";
  $("#recoveryMessage").textContent = recoverySession
    ? "Recovery mode · desktop layers and system audio are off. Restart to return to the saved layout."
    : "WebView2 " + h.version;
  refreshRecoveryControls();
  if (recoverySession) {
    state.paused = true;
    state.loopback = false;
    state.running = false;
    $("dialog").showModal();
    page(4);
  }
  $("#report").onclick = async () => {
    $("#recoveryMessage").textContent = (await window.diagnosticFile())
      ? "Saved to %LOCALAPPDATA%/Vesper/Diagnostics.txt"
      : "Could not save diagnostics.";
  };
  for (const key of ["session", "reset"]) {
    $("#" + key + "Load").onclick = async () => {
      const raw = await window.sessionSnapshot(key);
      if (!raw) {
        $("#recoveryMessage").textContent = "No saved snapshot available.";
        return;
      }
      await applySnapshot(raw);
    };
  }
  $("#factory").onclick = () => $("#confirmReset").showModal();
  $("#keepLayout").onclick = () => $("#confirmReset").close();
  $("#resetNow").onclick = async () => {
    $("#confirmReset").close();
    if (!(await window.factoryLayout())) {
      $("#recoveryMessage").textContent =
        "Reset failed. Your saved settings remain available.";
      return;
    }
    window.reloadEditor();
  };
  $("#display").addEventListener("change", () => {
    state.desktopDisplay=Number($("#display").value);
    save();
    const id = $("#display").value;
    $("#displayLoad").disabled = !state.displays?.[id];
  });
  $("#displaySave").onclick = () => {
    const id = $("#display").value;
    state.displays ??= {};
    state.displays[id] = getLayout();
    $("#displayLoad").disabled = false;
    save();
    $("#feedback").textContent =
      "Widget layout saved for display " + (Number(id) + 1);
  };
  $("#displayLoad").onclick = () => {
    const s = state.displays?.[$("#display").value];
    if (!s) {
      $("#feedback").textContent = "Save a layout for this display first.";
      return;
    }
    remember();
    [
      state.positions,
      state.hidden,
      state.sizes,
      state.opacity,
      state.layerOrder,
    ] = JSON.parse(s);
    refresh();
    save();
    $("#feedback").textContent = "Widget layout loaded.";
  };
  setInterval(() => {
    const now = performance.now();
    $("#meterReadout").textContent = blocked
      ? "Paused during fullscreen"
      : document.hidden
        ? "Background"
        : renderFrames
          ? Math.round((renderFrames * 1000) / (now - previousTick)) +
            " rendered frames/s · " +
            (renderTime / renderFrames).toFixed(1) +
            " ms CPU per draw"
          : "Idle";
    previousTick = now;
    renderFrames = 0;
    renderTime = 0;
  }, 2000);
}
