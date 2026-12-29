import { reduced } from "./preferences";
export const sky = { cloud: 0.18, veil: 0, wind: 0.4, wet: 0 };
type Report = {
  weather_code: number;
  wind_speed_10m: number;
  cloud_cover: number;
};
const labels = ["Clear", "Clouds", "Fog", "Rain", "Snow"];
export function atmosphere(home: HTMLElement) {
  let weather: Report | undefined,
    stamp = 0,
    mode = 0;
  try {
    const cached = JSON.parse(localStorage.getItem("tashkent-sky") || "null");
    if (cached && Date.now() - cached.stamp < 1800000) {
      weather = cached.weather;
      stamp = cached.stamp;
    }
  } catch {}
  function apply() {
    const w = weather;
    const code = w?.weather_code ?? 0;
    if ([71, 73, 75, 77, 85, 86].includes(code)) mode = 4;
    else if (code >= 51) mode = 3;
    else if (code >= 45) mode = 2;
    else if (code >= 2) mode = 1;
    else mode = 0;
    sky.cloud = w ? w.cloud_cover / 100 : 0.15;
    sky.wind = w ? Math.min(1, w.wind_speed_10m / 35) : 0.45;
    sky.veil = [0, 0.07, 0.46, 0.2, 0.21][mode];
    sky.wet = mode >= 3 ? 1 : 0;
    home.dataset.weather = labels[mode];
    home.dispatchEvent(new Event("weatherchange"));
  }
  let busy = false;
  async function refresh() {
    if (busy || document.hidden || Date.now() - stamp < 900000) return;
    busy = true;
    try {
      const res = await fetch(
        "https://api.open-meteo.com/v1/forecast?latitude=41.311&longitude=69.279&current=weather_code,wind_speed_10m,cloud_cover",
        { signal: AbortSignal.timeout(5500) },
      );
      if (!res.ok) throw Error();
      const w = (await res.json()).current;
      if (![w.weather_code, w.wind_speed_10m, w.cloud_cover].every(Number.isFinite))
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
  if (document.readyState === "complete") void refresh();
  else window.addEventListener("load", refresh, { once: true });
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
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    canvas.width = Math.round(width);
    canvas.height = Math.round(height);
  }).observe(canvas);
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
    if (mode < 3 && document.body.dataset.light === "night") {
      c?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    frame = requestAnimationFrame(draw);
    if (now - last < 32 || !c) return;
    last = now;
    const t = now / 1000,
      w = canvas.width,
      h = canvas.height;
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
  home.addEventListener("weatherchange", resume);
  new MutationObserver(resume).observe(document.body, { attributeFilter: ["data-light"] });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(home);
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("close", resume, true);
  window.addEventListener("secret-resume", resume);
}
