function installWidgets() {
  const galleryResting = () => typeof resting !== "undefined" && resting;
  if (mode !== "editor") return;
  const byId = new Map(),
    types = new Map(),
    groups = new Map(),
    ticks = [],
    visuals = [];
  const prefs = (state.cardData ??= {});
  const pad = (n) => String(n).padStart(2, "0");
  const day = (d) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
  const elapsed = (sec) =>
    [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, Math.floor(sec % 60)]
      .map(pad)
      .join(":");
  const initial = !state.widgetEdition;
  state.widgetEdition = 1;
  const define = (name, group, build) => types.set(name, { group, build });
  function mount(name, id, copy = false, newCopy = false) {
    const { build, group } = types.get(name);
    const el = document.createElement("section");
    el.className = "vCard";
    el.id = id;
    el.hidden = true;
    el.dataset.kind = name;
    const title = document.createElement("small");
    title.textContent =
      name.toUpperCase() + (copy ? " · " + id.split("_").pop() : "");
    el.append(title);
    const body = document.createElement("div");
    body.className = "vBody";
    el.append(body);
    $("main").append(el);
    const label = copy ? name + " · " + id.split("_").pop() : name;
    labels.push(label);
    widgets.push(el);
    extras.push(id);
    byId.set(id, el);
    groups.set(label, group);
    if (initial || newCopy) {
      for (const obj of [state, ...Object.values(state.profiles)])
        if (obj && !obj.hidden.includes(id)) obj.hidden.push(id);
    }
    bindWidgetDrag(el);
    const conf = (prefs[id] ??= {});
    el.style.setProperty("--vTop", 12 + ((byId.size * 17) % 47) + "%");
    el.style.setProperty("--vLeft", 23 + ((byId.size * 13) % 44) + "%");
    const q = (sel) => body.querySelector(sel);
    const show = (html) => (body.innerHTML = html);
    const update = (fn, always = false) => ticks.push({ el, fn, always });
    const draw = (fn) => {
      const canvas = q("canvas"),
        ctx = canvas.getContext("2d");
      canvas.width = 400;
      canvas.height = 170;
      visuals.push({
        el,
        fn: () => {
          ctx.save();
          ctx.clearRect(0, 0, 400, 170);
          fn(ctx, canvas);
          ctx.restore();
        },
      });
    };
    build({ show, q, el, conf, body, update, draw });
    return el;
  }
  const actions =
    '<div class="vRow"><button>Start</button><button>Reset</button></div>';
  define("Stopwatch", "Time", ({ show, q, update }) => {
    show("<strong></strong>" + actions);
    let startAt = 0,
      passed = 0;
    const render = () => {
      const ms = passed + (startAt ? performance.now() - startAt : 0);
      q("strong").textContent =
        elapsed(ms / 1000) + "." + (Math.floor(ms / 100) % 10);
    };
    q("button").onclick = (e) => {
      if (startAt) {
        passed += performance.now() - startAt;
        startAt = 0;
      } else startAt = performance.now();
      e.target.textContent = startAt ? "Pause" : "Start";
      render();
    };
    q("button+button").onclick = () => {
      passed = startAt = 0;
      q("button").textContent = "Start";
      render();
    };
    update(render);
  });
  define("Alarm", "Time", ({ show, q, update, conf }) => {
    show(
      '<div class="vRow"><input type="time" aria-label="Alarm time"><button>Set</button></div><span></span>',
    );
    const input = q("input");
    input.value = conf.time || "08:00";
    const render = () => {
      q("button").textContent = conf.at ? "Cancel" : "Set";
      input.disabled = !!conf.at;
      q("span").textContent = conf.at
        ? "Alert " +
          new Date(conf.at).toLocaleString([], {
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Visual alert while Vesper runs";
    };
    q("button").onclick = () => {
      if (conf.at) conf.at = 0;
      else if (input.value) {
        let d = new Date();
        d.setHours(...input.value.split(":").map(Number), 0, 0);
        if (+d <= Date.now()) d.setDate(d.getDate() + 1);
        conf.at = +d;
        conf.time = input.value;
      }
      render();
      save();
    };
    update(() => {
      if (conf.at && Date.now() >= conf.at) {
        conf.at = 0;
        render();
        toast("Alarm · " + conf.time);
        q("span").textContent = "Time’s up";
        save();
      }
    }, true);
    render();
  });
  define("Interval timer", "Time", ({ show, q, update }) => {
    show(
      '<div class="vRow"><strong></strong><select aria-label="Work and rest"><option>30/10</option><option>45/15</option><option>60/30</option></select></div>' +
        actions,
    );
    let started = 0,
      paused = 0;
    function render() {
      const [work, rest] = q("select").value.split("/").map(Number);
      const seconds =
        Math.floor((paused + (started ? Date.now() - started : 0)) / 1000) %
        (work + rest);
      q("strong").textContent =
        seconds >= work
          ? "Rest " + (work + rest - seconds)
          : "Work " + (work - seconds);
    }
    q("button").onclick = (e) => {
      if (started) {
        paused += Date.now() - started;
        started = 0;
      } else started = Date.now();
      e.target.textContent = started ? "Pause" : "Start";
      render();
    };
    q("button+button").onclick = q("select").onchange = () => {
      started = paused = 0;
      q("button").textContent = "Start";
      render();
    };
    update(render);
  });
  define("Zone clock", "Time", ({ show, q, conf, update }) => {
    show('<strong></strong><select aria-label="Time zone"></select>');
    const sel = q("select");
    for (const zone of ["UTC", ...Intl.supportedValuesOf("timeZone")])
      sel.add(new Option(zone.replaceAll("_", " "), zone));
    sel.value = conf.zone || "UTC";
    let format;
    const set = () => {
      format = new Intl.DateTimeFormat("en-GB", {
        timeZone: sel.value || "UTC",
        timeStyle: "medium",
      });
    };
    set();
    sel.onchange = () => {
      conf.zone = sel.value;
      set();
      save();
    };
    update(() => (q("strong").textContent = format.format(new Date())));
  });
  define("Month grid", "Time", ({ show, q, el, update }) => {
    el.classList.add("vTall");
    show(
      '<div class="vRow"><button aria-label="Previous month">‹</button><button></button><button aria-label="Next month">›</button></div><div class="vMonth"></div>',
    );
    let offset = 0,
      last = "";
    function render() {
      const now = new Date(),
        date = new Date(now.getFullYear(), now.getMonth() + offset, 1),
        month = date.getMonth();
      last = day(now);
      q("button:nth-child(2)").textContent = date.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
      });
      const grid = q(".vMonth");
      grid.replaceChildren();
      for (const s of "MTWTFSS")
        grid.append(
          Object.assign(document.createElement("b"), { textContent: s }),
        );
      for (let i = 0; i < (date.getDay() + 6) % 7; i++)
        grid.append(document.createElement("span"));
      while (date.getMonth() === month) {
        const cell = document.createElement("span");
        cell.textContent = date.getDate();
        if (day(date) === last) cell.className = "vToday";
        grid.append(cell);
        date.setDate(date.getDate() + 1);
      }
    }
    q("button").onclick = () => {
      offset--;
      render();
    };
    q("button:nth-child(2)").onclick = () => {
      offset = 0;
      render();
    };
    q("button:last-child").onclick = () => {
      offset++;
      render();
    };
    update(() => {
      if (day(new Date()) !== last) render();
    });
  });
  define("Day progress", "Time", ({ show, q, update }) => {
    show('<strong></strong><progress max="1"></progress><span></span>');
    update(() => {
      const d = new Date(),
        n = new Date(d),
        prev = new Date(d);
      n.setHours(24, 0, 0, 0);
      prev.setHours(0, 0, 0, 0);
      const fraction = (d - prev) / (n - prev);
      q("progress").value = fraction;
      q("strong").textContent = (100 * fraction).toFixed(1) + "%";
      q("span").textContent = elapsed((n - d) / 1000) + " remaining";
    });
  });
  define("Year map", "Time", ({ show, q, draw, update }) => {
    show("<canvas></canvas><span></span>");
    let n = 0,
      total = 365;
    update(() => {
      const d = new Date(),
        y = d.getFullYear();
      n =
        (Date.UTC(y, d.getMonth(), d.getDate()) - Date.UTC(y, 0, 1)) /
          86400000 +
        1;
      total = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000;
      q("span").textContent = "Day " + n + " of " + total;
    });
    draw((c) => {
      for (let i = 0; i < total; i++) {
        c.fillStyle = i < n ? state.accent : "#ffffff39";
        c.fillRect((i % 31) * 13, Math.floor(i / 31) * 14, 9, 10);
      }
    });
  });
  define("Binary clock", "Time", ({ show, q, update }) => {
    show('<div class="vBits"></div><span></span>');
    let last = "";
    update(() => {
      const time = new Date().toTimeString().slice(0, 8);
      if (last === time) return;
      last = time;
      q("span").textContent = time;
      const bits = q(".vBits");
      bits.replaceChildren();
      for (const n of time.replaceAll(":", "")) {
        const col = document.createElement("div");
        for (const bit of [8, 4, 2, 1]) {
          const dot = document.createElement("em");
          if (n & bit) dot.className = "lit";
          col.append(dot);
        }
        bits.append(col);
      }
    });
  });
  define("Session", "Time", ({ show, q, update }) => {
    show("<strong></strong><span>Since Vesper opened</span>");
    update(() => (q("strong").textContent = elapsed(performance.now() / 1000)));
  });
  define("Habit tracker", "Personal", ({ show, q, conf, update }) => {
    show(
      '<input aria-label="Habit" placeholder="Name a habit" maxlength="38"><div class="vWeek"></div>',
    );
    q("input").value = conf.habit || "";
    q("input").onchange = (e) => {
      conf.habit = e.target.value;
      save();
    };
    let last = "";
    conf.days ??= [];
    function render() {
      const row = q(".vWeek");
      row.replaceChildren();
      last = day(new Date());
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = day(d);
        const b = make(row, "SMTWTFS"[d.getDay()], () => {
          conf.days = conf.days.includes(key)
            ? conf.days.filter((x) => x !== key)
            : [...conf.days, key].slice(-90);
          save();
          render();
        });
        b.title = key;
        b.setAttribute("aria-label", key);
        b.setAttribute("aria-pressed", conf.days.includes(key));
      }
    }
    update(() => {
      if (day(new Date()) !== last) render();
    });
  });
  define("Tally", "Personal", ({ show, q, conf }) => {
    show(
      '<strong></strong><div class="vRow"><button>−</button><button>Reset</button><button>+</button></div>',
    );
    function set(n) {
      conf.value = n;
      q("strong").textContent = n;
    }
    set(conf.value || 0);
    q("button").onclick = () => {
      set(conf.value - 1);
      save();
    };
    q("button:nth-child(2)").onclick = () => {
      set(0);
      save();
    };
    q("button:last-child").onclick = () => {
      set(conf.value + 1);
      save();
    };
  });
  define("Priorities", "Personal", ({ show, q, conf, el }) => {
    el.classList.add("vTall");
    show(
      [1, 2, 3]
        .map(
          (i) =>
            '<input maxlength="60" placeholder="Priority ' +
            i +
            '" aria-label="Priority ' +
            i +
            '">',
        )
        .join(""),
    );
    for (let i = 1; i <= 3; i++) {
      const field = q("input:nth-child(" + i + ")");
      field.value = conf[i] || "";
      field.onchange = () => {
        conf[i] = field.value;
        save();
      };
    }
  });
  define("Journal", "Personal", ({ show, q, conf, el }) => {
    el.classList.add("vTall");
    show(
      '<input type="date" aria-label="Entry date"><textarea maxlength="320" aria-label="Journal entry" placeholder="Today…" ></textarea>',
    );
    const input = q("input"),
      note = q("textarea");
    input.value = day(new Date());
    conf.entries ??= {};
    input.onchange = () => {
      note.value = conf.entries[input.value] || "";
      note.disabled = !input.value;
    };
    note.onchange = () => {
      if (note.value) conf.entries[input.value] = note.value;
      else delete conf.entries[input.value];
      save();
    };
    input.onchange();
  });
  define("Word count", "Personal", ({ show, q }) => {
    show(
      '<textarea placeholder="Paste text…" aria-label="Text to count"></textarea><span></span>',
    );
    const a = q("textarea");
    a.oninput = () => {
      q("span").textContent =
        (a.value.match(/\S+/g) || []).length +
        " words · " +
        Array.from(a.value).length +
        " characters";
    };
    a.oninput();
  });
  define("Appointment", "Personal", ({ show, q, conf, el, update }) => {
    el.classList.add("vTall");
    show(
      '<input aria-label="Appointment name" placeholder="Event" maxlength="60"><input type="datetime-local" aria-label="Date and time"><span></span>',
    );
    for (const [sel, key] of [
      ["input", "title"],
      ["input+input", "at"],
    ]) {
      const a = q(sel);
      a.value = conf[key] || "";
      a.onchange = () => {
        conf[key] = a.value;
        conf.done = false;
        save();
      };
    }
    update(() => {
      const d = +new Date(conf.at) - Date.now();
      q("span").textContent = !conf.at
        ? "Set an appointment"
        : d > 0
          ? "In " + Math.ceil(d / 60000) + " min"
          : "Due";
      if (conf.at && d <= 0 && !conf.done) {
        conf.done = true;
        toast(conf.title || "Appointment due");
        save();
      }
    }, true);
  });
  define("Custom text", "Personal", ({ show, q, conf }) => {
    show(
      '<textarea aria-label="Custom text" maxlength="120" placeholder="Your text" class="vBig"></textarea>',
    );
    const a = q("textarea");
    a.value = conf.text || "";
    a.onchange = () => {
      conf.text = a.value;
      save();
    };
  });
  define("Play queue", "Media", ({ show, q, update, el }) => {
    el.classList.add("vTall");
    show(
      '<div class="vScroll" data-nodrag></div><button data-act="pick">Choose local audio</button>',
    );
    let queued = null,
      now = -1;
    update(() => {
      if (queued === list && now === index) return;
      queued = list;
      now = index;
      const row = q("div");
      row.replaceChildren();
      if (!list.length) {
        row.textContent = "No tracks selected";
        return;
      }
      list.forEach((f, i) => {
        const b = make(row, i + 1 + " · " + f.name, () => start(i));
        if (now === i) b.className = "vCurrent";
      });
    });
  });
  define("Playback speed", "Media", ({ show, q }) => {
    show(
      '<div class="vRow"><strong></strong><button>1×</button></div><input type="range" min="0.5" max="2" step="0.05" aria-label="Local playback speed"><span>Local audio only</span>',
    );
    const render = () => {
      q("input").value = audio.playbackRate;
      q("strong").textContent = audio.playbackRate.toFixed(2) + "×";
    };
    q("button").onclick = () =>
      (audio.defaultPlaybackRate = audio.playbackRate = 1);
    q("input").oninput = (e) =>
      (audio.defaultPlaybackRate = audio.playbackRate = +e.target.value);
    audio.addEventListener("ratechange", render);
    render();
  });
  for (const name of ["Spectrum", "Waveform"]) {
    define(name, "Media", ({ show, q, draw }) => {
      show("<canvas></canvas><span></span>");
      const signal = new Uint8Array(256);
      draw((c) => {
        const live = !audio.paused,
          scope = name === "Waveform";
        q("span").textContent = live
          ? "Local audio"
          : !scope && bands
            ? "System audio"
            : "Open local audio";
        c.fillStyle = c.strokeStyle = state.accent;
        c.lineWidth = 3;
        if (scope) {
          if (live && analyser) analyser.getByteTimeDomainData(signal);
          else signal.fill(128);
          c.beginPath();
          for (let i = 0; i < 256; i++)
            c.lineTo((400 * i) / 255, 85 + (signal[i] - 128) * 0.64);
          c.stroke();
        } else
          for (let i = 0; i < 40; i++) {
            const h = 4 + level(i * 2) * 163;
            c.fillRect(i * 10, 170 - h, 7, h);
          }
      });
    });
  }
  define("Slideshow", "Media", ({ show, q, update, el }) => {
    show(
      '<input type="file" multiple hidden accept="image/*"><div class="vRow"><button>Images</button><button>Next</button></div>',
    );
    let items = [],
      now = -1,
      stamp = 0,
      url;
    const advance = () => {
      if (!items.length) return;
      if (url) URL.revokeObjectURL(url);
      now = (now + 1) % items.length;
      url = URL.createObjectURL(items[now]);
      el.style.backgroundImage = "url(" + url + ")";
      stamp = Date.now();
    };
    q("button").onclick = () => q("input").click();
    q("button+button").onclick = advance;
    q("input").onchange = (e) => {
      items = Array.from(e.target.files);
      now = -1;
      advance();
    };
    update(() => {
      if (!state.paused && Date.now() - stamp > 10000) advance();
    });
  });
  define("Calculator", "Tools", ({ show, q, el }) => {
    el.classList.add("vTall");
    show(
      '<div class="vRow"><input type="number" step="any" aria-label="First number" value="0"><select aria-label="Operator"><option>+</option><option>−</option><option>×</option><option>÷</option></select><input type="number" step="any" aria-label="Second number" value="0"></div><strong></strong>',
    );
    function compute() {
      const a = q("input").valueAsNumber,
        b = q("input:last-child").valueAsNumber,
        v = [a + b, a - b, a * b, a / b][q("select").selectedIndex];
      q("strong").textContent = Number.isFinite(v)
        ? Number(v.toPrecision(10)).toString()
        : "—";
    }
    el.oninput = compute;
    compute();
  });
  define("Unit converter", "Tools", ({ show, q, el }) => {
    show(
      '<div class="vRow"><input type="number" step="any" value="1" aria-label="Amount"><select aria-label="Conversion"></select></div><strong></strong>',
    );
    const pairs = [
      ["km", "mi", 1 / 1.609344],
      ["mi", "km", 1.609344],
      ["m", "ft", 1 / 0.3048],
      ["ft", "m", 0.3048],
      ["°C", "°F", 1.8, 32],
      ["°F", "°C", 1 / 1.8, -32 / 1.8],
      ["h", "min", 60],
      ["GiB", "MiB", 1024],
    ];
    const sel = q("select");
    for (const [a, b] of pairs) sel.add(new Option(a + " → " + b));
    el.oninput = () => {
      const [, b, k, d = 0] = pairs[sel.selectedIndex],
        v = q("input").valueAsNumber * k + d;
      q("strong").textContent = isFinite(v)
        ? Number(v.toPrecision(7)) + " " + b
        : "—";
    };
    el.oninput();
  });
  define("Color swatch", "Tools", ({ show, q, conf }) => {
    show(
      '<div class="vRow"><input type="color" aria-label="Color"><span></span></div><button>Apply as accent</button>',
    );
    const picker = q("input");
    picker.value = conf.color || state.accent;
    picker.oninput = () => (q("span").textContent = picker.value.toUpperCase());
    picker.onchange = () => {
      conf.color = picker.value;
      save();
    };
    q("button").onclick = () => {
      state.accent = picker.value;
      refresh();
      save();
    };
    picker.oninput();
  });
  define("Sketchpad", "Tools", ({ show, q, el }) => {
    el.classList.add("vTall");
    show(
      '<canvas data-nodrag width="600" height="340" aria-label="Sketch area"></canvas><div class="vRow"><button>Undo</button><button>Clear</button></div>',
    );
    const canvas = q("canvas"),
      c = canvas.getContext("2d"),
      lines = [];
    const point = (e) => {
      const r = canvas.getBoundingClientRect();
      return [
        ((e.clientX - r.left) / r.width) * 600,
        ((e.clientY - r.top) / r.height) * 340,
      ];
    };
    function segment(a, b, color) {
      c.beginPath();
      c.strokeStyle = color;
      c.lineWidth = 5;
      c.lineCap = "round";
      c.moveTo(...a);
      c.lineTo(...b);
      c.stroke();
    }
    canvas.onpointerdown = (e) => {
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      lines.push({ color: state.accent, points: [point(e)] });
    };
    canvas.onpointermove = (e) => {
      if (!canvas.hasPointerCapture(e.pointerId) || !lines.length) return;
      const { points, color } = lines.at(-1),
        p = point(e);
      segment(points.at(-1), p, color);
      points.push(p);
    };
    q("button").onclick = () => {
      lines.pop();
      c.clearRect(0, 0, 600, 340);
      for (const { points, color } of lines)
        for (let i = 1; i < points.length; i++)
          segment(points[i - 1], points[i], color);
    };
    q("button+button").onclick = () => {
      lines.length = 0;
      c.clearRect(0, 0, 600, 340);
    };
  });
  define("Scene dial", "Tools", ({ show, q, update }) => {
    show(
      '<strong></strong><div class="vRow"><button>Previous</button><button>Next</button></div>',
    );
    const change = (n) => {
      state.effect =
        (Math.max(state.effect, 0) + n + scenes.length) % scenes.length;
      refresh();
      save();
    };
    q("button").onclick = () => change(-1);
    q("button+button").onclick = () => change(1);
    update(
      () => (q("strong").textContent = scenes[state.effect] || "Imported"),
    );
  });
  define("Display", "Tools", ({ show, q, update }) => {
    show("<strong></strong><span></span>");
    update(() => {
      q("strong").textContent = innerWidth + " × " + innerHeight;
      q("span").textContent =
        "Viewport · " + Math.round(devicePixelRatio * 100) + "% pixel ratio";
    });
  });
  define("Aquarium", "Nature", ({ show, q, draw }) => {
    show('<canvas data-nodrag title="Tap to feed"></canvas>');
    let feed;
    q("canvas").onpointerdown = (e) => {
      const r = q("canvas").getBoundingClientRect();
      feed = [
        (400 * (e.clientX - r.left)) / r.width,
        (170 * (e.clientY - r.top)) / r.height,
        t,
      ];
      render(true);
    };
    draw((c) => {
      const grad = c.createLinearGradient(0, 0, 0, 170);
      grad.addColorStop(0, "#277c90");
      grad.addColorStop(1, "#11253b");
      c.fillStyle = grad;
      c.fillRect(0, 0, 400, 170);
      for (let j = 0; j < 20; j++) {
        c.beginPath();
        c.moveTo(j * 20, 170);
        c.quadraticCurveTo(
          j * 20 + 7,
          155,
          j * 20 + 6 * sin(t + j),
          130 - (j % 4) * 6,
        );
        c.strokeStyle = "#54bfa467";
        c.lineWidth = 4;
        c.stroke();
        disk(c, j * 19, 170 - ((j * 27 + t * 15) % 170), 1.8, "#ffffff7a");
      }
      const hungry = feed && t - feed[2] < 4;
      if (hungry) disk(c, feed[0], feed[1], 3, "#ffeab1");
      for (let j = 0; j < 6; j++) {
        const a = t * (0.38 + j * 0.018) + j * 2.7;
        const f = hungry ? sin(((t - feed[2]) * Math.PI) / 4) * 0.85 : 0;
        const x = (200 + 163 * sin(a)) * (1 - f) + (hungry ? feed[0] * f : 0),
          y =
            (70 + j * 7 + 46 * cos(a * 1.6)) * (1 - f) +
            (hungry ? feed[1] * f : 0);
        c.save();
        c.translate(x, y);
        c.scale(cos(a) < 0 ? -1 : 1, 1);
        c.fillStyle = ["#f7b258", "#f7dfb0", "#72e0ce"][j % 3];
        c.beginPath();
        c.ellipse(0, 0, 17, 9, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.moveTo(-12, 0);
        c.lineTo(-27, -9);
        c.lineTo(-27, 9);
        c.fill();
        disk(c, 9, -2, 2, "#082333");
        c.restore();
      }
    });
  });
  define("Terrarium", "Nature", ({ show, q, draw, conf }) => {
    show("<canvas></canvas><button>Water plant</button>");
    const updateButton = () =>
      (q("button").textContent =
        conf.water === 12 ? "Grow again" : "Water plant");
    updateButton();
    q("button").onclick = () => {
      conf.water = ((conf.water || 0) + 1) % 13;
      updateButton();
      save();
      render(true);
    };
    draw((c) => {
      disk(c, 200, 270, 142, "#2a5660");
      disk(c, 186, 277, 145, "#182e38");
      const n = (conf.water || 0) + 2;
      for (let j = 0; j < 3; j++) {
        c.save();
        c.translate(200 + (j - 1) * 23, 135);
        c.rotate((j - 1) * 0.52 + 0.04 * sin(t));
        c.strokeStyle = "#7dd6af";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -n * 8);
        c.stroke();
        for (let i = 1; i <= n; i++) {
          c.beginPath();
          c.ellipse(
            (i % 2 ? 1 : -1) * 10,
            -i * 8,
            13,
            6,
            (i % 2 ? -1 : 1) * 0.55,
            0,
            TAU,
          );
          c.fillStyle = i % 2 ? "#58ae87" : "#a2e3b4";
          c.fill();
        }
        if (n === 14) {
          for (let k = 0; k < 6; k++)
            disk(
              c,
              9 * cos((k * TAU) / 6),
              -119 + 9 * sin((k * TAU) / 6),
              6,
              "#ffd7b3",
            );
          disk(c, 0, -119, 5, "#f7ac69");
        }
        c.restore();
      }
    });
  });
  define("Constellation", "Nature", ({ show, q, draw }) => {
    show('<canvas data-nodrag title="Move to connect stars"></canvas>');
    const anchor = [200, 85];
    q("canvas").onpointermove = (e) => {
      const r = q("canvas").getBoundingClientRect();
      anchor[0] = ((e.clientX - r.left) * 400) / r.width;
      anchor[1] = ((e.clientY - r.top) * 170) / r.height;
      if (state.paused) render(true);
    };
    draw((c) => {
      c.fillStyle = "#10152f";
      c.fillRect(0, 0, 400, 170);
      for (let i = 1; i < 96; i++) {
        const x = (i * 349.8 + t * 4) % 400,
          y = 85 + 79 * cos(i * 83.4 + t * 0.12);
        if (Math.hypot(anchor[0] - x, anchor[1] - y) < 78) {
          c.strokeStyle = "#b7caff55";
          c.beginPath();
          c.moveTo(...anchor);
          c.lineTo(x, y);
          c.stroke();
        }
        disk(c, x, y, 1.4 + sin(i + t), "#d0e6ff");
      }
      disk(c, ...anchor, 4, state.accent);
    });
  });
  for (const name of types.keys()) mount(name, "vc" + name.replaceAll(" ", ""));
  const copies = (state.widgetCopies ??= []);
  function copyId(name, n) {
    return "vc" + name.replaceAll(" ", "") + "_" + n;
  }
  for (const [i, name] of copies.slice(0, 8).entries())
    if (types.has(name)) mount(name, copyId(name, i + 2), true);
  function duplicate(el) {
    if (copies.length >= 8) {
      toast("Eight extra widget slots in use");
      return;
    }
    const name = el.dataset.kind,
      id = copyId(name, copies.length + 2);
    const fresh = mount(name, id, true, true);
    copies.push(name);
    fresh.oncontextmenu = (e) => {
      e.preventDefault();
      editor(fresh);
    };
    fresh.onwheel = (e) => {
      if (e.altKey) {
        e.preventDefault();
        adjust(fresh, e.deltaY < 0 ? 0.1 : -0.1);
      }
    };
    fresh.ondblclick = (e) => {
      if (!e.target.closest("button,input,textarea,select,[data-nodrag]"))
        cycle(fresh);
    };
    obs.observe(fresh, { attributes: true, attributeFilter: ["hidden"] });
    if (visuals.some((x) => x.el === fresh))
      watch.observe(fresh, { attributes: true, attributeFilter: ["hidden"] });
    remember();
    state.hidden = state.hidden.filter((x) => x !== id);
    state.sizes[id] = state.sizes[el.id] || 1;
    state.opacity[id] = state.opacity[el.id] ?? state.glass;
    state.layerOrder[id] = ++z;
    refresh();
    const main = $("main").getBoundingClientRect(),
      a = el.getBoundingClientRect(),
      b = fresh.getBoundingClientRect();
    const x = a.right - main.left + 12;
    state.positions[id] = [
      Math.max(
        0,
        Math.min(
          1,
          (x + b.width <= main.width ? x : a.left - main.left - b.width - 12) /
            Math.max(1, main.width - b.width),
        ),
      ),
      Math.max(
        0,
        Math.min(1, (a.top - main.top) / Math.max(1, main.height - b.height)),
      ),
    ];
    layout();
    save();
    animateClip();
  }
  document.addEventListener("contextmenu", (e) => {
    const el = e.target.closest(".vCard");
    if (!el || !$("#edit").open || state.locked) return;
    make($("#editTools"), "Add another", () => {
      $("#edit").close();
      duplicate(el);
    });
  });
  const oldMigrate = migrate;
  migrate = function (saved) {
    if (saved && !saved.widgetEdition) {
      for (const profile of [saved, ...Object.values(saved.profiles || {})])
        if (profile && Array.isArray(profile.hidden))
          profile.hidden = [...new Set([...profile.hidden, ...byId.keys()])];
    }
    oldMigrate(saved);
    state.widgetEdition = 1;
    state.widgetCopies = copies;
    state.cardData = prefs;
  };
  const toolbar = document.createElement("div");
  toolbar.className = "vToolbar";
  toolbar.innerHTML =
    '<input type="search" placeholder="Find widgets" aria-label="Find widgets"><select aria-label="Widget category"><option>All</option><option>Visible</option><option>Time</option><option>Personal</option><option>Media</option><option>Tools</option><option>Nature</option><option>System</option></select>';
  $("#toggles").before(toolbar);
  const search = toolbar.querySelector("input"),
    filter = toolbar.querySelector("select");
  for (const [group, items] of Object.entries({
    Time: ["Calendar", "Clock", "Digital", "World clock", "Countdown", "Moon"],
    Media: ["Music", "Photo", "Vinyl", "Cassette", "Signal"],
    Tools: ["Focus"],
    Nature: ["Snow globe", "Landscape", "Weather"],
    Personal: ["Notes", "Reminders"],
  }))
    for (const name of items) groups.set(name, group);
  // Preserve the single-step stack action and animate its new geometry.
  const stackOriginal = stackMenu;
  stackMenu = function (el) {
    stackOriginal(el);
    for (const b of all("#editTools button")) {
      const action = b.onclick;
      b.onclick = () => {
        const a = el.getBoundingClientRect();
        action();
        const c = el.getBoundingClientRect(),
          k = Number(el.style.zoom) || 1;
        if (!transparent && (a.x !== c.x || a.y !== c.y))
          animateUI(
            el,
            [
              {
                translate: (a.x - c.x) / k + "px " + (a.y - c.y) / k + "px",
                scale: "1.03",
              },
              { translate: "0 0", scale: "1" },
            ],
            350,
          );
      };
    }
  };
  // A shadow root keeps the preview IDs out of desktop selectors.
  const gallery = document.createElement("div");
  gallery.className = "vPreview";
  gallery.innerHTML =
    '<div class="vStage" inert aria-hidden="true"></div><div class="vInfo"><b></b><span></span><div class="vSizes" role="group" aria-label="Preview size"></div><button class="vPlace"></button></div>';
  toolbar.after(gallery);
  const panel = $("dialog"),
    cardsPage = $("#cards"),
    stage = gallery.querySelector(".vStage");
  const root = stage.attachShadow({ mode: "closed" }),
    styles = document.createElement("style"),
    sample = document.createElement("div");
  styles.textContent =
    $("style").textContent +
    " #vSample{display:grid;place-items:center;position:absolute;inset:0} #vSample section{position:relative!important;inset:auto!important;zoom:1!important;transition:none!important;pointer-events:none!important;transform-origin:center}";
  sample.id = "vSample";
  root.append(styles, sample);
  const title = gallery.querySelector("b"),
    detail = gallery.querySelector("span");
  const apply = gallery.querySelector(".vPlace"),
    sizes = gallery.querySelector(".vSizes");
  let source = null,
    zoom = 1,
    previewTimer = 0,
    hoverTimer = 0;
  const isLive = () => panel.open && !cardsPage.hidden && !document.hidden;
  function fit() {
    const node = sample.firstElementChild;
    if (!node || !source || !stage.clientWidth) return;
    const w = node.offsetWidth,
      h = node.offsetHeight;
    const ratio = Math.min(
      1,
      (stage.clientWidth - 18) / (w * 1.25),
      (stage.clientHeight - 18) / (h * 1.25),
    );
    node.style.transform = "scale(" + ratio * zoom + ")";
    detail.textContent =
      Math.round(w * zoom) + " × " + Math.round(h * zoom) + " px";
    const current = state.sizes[source.id] || 1;
    const tooBig =
      w * zoom > $("main").clientWidth + 1 ||
      h * zoom > $("main").clientHeight + 1;
    apply.disabled = tooBig || (!source.hidden && zoom === current);
    apply.textContent = tooBig
      ? "Too large"
      : source.hidden
        ? "Add widget"
        : current === zoom
          ? "On desktop"
          : "Apply size";
    for (const b of sizes.children)
      b.setAttribute("aria-pressed", Number(b.value) === zoom);
  }
  for (const [label, value] of [
    ["S", 0.75],
    ["M", 1],
    ["L", 1.25],
  ]) {
    const b = make(sizes, label, () => {
      const before = zoom;
      zoom = value;
      fit();
      if (before !== zoom)
        animateUI(
          sample,
          [{ scale: String(before / zoom) }, { scale: "1" }],
          220,
        );
    });
    b.value = value;
    b.setAttribute(
      "aria-label",
      ["Small", "Medium", "Large"][sizes.children.length - 1],
    );
  }
  function drawPreview() {
    clearTimeout(previewTimer);
    if (!isLive() || !source) return;
    if (source.hidden) {
      for (const entry of ticks)
        if (
          entry.el === source &&
          !entry.always &&
          source.dataset.kind !== "Slideshow"
        )
          entry.fn();
      for (const entry of visuals) if (entry.el === source) entry.fn();
    }
    const node = source.cloneNode(true);
    node.hidden = false;
    node.classList.remove("held", "shine");
    sample.className = document.body.className;
    sample.replaceChildren(node);
    const list = source.querySelectorAll("canvas");
    node.querySelectorAll("canvas").forEach((el, i) => {
      const ctx = el.getContext("2d");
      if (list[i].width && list[i].height) ctx.drawImage(list[i], 0, 0);
      if (source.hidden && source.id === "snow") {
        disk(ctx, 95, 71, 66, "#ceeaff3b");
        ctx.save();
        ctx.clip();
        for (let j = 0; j < 4; j++) {
          ctx.fillStyle = ["#a6d9fc", "#8baacc", "#446495", "#1f3554"][j];
          ctx.beginPath();
          ctx.moveTo(0, 150);
          for (let x = 0; x < 190; x++)
            ctx.lineTo(x, 76 + j * 13 + sin(0.056 * x + j) * 12);
          ctx.lineTo(190, 150);
          ctx.fill();
        }
        for (let j = 0; j < 80; j++)
          disk(
            ctx,
            95 + 62 * sin(j * 31.7) + 4 * sin(t + j),
            (j * 63.1 + t * 18) % 145,
            1 + (j % 3) * 0.45,
            "white",
          );
        ctx.restore();
      }
      if (source.hidden && source.id === "moon") {
        const phase =
          ((((Date.now() / 86400000 - 10962.76) / 29.53059) % 1) + 1) % 1;
        disk(ctx, 48, 48, 46, "#10192f");
        ctx.fillStyle = "#fff2ce";
        for (let y = -45; y <= 45; y++) {
          const r = Math.sqrt(2025 - y * y),
            lim = r * cos(phase * TAU);
          ctx.fillRect(48 + (phase < 0.5 ? lim : -r), 48 + y, r - lim, 1);
        }
        node.querySelector("span").textContent =
          Math.round(50 * (1 - cos(phase * TAU))) + "% illuminated";
      }
    });
    if (source.hidden && source.id === "world")
      node.querySelector("div").textContent = ["London", "Tokyo", "New York"]
        .map(
          (n, i) =>
            n +
            "  " +
            new Date().toLocaleTimeString("en-GB", {
              timeZone: ["Europe/London", "Asia/Tokyo", "America/New_York"][i],
              hour: "2-digit",
              minute: "2-digit",
            }),
        )
        .join("\n");
    fit();
    previewTimer = setTimeout(
      drawPreview,
      quiet() || state.paused || !list.length ? 1000 : 160,
    );
  }
  function preview(button) {
    clearTimeout(hoverTimer);
    const next = button ? widgets[labels.indexOf(button.textContent)] : null;
    gallery.hidden = !next;
    if (!next) {
      source = null;
      clearTimeout(previewTimer);
      sample.replaceChildren();
      return;
    }
    if (source !== next) {
      source = next;
      title.textContent = button.textContent;
      zoom = state.sizes[source.id] || 1;
      animateUI(
        sample,
        [
          { opacity: 0.3, translate: "0 4px" },
          { opacity: 1, translate: "0 0" },
        ],
        180,
      );
    }
    drawPreview();
  }
  function syncGallery() {
    clearTimeout(hoverTimer);
    clearTimeout(previewTimer);
    if (!isLive()) return;
    const visible = all("#toggles button:not([hidden])");
    preview(
      visible.find((b) => widgets[labels.indexOf(b.textContent)] === source) ||
        visible[0],
    );
  }
  for (const target of [cardsPage, panel])
    new MutationObserver(syncGallery).observe(target, {
      attributes: true,
      attributeFilter: ["hidden", "open"],
    });
  document.addEventListener("visibilitychange", syncGallery);
  new ResizeObserver(fit).observe(stage);
  $("#toggles").addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const b = e.target.closest("button");
    if (!b) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => preview(b), 110);
  });
  $("#toggles").addEventListener("pointerout", () => clearTimeout(hoverTimer));
  $("#toggles").addEventListener("focusin", (e) =>
    preview(e.target.closest("button")),
  );
  apply.onclick = () => {
    if (!source || apply.disabled) return;
    const el = source;
    remember();
    state.sizes[el.id] = zoom;
    state.hidden = state.hidden.filter((x) => x !== el.id);
    refresh();
    placeNew(el);
    save();
    fit();
    animateClip();
  };
  function filterCards() {
    let count = 0;
    for (const b of all("#toggles button")) {
      const name = b.textContent,
        category = groups.get(name) || "System";
      const shown =
        (filter.value === "All" ||
          filter.value === category ||
          (filter.value === "Visible" && b.classList.contains("active"))) &&
        name.toLowerCase().includes(search.value.toLowerCase().trim());
      b.hidden = !shown;
      b.setAttribute("aria-pressed", b.classList.contains("active"));
      if (shown) count++;
    }
    $("#toggles").classList.toggle("vEmpty", !count);
    syncGallery();
  }
  search.oninput = filter.onchange = filterCards;
  new MutationObserver(filterCards).observe($("#toggles"), { childList: true });
  function render(force = false) {
    if (document.hidden) return;
    for (const { el, fn, always } of ticks) if (always || !el.hidden) fn();
    if (force || (!state.paused && !blocked))
      for (const { el, fn } of visuals) if (!el.hidden) fn();
  }
  const obs = new MutationObserver(() => render(true));
  // Place new cards into open space, preserving manual positions.
  $("#toggles").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    placeNew(widgets[labels.indexOf(b.textContent)]);
  });
  function placeNew(el) {
    if (!el || el.hidden || state.positions[el.id]) return;
    const bounds = $("main").getBoundingClientRect(),
      r = el.getBoundingClientRect();
    const taken = widgets
      .filter((w) => !w.hidden && w !== el)
      .map((w) => w.getBoundingClientRect());
    const xs = [bounds.left, ...taken.map((w) => w.right + 12)],
      ys = [bounds.top, ...taken.map((w) => w.bottom + 12)];
    let location = null;
    for (const y of ys.sort((a, b) => a - b)) {
      for (const x of xs.sort((a, b) => a - b)) {
        if (
          x + r.width > bounds.right + 0.5 ||
          y + r.height > bounds.bottom + 0.5
        )
          continue;
        if (
          taken.every(
            (w) =>
              x + r.width + 8 <= w.left ||
              x >= w.right + 8 ||
              y + r.height + 8 <= w.top ||
              y >= w.bottom + 8,
          )
        ) {
          location = [
            (x - bounds.x) / Math.max(1, bounds.width - r.width),
            (y - bounds.y) / Math.max(1, bounds.height - r.height),
          ];
          break;
        }
      }
      if (location) break;
    }
    state.positions[el.id] = location || [0.5, 0.5];
    state.layerOrder[el.id] = ++z;
    layout();
    save();
  }
  for (const el of byId.values())
    obs.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  setInterval(() => {
    for (const { el, fn, always } of ticks)
      if (always || (!document.hidden && !el.hidden)) fn();
  }, 500);
  let pending = false;
  function schedule() {
    if (pending || !visuals.some(({ el }) => !el.hidden) || document.hidden)
      return;
    pending = true;
    setTimeout(
      () => {
        pending = false;
        if (!state.paused && !blocked && !galleryResting() && !document.hidden)
          for (const { el, fn } of visuals) if (!el.hidden) fn();
        schedule();
      },
      state.paused || blocked || galleryResting() ? 550 : Math.max(50, 1000 / limit()),
    );
  }
  document.addEventListener("visibilitychange", schedule);
  const watch = new MutationObserver(schedule);
  for (const { el } of visuals)
    watch.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  const guide = document.createElement("div");
  guide.className = "vGuides";
  guide.innerHTML = "<div></div><div></div>";
  $("main").append(guide);
  let moving = null;
  document.addEventListener("gotpointercapture", (e) => {
    if (e.target.matches("section")) moving = e.target;
  });
  document.addEventListener("pointermove", () => {
    if (!moving || !state.snap) return;
    const main = $("main").getBoundingClientRect(),
      r = moving.getBoundingClientRect(),
      center = [r.x + r.width / 2 - main.x, r.y + r.height / 2 - main.y];
    const candidates = [[main.width / 2, main.height / 2]];
    for (const w of widgets)
      if (!w.hidden && w !== moving) {
        const b = w.getBoundingClientRect();
        candidates.push([
          b.x + b.width / 2 - main.x,
          b.y + b.height / 2 - main.y,
        ]);
      }
    for (let i = 0; i < 2; i++) {
      const nearest = candidates
          .map((a) => a[i])
          .find((x) => Math.abs(center[i] - x) < 7),
        line = guide.children[i];
      line.hidden = nearest === undefined;
      if (!line.hidden) line.style[i ? "top" : "left"] = nearest + "px";
    }
    guide.hidden = false;
  });
  guide.hidden = true;
  document.addEventListener("lostpointercapture", () => {
    guide.hidden = true;
    moving = null;
  });
}
