"use strict";
let resting = false,
  lastInteraction = Date.now(),
  scheduledPhase = null;
function updateIdle() {
  const next = !!(
    state.restAfter &&
    Date.now() - lastInteraction >= state.restAfter * 60000 &&
    audio.paused &&
    !meta?.Playing
  );
  if (next === resting) return;
  resting = next;
  motionPrefs();
  syncCapture();
  if (!movie.hidden) {
    if (resting) movie.pause();
    else if (!blocked && !state.paused && !externalDesktop())
      movie.play().catch(() => {});
  }
}
function checkSchedule(hour = new Date().getHours()) {
  if (!state.schedule || mode !== "editor" || recoverySession) {
    scheduledPhase = null;
    return;
  }
  const night = hour >= 20 || hour < 7;
  if (scheduledPhase === night) return;
  scheduledPhase = night;
  if (state.night === night) return;
  switchProfile(night);
  refresh();
  save();
}
function installBackups() {
  if (!window.workspaceList || recoverySession) return;
  $("#checkpoints").hidden = false;
  const row = $("#slotList"),
    status = $("#slotStatus"),
    confirm = $("#replaceSlot");
  let busy = false;
  async function render() {
    const stamps = await window.workspaceList();
    row.replaceChildren();
    for (const slot of [1, 2, 3, 0]) {
      if (!slot && !stamps[0]) continue;
      const line = document.createElement("div"),
        name = document.createElement("span");
      name.textContent = slot ? "Backup " + slot : "Before restore";
      const date = document.createElement("small");
      date.textContent = stamps[slot]
        ? new Date(stamps[slot]).toLocaleString()
        : "Empty";
      name.append(date);
      line.append(name);
      const request = (load) => {
        if (busy) return;
        const run = async () => {
          confirm.close();
          busy = true;
          try {
            const raw = JSON.stringify(state);
            const ok = load
              ? await window.workspaceLoad(slot, raw)
              : await window.workspaceSave(slot, raw);
            if (!ok) throw Error();
            if (load) {
              window.reloadEditor();
              return;
            }
            status.textContent = "Backup saved on this computer.";
            await render();
          } catch {
            status.textContent =
              "Could not complete the backup operation. Check free space and pinned drives.";
          } finally {
            busy = false;
          }
        };
        if (!stamps[slot]) {
          run();
          return;
        }
        $("#replaceSlot p").textContent = load
          ? "Restore this workspace and its pinned apps? Vesper will save your current workspace first, stop desktop layers and close session media."
          : "Replace the existing local backup in slot " + slot + "?";
        $("#slotYes").textContent = load ? "Restore" : "Replace";
        $("#slotYes").onclick = run;
        confirm.showModal();
      };
      if (slot) make(line, "Save", () => request(false));
      if (stamps[slot]) make(line, "Restore", () => request(true));
      row.append(line);
    }
  }
  $("#slotNo").onclick = () => confirm.close();
  render().catch(() => (status.textContent = "Backups unavailable."));
}
async function startVesper() {
  let reported = false;
  function report() {
    if (reported) return;
    reported = true;
    window.rendererHealth?.(false)?.catch(() => {});
  }
  window.addEventListener("error", report);
  window.addEventListener("unhandledrejection", report);
  for (const type of ["dragover", "drop"])
    document.addEventListener(type, (e) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    });
  try {
    await boot();
    if (mode === "editor") {
      installBackups();
      checkSchedule();
      setInterval(() => checkSchedule(), 30000);
      $('[data-pref="schedule"]').addEventListener("input", () =>
        checkSchedule(),
      );
      $('[data-pref="restAfter"]').addEventListener("input", updateIdle);
    }
    for (const type of ["pointermove", "pointerdown", "keydown", "wheel"])
      document.addEventListener(
        type,
        () => {
          lastInteraction = Date.now();
          if (resting) updateIdle();
        },
        { passive: true },
      );
    setInterval(updateIdle, 1500);
    await window.rendererHealth?.(true);
  } catch (e) {
    report();
    const msg = document.createElement("p");
    msg.textContent =
      "Vesper did not finish starting. Close this window and open Vesper Safe Mode.";
    msg.style.cssText =
      "position:fixed;inset:20% 12% auto;padding:24px;color:white;background:#171c28;z-index:9999;border-radius:20px";
    document.body.append(msg);
    throw e;
  }
}
