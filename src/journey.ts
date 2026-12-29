import { canWarm } from "./performance";
import { limited, reduced } from "./preferences";
const routes = [
  "/photography/rooms",
  "/",
  "/photography",
  "/projects",
  "/lab",
  "/shelf",
  "/art",
  "/os",
  "/map",
  "/uses",
  "/guestbook",
  "/credentials",
  "/contact",
];
const path =
  location.pathname.replace(/\/$/, "").replace(/^\/shelf\/.+$/, "/shelf") ||
  "/";
export type Stamp = "lab" | "photo" | "places" | "night";
type Book = Record<Stamp, string[]> & { since: number };
export function passport(): Book {
  try {
    const raw = localStorage.getItem("visitor-book");
    if (raw) return JSON.parse(raw);
  } catch {}
  return { places: [], photo: [], lab: [], night: [], since: Date.now() };
}
export function collect(kind: Stamp, id: string) {
  try {
    if (!localStorage.getItem("visitor-book")) return;
    const book = passport();
    if (!book[kind].includes(id)) book[kind].push(id);
    localStorage.setItem("visitor-book", JSON.stringify(book));
  } catch {}
}
export function journey() {
  if (path.startsWith("/admin")) return;
  if (!reduced) {
    for (const type of ["pointerover", "focusin"])
      document.addEventListener(type, (e) => {
        const a = (e.target as Element)?.closest<HTMLElement>(
          ".field-links a,.hero-links a,.extras a,.next a",
        );
        if (!a) return;
        const r = a.getBoundingClientRect();
        a.style.setProperty(
          "--edge",
          e instanceof PointerEvent && e.clientX > r.left + r.width / 2
            ? "right"
            : "left",
        );
      });
  }
  function visit() {
    if (routes.includes(path)) collect("places", path);
    const hour = new Date().getHours();
    if (hour >= 22 || hour < 5) collect("night", "owl");
  }
  try {
    document.documentElement.classList.toggle(
      "copper",
      localStorage.getItem("passport-copper") === "true",
    );
  } catch {}
  visit();
  window.addEventListener("stamp", (e) => {
    const [kind, id] = (e as CustomEvent<[Stamp, string]>).detail;
    collect(kind, id);
  });
  document
    .querySelectorAll("[data-passport]")
    .forEach((b) =>
      b.addEventListener(
        "click",
        () =>
          void import("./passport").then((m) =>
            m.showBook(routes.length, visit),
          ),
      ),
    );
  const prefetched = new Set<string>();
  const assets = new Set(
    Array.from(
      document.querySelectorAll<HTMLLinkElement | HTMLScriptElement>(
        "link[href],script[src]",
      ),
      (el) => (el instanceof HTMLLinkElement ? el.href : el.src),
    ),
  );
  let manifest: Promise<Record<string, string[]>> | undefined;
  function hint(url: string, as: string) {
    const tag = document.createElement("link");
    tag.rel = "prefetch";
    tag.as = as;
    if (as !== "document") tag.crossOrigin = "anonymous";
    tag.fetchPriority = "low";
    tag.href = url;
    document.head.append(tag);
  }
  let timer = 0;
  if (!limited && window === top)
    for (const type of ["pointerover", "focusin", "pointerdown"])
      document.addEventListener(
        type,
        (e) => {
          const link = (e.target as Element)?.closest<HTMLAnchorElement>(
            "a[href]",
          );
          if (
            !link ||
            link.origin !== location.origin ||
            link.hasAttribute("download") ||
            link.target ||
            link.search ||
            !canWarm()
          )
            return;
          const destination = link.pathname.replace(/\/$/, "") || "/";
          if (
            !routes.includes(destination) ||
            path === destination ||
            prefetched.has(destination) ||
            prefetched.size >= 4
          )
            return;
          clearTimeout(timer);
          const warm = () => {
            if (!canWarm() || prefetched.has(destination)) return;
            prefetched.add(destination);
            hint(destination, "document");
            if (!import.meta.env.PROD) return;
            manifest ??= fetch("/route-assets.json")
              .then((r) => (r.ok ? r.json() : {}))
              .catch(() => ({}));
            void manifest.then((map) => {
              if (!canWarm()) return;
              for (const file of map[destination] || []) {
                const url = new URL(file, location.origin);
                if (
                  url.origin !== location.origin ||
                  !url.pathname.startsWith("/assets/") ||
                  assets.has(url.href)
                )
                  continue;
                assets.add(url.href);
                hint(url.href, file.endsWith(".css") ? "style" : "script");
              }
            });
          };
          if (type === "pointerdown") warm();
          else
            timer = window.setTimeout(() => {
              if (link.matches(":hover,:focus")) warm();
            }, 110);
        },
        { passive: true },
      );
  window.addEventListener("pagehide", () => clearTimeout(timer));
  if (!document.querySelector(".proofs-grid") && !location.hash) {
    const pos = history.state?.savedY;
    if (
      pos > 0 &&
      (
        performance.getEntriesByType(
          "navigation",
        )[0] as PerformanceNavigationTiming
      )?.type === "back_forward"
    ) {
      const observer = new ResizeObserver(() => {
        scrollTo({ top: pos, behavior: "instant" });
        if (Math.abs(scrollY - pos) < 3) observer.disconnect();
      });
      observer.observe(document.body);
      setTimeout(() => observer.disconnect(), 1700);
      for (const t of ["wheel", "pointerdown", "keydown", "touchstart"])
        window.addEventListener(t, () => observer.disconnect(), { once: true });
    }
  }
  window.addEventListener("pagehide", () => {
    try {
      history.replaceState({ ...history.state, savedY: scrollY }, "");
    } catch {}
  });
  let lcp = 0,
    shift = 0,
    worst = 0;
  const observers: PerformanceObserver[] = [];
  if (typeof PerformanceObserver !== "undefined") {
    for (const type of ["largest-contentful-paint", "layout-shift", "event"]) {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (type === "largest-contentful-paint")
            lcp = Math.round(entry.startTime);
          if (type === "event") worst = Math.max(worst, entry.duration);
          if (type === "layout-shift") {
            const layout = entry as PerformanceEntry & {
              hadRecentInput: boolean;
              value: number;
            };
            if (!layout.hadRecentInput) shift += layout.value;
          }
        }
      });
      observer.observe({ type, buffered: true });
      observers.push(observer);
    }
  }
  function done() {
    observers.forEach((o) => o.disconnect());
  }
  window.addEventListener("pagehide", done, { once: true });
  // Sample a few seconds per navigation, with no permanent animation loop.
  let count = 0,
    slow = 0,
    start = 0,
    last = 0;
  function sample(now: number) {
    if (document.hidden) return done();
    if (!start) start = last = now;
    if (now - last > 45) slow++;
    last = now;
    count++;
    if (now - start < 4000) {
      requestAnimationFrame(sample);
      return;
    }
    done();
    const fps = Math.round(((count - 1) * 1000) / (now - start));
    const eco = limited || (!reduced && slow > count * 0.5 && fps < 23);
    if (eco) document.documentElement.classList.add("eco");
    try {
      if (routes.includes(path))
        sessionStorage.setItem(
          "frame-log-" + path,
          JSON.stringify({
            fps,
            lcp,
            shift: Number(shift.toFixed(3)),
            worst,
            slow,
            eco,
            load: Math.round(
              (
                performance.getEntriesByType(
                  "navigation",
                )[0] as PerformanceNavigationTiming
              ).domContentLoadedEventEnd,
            ),
          }),
        );
    } catch {}
  }
  window.addEventListener("load", () => requestAnimationFrame(sample), {
    once: true,
  });
}
