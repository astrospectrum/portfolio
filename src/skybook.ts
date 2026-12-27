type Note = {
  id: string;
  name: string;
  message: string;
  date: string;
  reply?: string;
};
const rad = Math.PI / 180;
// J2000 right ascension (hours), declination (degrees). Bright asterisms only.
export const groups: Record<string, [string, number, number][]> = {
  "Big Dipper": [
    ["Alkaid", 13.792, 49.31],
    ["Mizar", 13.399, 54.93],
    ["Alioth", 12.9, 55.96],
    ["Megrez", 12.257, 57.03],
    ["Phecda", 11.897, 53.69],
    ["Merak", 11.031, 56.38],
    ["Dubhe", 11.062, 61.75],
  ],
  Cassiopeia: [
    ["Caph", 0.153, 59.15],
    ["Schedar", 0.675, 56.54],
    ["Navi", 0.945, 60.72],
    ["Ruchbah", 1.43, 60.24],
    ["Segin", 1.907, 63.67],
  ],
  "Summer Triangle": [
    ["Vega", 18.616, 38.78],
    ["Deneb", 20.69, 45.28],
    ["Altair", 19.846, 8.87],
  ],
  "Orion’s Belt": [
    ["Alnitak", 5.679, -1.94],
    ["Alnilam", 5.604, -1.2],
    ["Mintaka", 5.533, -0.3],
  ],
  "Winter Triangle": [
    ["Betelgeuse", 5.919, 7.41],
    ["Procyon", 7.655, 5.22],
    ["Sirius", 6.752, -16.72],
  ],
  "Little Dipper": [
    ["Polaris", 2.53, 89.26],
    ["Yildun", 17.537, 86.59],
    ["Epsilon UMi", 16.766, 82.04],
    ["Zeta UMi", 15.735, 77.79],
    ["Kochab", 14.845, 74.16],
    ["Pherkad", 15.345, 71.83],
    ["Eta UMi", 16.292, 75.75],
  ],
};
export function skyPoint(hour: number, dec: number, time: number) {
  // Local sidereal time and horizontal coordinates, Tashkent. USNO FAQ alt_az.
  const d = time / 86400000 - 10957.5,
    lat = 41.311 * rad;
  const a =
    (((280.46061837 + 360.98564736629 * d + 69.279) % 360) - hour * 15) * rad;
  const b = dec * rad;
  const alt = Math.asin(
    Math.sin(lat) * Math.sin(b) + Math.cos(lat) * Math.cos(b) * Math.cos(a),
  );
  const az = Math.atan2(
    -Math.sin(a),
    Math.tan(b) * Math.cos(lat) - Math.sin(lat) * Math.cos(a),
  );
  const radius = 46 * (1 - alt / (Math.PI / 2));
  return {
    x: 50 - radius * Math.sin(az),
    y: 50 - radius * Math.cos(az),
    alt: Math.round(alt / rad),
  };
}
export function moon(now: number) {
  const days = now / 86400000 - 10957.5;
  const anomaly = (134.963 + 13.064993 * days) * rad,
    elongation = (297.85 + 12.190749 * days) * rad;
  const angle =
    elongation +
    rad *
      (6.289 * Math.sin(anomaly) +
        1.274 * Math.sin(2 * elongation - anomaly) +
        0.658 * Math.sin(2 * elongation) -
        1.915 * Math.sin((357.53 + 0.9856 * days) * rad));
  return {
    light: Math.round(50 - 50 * Math.cos(angle)),
    waxing: Math.sin(angle) > 0,
  };
}
export function skybook(chime: (n: number) => void) {
  const sky = document.querySelector<HTMLElement>(".night-view")!;
  const strip = document.createElement("div");
  strip.className = "guest-sky";
  sky.append(strip);
  const tools = document.createElement("div");
  tools.className = "sky-tools";
  tools.innerHTML =
    '<button>✦ Guest stars</button><button>Sky map</button><a href="/guestbook">Leave a note</a>';
  sky.append(tools);
  const [read, map] = tools.querySelectorAll("button");
  const modal = document.createElement("dialog");
  modal.className = "observatory";
  modal.ariaLabel = "Tashkent observatory";
  modal.innerHTML =
    '<div class="sky-top"><button>Guest stars</button><button>Night sky</button><button>Orbits</button><button aria-label="Close observatory">×</button></div><div class="sky-body"></div>';
  document.body.append(modal);
  const tabs = modal.querySelectorAll("button"),
    page = modal.querySelector<HTMLElement>(".sky-body")!;
  let notes: Note[] = [],
    index = 0,
    mode = 0,
    offline = false,
    loading = true;
  function enter(i: number) {
    mode = i;
    page.replaceChildren();
    tabs.forEach((t, j) => {
      if (j < 3) t.ariaPressed = String(i === j);
    });
    if (!modal.open) modal.showModal();
  }
  function plot(target: HTMLElement, set: Note[]) {
    const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    lines.setAttribute("viewBox", "0 0 100 100");
    lines.setAttribute("preserveAspectRatio", "none");
    lines.ariaHidden = "true";
    const path = document.createElementNS(lines.namespaceURI!, "polyline");
    path.setAttribute("pathLength", "1");
    lines.append(path);
    target.replaceChildren(lines);
    const points: string[] = [];
    for (const [i, n] of set.entries()) {
      const pin = document.createElement("button");
      pin.className = "nova";
      pin.ariaLabel = "Read " + n.name + "’s guestbook note";
      const seed = parseInt(n.id.replace(/-/g, "").slice(0, 6), 16) || i + 1;
      const x = 9 + (82 * (i + 0.5)) / set.length,
        y = 49 + Math.sin(i * 2.42) * 23 + (seed % 19) - 9;
      pin.style.left = x + "%";
      pin.style.setProperty("--align", -x + "%");
      pin.style.top = y + "%";
      pin.style.animationDelay = -(seed % 7) + "s";
      points.push(x + "," + y);
      pin.onclick = () => {
        chime(i);
        guest(notes.indexOf(n));
      };
      pin.ariaPressed = String(target !== strip && notes[index] === n);
      target.append(pin);
    }
    path.setAttribute("points", points.join(" "));
  }
  function guest(i = 0) {
    enter(0);
    index = (i + notes.length) % Math.max(1, notes.length);
    page.innerHTML =
      '<div class="guest-chart"></div><article aria-live="polite"><small></small><blockquote></blockquote><p></p></article><div class="sky-nav"><button aria-label="Previous note">←</button><a href="/guestbook">Sign the guestbook</a><button aria-label="Next note">→</button></div>';
    const [prev, next] = page.querySelectorAll("button");
    const navigate = (dir: number) => {
      guest(index + dir);
      page
        .querySelectorAll<HTMLButtonElement>(".sky-nav button")
        [dir < 0 ? 0 : 1].focus({ preventScroll: true });
    };
    prev.onclick = () => navigate(-1);
    next.onclick = () => navigate(1);
    prev.disabled = next.disabled = notes.length < 2;
    const n = notes[index];
    if (n) {
      const count = innerWidth < 600 ? 4 : 6;
      const first = Math.floor(index / count) * count;
      plot(
        page.querySelector(".guest-chart")!,
        notes.slice(first, first + count),
      );
      page.querySelector("small")!.textContent =
        index +
        1 +
        " / " +
        notes.length +
        "   ·   " +
        n.name +
        "   ·   " +
        new Date(n.date).toLocaleDateString("en-GB");
      page.querySelector("blockquote")!.textContent = n.message;
      page.querySelector("p")!.textContent = n.reply
        ? "Sardor — " + n.reply
        : "";
    } else {
      page.querySelector(".guest-chart")!.textContent = "✦";
      page.querySelector("blockquote")!.textContent = loading
        ? "Finding stars…"
        : offline
          ? "The guestbook is offline."
          : "Be the first star in this sky.";
      page.querySelector("p")!.textContent =
        "Each approved guestbook note becomes a star.";
      if (offline) {
        const retry = document.createElement("button");
        retry.textContent = "Try again";
        retry.onclick = () => void load();
        page.append(retry);
      }
    }
  }
  function telescopeView() {
    enter(1);
    page.innerHTML =
      '<div id="instruments"></div><div id="installation"></div>';
    const deck = page.querySelector<HTMLElement>("#instruments")!,
      stage = page.querySelector<HTMLElement>("#installation")!;
    function control(label: string, action: () => void, parent = deck) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = action;
      parent.append(b);
      return b;
    }
    function link(parent: HTMLElement, label: string, href: string) {
      const a = document.createElement("a");
      a.textContent = label;
      a.href = href;
      parent.append(a);
      return a;
    }

    control("Back to sky", () => atlas());
    const map = document.createElement("div");
    map.className = "sky-scope";
    stage.append(map);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1350;
    map.append(canvas);
    const c = canvas.getContext("2d")!;
    const read = document.createElement("div");
    stage.append(read);
    const dt = document.createElement("p");
    read.append(dt);
    const detail = document.createElement("p");
    read.append(detail);
    const range = document.createElement("input");
    range.type = "range";
    range.min = "0";
    range.max = "24";
    range.value = "0";
    range.ariaLabel = "Hours ahead";
    read.append(range);
    let selected = "",
      zoom = 1,
      aim = [50, 50];
    function draw() {
      const now = Date.now() + Number(range.value) * 3600000;
      const m = moon(now);
      dt.textContent =
        new Date(now).toLocaleString("en-GB", {
          timeZone: "Asia/Tashkent",
          dateStyle: "medium",
          timeStyle: "short",
        }) +
        " · Moon ≈ " +
        m.light +
        "% lit";
      c.setTransform(13.5, 0, 0, 13.5, 0, 0);
      c.clearRect(0, 0, 100, 100);
      c.translate(50, 50);
      c.scale(zoom, zoom);
      c.translate(-aim[0], -aim[1]);
      c.lineWidth = 0.1;
      c.strokeStyle = "#ffecd149";
      for (const r of [15, 30, 46]) {
        c.beginPath();
        c.arc(50, 50, r, 0, Math.PI * 2);
        c.stroke();
      }
      c.textAlign = "center";
      c.fillStyle = "#ffc78a";
      c.font = "2px monospace";
      ["N", "E", "S", "W"].forEach((v, i) =>
        c.fillText(
          v,
          50 - 48 * Math.sin((i * Math.PI) / 2),
          50.8 - 48 * Math.cos((i * Math.PI) / 2),
        ),
      );
      const seen: string[] = [];
      for (const [name, stars] of Object.entries(groups)) {
        const focus = name === selected;
        c.strokeStyle = focus ? "#ffae69" : "#a8caff70";
        c.beginPath();
        let line = false;
        for (const [star, ra, dec] of stars) {
          const p = skyPoint(ra, dec, now);
          if (p.alt <= 0) {
            line = false;
            continue;
          }
          if (line) c.lineTo(p.x, p.y);
          else c.moveTo(p.x, p.y);
          line = true;
          c.fillStyle = focus ? "#ffbc7c" : "#fff";
          c.shadowColor = c.fillStyle;
          c.shadowBlur = 10;
          c.fillRect(p.x - 0.23, p.y - 0.23, 0.46, 0.46);
          c.shadowBlur = 0;
          if (focus) {
            seen.push(star + " " + p.alt + "°");
            c.font = 1.45 / zoom + "px monospace";
            c.fillText(star, p.x, p.y - 1 / zoom);
          }
        }
        c.stroke();
      }
      detail.textContent = selected
        ? seen.join(" · ") ||
          "Below the horizon at this hour. Move the time slider."
        : "Choose a pattern or tap the chart to magnify it. The slider looks up to 24 hours ahead.";
    }
    for (const name of Object.keys(groups)) {
      const b = control(name, () => {
        selected = selected === name ? "" : name;
        for (const t of deck.querySelectorAll("button"))
          t.ariaPressed = String(t === b && !!selected);
        zoom = 1;
        aim = [50, 50];
        draw();
      });
    }
    const magnify = control("Telescope ×3", () => focusAt(50, 50), read);
    function focusAt(x: number, y: number) {
      zoom = zoom === 1 ? 3 : 1;
      aim = zoom === 1 ? [50, 50] : [x, y];
      magnify.textContent = zoom === 1 ? "Telescope ×3" : "Full sky";
      draw();
    }
    canvas.onclick = (e) => {
      const r = canvas.getBoundingClientRect();
      focusAt(
        ((e.clientX - r.left) * 100) / r.width,
        ((e.clientY - r.top) * 100) / r.height,
      );
    };
    range.oninput = draw;
    draw();

    link(read, "Explore the solar system ↗", "/lab#solar-atlas");
  }
  function atlas(group = "") {
    enter(1);
    const now = Date.now(),
      m = moon(now);
    page.innerHTML =
      '<div class="sky-disc"><canvas width="840" height="840"></canvas></div><div class="sky-legend"><h2>Tashkent</h2><small></small><p></p><div></div><p class="star-names"></p></div>';
    const c = page.querySelector("canvas")!.getContext("2d")!;
    c.scale(8.4, 8.4);
    const legend = page.querySelector(".sky-legend")!;
    const moonCanvas = document.createElement("canvas");
    moonCanvas.width = moonCanvas.height = 120;
    moonCanvas.ariaHidden = "true";
    moonCanvas.className = "moon-phase";
    const disk = moonCanvas.getContext("2d")!;
    disk.fillStyle = "#333b52";
    disk.beginPath();
    disk.arc(60, 60, 59, 0, Math.PI * 2);
    disk.fill();
    disk.fillStyle = "#fff0cd";
    for (let y = -59; y < 59; y++) {
      const radius = Math.sqrt(59 * 59 - y * y);
      const span = (radius * m.light) / 50;
      disk.fillRect(
        m.waxing ? 60 + radius - span : 60 - radius,
        60 + y,
        span,
        1,
      );
    }
    const telescope = document.createElement("button");
    telescope.onclick = telescopeView;
    telescope.ariaLabel = "Open telescope";
    telescope.append(moonCanvas, "Telescope ×3");
    legend.prepend(telescope);
    legend.querySelector("small")!.textContent =
      new Date(now).toLocaleTimeString("en-GB", {
        timeZone: "Asia/Tashkent",
        hour: "2-digit",
        minute: "2-digit",
      }) +
      " · " +
      (m.light === 100
        ? "Full moon"
        : m.light === 0
          ? "New moon"
          : m.waxing
            ? "Waxing"
            : "Waning") +
      " · ≈" +
      m.light +
      "% lit";
    legend.querySelector("p")!.textContent =
      "Looking up from Tashkent. Select a pattern to identify its stars above the horizon.";
    c.strokeStyle = "#ffffff26";
    c.lineWidth = 0.19;
    for (const r of [15, 30, 46]) {
      c.beginPath();
      c.arc(50, 50, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.font = "3px monospace";
    c.fillStyle = "#ffcf99";
    c.textAlign = "center";
    ["N", "E", "S", "W"].forEach((t, i) =>
      c.fillText(
        t,
        50 - 48 * Math.sin((i * Math.PI) / 2),
        51 - 48 * Math.cos((i * Math.PI) / 2),
      ),
    );
    const names: string[] = [];
    for (const [label, stars] of Object.entries(groups)) {
      const set = stars.map(([name, ra, dec]) => ({
        ...skyPoint(ra, dec, now),
        name,
      }));
      if (!set.some((p) => p.alt > 0)) continue;
      const b = document.createElement("button");
      b.textContent = label;
      b.ariaPressed = String(group === label);
      b.onclick = () => atlas(group === label ? "" : label);
      legend.querySelector("div")!.append(b);
      c.strokeStyle = group === label ? "#ff9c58" : "#9dc8ff73";
      c.lineWidth = group === label ? 0.4 : 0.21;
      let connect = false;
      c.beginPath();
      for (const p of set) {
        if (p.alt <= 0) {
          connect = false;
          continue;
        }
        if (connect) c.lineTo(p.x, p.y);
        else c.moveTo(p.x, p.y);
        connect = true;
      }
      if (label.includes("Triangle") && set.every((p) => p.alt > 0))
        c.closePath();
      if (label.includes("Dipper") && set.slice(3).every((p) => p.alt > 0))
        c.lineTo(set[3].x, set[3].y);
      c.stroke();
      for (const p of set)
        if (p.alt > 0) {
          c.fillStyle = group === label ? "#ffd3a3" : "#fff";
          c.beginPath();
          c.arc(p.x, p.y, group === label ? 1.1 : 0.55, 0, Math.PI * 2);
          c.fill();
          if (group === label) names.push(p.name + " " + p.alt + "°");
        }
    }
    legend.querySelector(".star-names")!.textContent = names.join(" · ");
  }
  function orbit() {
    enter(2);
    page.innerHTML =
      '<div class="solar-model"><b></b></div><div class="sky-legend"><small>Solar system · schematic</small><h2></h2><p></p><div></div><a href="/lab#solar-atlas">Open the full atlas ↗</a></div>';
    const system = page.querySelector(".solar-model")!;
    const planets = [
      "Mercury",
      "Venus",
      "Earth",
      "Mars",
      "Jupiter",
      "Saturn",
      "Uranus",
      "Neptune",
    ];
    planets.forEach((name, i) => {
      const ring = document.createElement("span"),
        planet = document.createElement("i"),
        b = document.createElement("button");
      system.append(ring);
      ring.append(planet);
      ring.style.width = 15 + i * 11 + "%";
      ring.style.rotate = i * 137 + "deg";
      ring.style.animationDuration = 16 + i * 7 + "s";
      planet.style.background = [
        "#beb3a7",
        "#e7bd78",
        "#6abfff",
        "#ff8262",
        "#e7c19b",
        "#e9dbb2",
        "#78ded9",
        "#669af3",
      ][i];
      planet.style.width = (i === 4 ? 4 : i > 3 ? 3 : 2) + "cqi";
      b.textContent = name;
      page.querySelector(".sky-legend div")!.append(b);
      planet.onclick = b.onclick = () => {
        page.querySelector("h2")!.textContent = name;
        page.querySelector("p")!.textContent =
          "Year length · about " +
          [
            "88 days",
            "225 days",
            "365 days",
            "687 days",
            "12 Earth years",
            "29 Earth years",
            "84 Earth years",
            "165 Earth years",
          ][i];
        system
          .querySelectorAll("span")
          .forEach((n) => n.classList.toggle("selected", n === ring));
        page
          .querySelectorAll("button")
          .forEach((n) => (n.ariaPressed = String(n === b)));
      };
      if (i === 2) b.click();
    });
  }
  tabs[0].onclick = read.onclick = () => guest(index);
  tabs[1].onclick = map.onclick = () => atlas();
  tabs[2].onclick = orbit;
  tabs[3].onclick = () => modal.close();
  function openSky() {
    if (location.hash === "#sky") {
      telescopeView();
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search + "#contact",
      );
    }
  }
  window.addEventListener("hashchange", openSky);
  openSky();
  modal.onkeydown = (e) => {
    if (
      mode === 0 &&
      notes.length &&
      (e.key === "ArrowRight" || e.key === "ArrowLeft")
    )
      guest(index + (e.key === "ArrowRight" ? 1 : -1));
  };
  async function load() {
    loading = true;
    offline = false;
    try {
      const res = await fetch("/api/guestbook?sky=1", {
        cache: "no-store",
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) throw Error();
      const rows: Note[] = await res.json();
      notes = rows.filter(
        (t) =>
          typeof t.name === "string" &&
          typeof t.id === "string" &&
          typeof t.message === "string",
      );
    } catch {
      notes = [];
      offline = true;
    }
    loading = false;
    read.textContent =
      "✦ Guest stars" + (notes.length ? " · " + notes.length : "");
    plot(strip, notes.slice(0, innerWidth < 680 ? 4 : 6));
    if (modal.open && mode === 0) guest(index);
  }
  new ResizeObserver(() =>
    plot(strip, notes.slice(0, innerWidth < 680 ? 4 : 6)),
  ).observe(strip);
  const observer = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        observer.disconnect();
        void load();
      }
    },
    { rootMargin: "560px" },
  );
  observer.observe(sky);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) void load();
  });
  return orbit;
}
