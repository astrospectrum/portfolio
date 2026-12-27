import { reduced } from "./preferences";
export const sky = { cloud: 0.18, veil: 0, wind: 0.4, wet: 0 };
type Report = {
  temperature_2m: number;
  weather_code: number;
  wind_speed_10m: number;
  cloud_cover: number;
};
const labels = ["Clear", "Clouds", "Fog", "Rain", "Snow"];
export function atmosphere(home: HTMLElement) {
  const control = document.createElement("label");
  control.className = "light-dial weather-dial";
  control.innerHTML =
    '<span aria-hidden="true">☁</span><select aria-label="Tashkent weather"><option value="auto">Local sky</option>' +
    labels.map((v) => "<option>" + v + "</option>").join("") +
    "</select>";
  const select = control.querySelector("select")!;
  home.querySelector(".controls")!.prepend(control);
  const credit = document.createElement("a");
  credit.href = "https://open-meteo.com/";
  credit.textContent = "Weather by Open-Meteo ↗";
  credit.target = "_blank";
  credit.rel = "noopener";
  credit.className="weather-credit";
  document.querySelector(".field-links")?.append(credit);
  let weather: Report | undefined,
    stamp = 0,
    mode = 0;
  try {
    const saved = localStorage.getItem("sky-choice");
    if (saved && labels.includes(saved)) select.value = saved;
    const cached = JSON.parse(localStorage.getItem("tashkent-sky") || "null");
    if (cached && Date.now() - cached.stamp < 1800000) {
      weather = cached.weather;
      stamp = cached.stamp;
    }
  } catch {}
  function apply() {
    const live = select.value === "auto",
      w = live ? weather : undefined,
      code = w?.weather_code ?? 0;
    mode = live
      ? [71, 73, 75, 77, 85, 86].includes(code)
        ? 4
        : code >= 51
          ? 3
          : code >= 45
            ? 2
            : code >= 2
              ? 1
              : 0
      : labels.indexOf(select.value);
    sky.cloud = w ? w.cloud_cover / 100 : mode ? 0.85 : 0.15;
    sky.wind = w ? Math.min(1, w.wind_speed_10m / 35) : 0.45;
    sky.veil = [0, 0.07, 0.46, 0.2, 0.21][mode];
    sky.wet = mode >= 3 ? 1 : 0;
    control.querySelector("span")!.textContent = ["☼", "☁", "≋", "☂", "❄"][
      mode
    ];
    select.options[0].text = weather
      ? Math.round(weather.temperature_2m) + "°C"
      : "Local sky";
    control.title = live
      ? weather
        ? "Tashkent · " + labels[mode] + " · Open-Meteo"
        : "Tashkent · offline sky"
      : "Preview · " + labels[mode];
    select.ariaLabel = "Tashkent weather · " + control.title;
    home.dataset.weather = labels[mode];
  }
  let pointed = false;
  select.onpointerdown = () => (pointed = true);
  select.onkeydown = () => (pointed = false);
  select.onchange = () => {
    if (pointed) select.blur();
    apply();
    try {
      localStorage.setItem("sky-choice", select.value);
    } catch {}
    if (select.value === "auto") void refresh();
  };
  let busy = false;
  async function refresh() {
    if (
      busy ||
      select.value !== "auto" ||
      document.hidden ||
      Date.now() - stamp < 900000
    )
      return;
    busy = true;
    try {
      const res = await fetch(
        "https://api.open-meteo.com/v1/forecast?latitude=41.311&longitude=69.279&current=temperature_2m,weather_code,wind_speed_10m,cloud_cover",
        { signal: AbortSignal.timeout(5500) },
      );
      if (!res.ok) throw Error();
      const w = (await res.json()).current;
      if (
        ![
          w.temperature_2m,
          w.weather_code,
          w.wind_speed_10m,
          w.cloud_cover,
        ].every(Number.isFinite)
      )
        throw Error();
      weather = w;
      stamp = Date.now();
      localStorage.setItem("tashkent-sky", JSON.stringify({ stamp, weather }));
    } catch {
      if (Date.now() - stamp > 1800000) weather = undefined;
    } finally {
      busy = false;
      apply();
    }
  }
  apply();
  void refresh();
  setInterval(refresh, 900000);
  document.addEventListener("visibilitychange", refresh);
  const heading = home.querySelector("h1")!;
  if (reduced) return;
  heading.onpointermove = (e) => {
    const r = heading.getBoundingClientRect();
    heading.style.setProperty(
      "--beam",
      e.clientX - r.left + "px " + (e.clientY - r.top) + "px",
    );
  };
  heading.onpointerleave = () => heading.style.removeProperty("--beam");
  const canvas = document.createElement("canvas");
  canvas.className = "airborne";
  canvas.ariaHidden = "true";
  home.prepend(canvas);
  const c = canvas.getContext("2d");
  if (!c) return;
  const drops = Array.from({ length: 380 }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
  ]);
  let visible = false,
    frame = 0,
    last = -100;
  function draw(now: number) {
    frame = 0;
    if (
      !visible ||
      !!document.querySelector("dialog:modal") ||
      document.hidden ||
      document.documentElement.classList.contains("eco")
    )
      return;
    frame = requestAnimationFrame(draw);
    if (now - last < 32 || !c) return;
    last = now;
    const t = now / 1000,
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.clearRect(0, 0, w, h);
    if (mode >= 3) {
      const rain = mode === 3;
      c.strokeStyle = rain ? "#d4e7ff66" : "#ffffffb3";
      c.beginPath();
      for (const [x, y, z] of drops) {
        const u =
          ((x +
            t * 0.046 * sky.wind +
            (!rain ? 0.017 * Math.sin(2 * t + y * 52) : 0) +
            1) %
            1) *
          w;
        const v = ((y + t * (0.5 + z) * (rain ? 0.83 : 0.084)) % 1) * h;
        c.moveTo(u, v);
        c.lineTo(
          u + (rain ? sky.wind * z * 4 : 1),
          v + (rain ? z * 15 : 2 * z),
        );
      }
      c.stroke();
    } else if (document.body.dataset.light !== "night") {
      c.strokeStyle = "#1c1714a8";
      c.lineWidth = 1.15;
      for (let i = 0; i < 7; i++) {
        const x = w * (1.22 - (t % 58) / 29) + i * 15,
          y =
            h * (0.19 + 0.029 * Math.sin(t * 0.35 + i * 0.43)) +
            Math.abs(3 - i) * 4;
        const wing = 3.7 * Math.sin(8 * t + i);
        c.beginPath();
        c.moveTo(x - 5, y + wing);
        c.quadraticCurveTo(x - 2, y - 2, x, y);
        c.quadraticCurveTo(x + 2, y - 2, x + 5, y + wing);
        c.stroke();
      }
    }
  }
  function resume() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(home);
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("close", resume, true);
  window.addEventListener("secret-resume", resume);
}
