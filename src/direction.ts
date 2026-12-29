import { homeLayout } from "./home-layout";
import "./direction.css";
const rad = Math.PI / 180;
function moon(now: number) {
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

const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function direction(menu: HTMLDialogElement, reduced: boolean) {
  const home = document.querySelector<HTMLElement>("#home")!;
  const nav = menu.querySelector("nav")!;
  const portal = document.createElement("div");
  portal.className = "portal-preview";
  portal.ariaHidden = "true";
  nav.append(portal);
  const images: Record<string, string> = {
    "#light": "/lens/still-water.webp",
    "#about": "/sardor-tree.webp",
    "#contact": "/lens/northbound.webp",
    "#home": "/ridge.webp",
  };
  let pending = 0,
    active = "";
  function preview(a: HTMLAnchorElement) {
    const href = a.getAttribute("href")!;
    if (active === href || !portal.clientWidth) return;
    active = href;
    clearTimeout(pending);
    const previous = portal.querySelector("img");
    portal.querySelector("iframe")?.remove();
    portal.querySelector("span")?.remove();
    const img = new Image();
    img.alt = "";
    img.src = images[href] || "/share" + href + ".jpg";
    function reveal() {
      if (active !== href || !menu.open) return;
      portal.querySelector("img")?.remove();
      portal.prepend(img);
      if (previous && !reduced)
        img.animate(
          [
            { opacity: 0.45, scale: 1.025 },
            { opacity: 1, scale: 1 },
          ],
          { duration: 260, easing: "ease-out" },
        );
    }
    if (previous) void img.decode().then(reveal, () => {});
    else reveal();
    const tag = document.createElement("span");
    tag.textContent = a.textContent;
    portal.append(tag);
    if (reduced) return;
    const dest =
      (
        {
          "#light": "/photography",
          "#contact": "",
          "#home": "",
          "#about": "",
        } as Record<string, string>
      )[href] ?? href;
    if (!dest) return;
    pending = window.setTimeout(() => {
      if (
        !menu.open ||
        innerWidth < 975 ||
        !portal.clientWidth ||
        document.documentElement.classList.contains("eco")
      )
        return;
      const scene = document.createElement("iframe");
      scene.title = "Preview";
      scene.inert = true;
      scene.tabIndex = -1;
      scene.style.scale = String(portal.clientWidth / 1120);
      scene.src = dest + "?mini=1";
      scene.onload = () => {
        if (scene.isConnected) scene.classList.add("visible");
      };
      portal.prepend(scene);
    }, 340);
  }
  const links = Array.from(nav.querySelectorAll("a"));
  new ResizeObserver(() => {
    const preview = portal.querySelector("iframe");
    if (preview) preview.style.scale = String(portal.clientWidth / 1120);
  }).observe(portal);
  for (const a of links) {
    a.addEventListener("pointerenter", () => preview(a));
    a.onfocus = () => preview(a);
    a.addEventListener("click", (e) => {
      if (
        reduced ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        !portal.clientWidth ||
        active !== a.getAttribute("href")
      )
        return;
      if (!a.hash) {
        portal.dataset.expand = a.href;
        return;
      }
      const r = portal.getBoundingClientRect();
      const still = portal
        .querySelector("img")
        ?.cloneNode() as HTMLImageElement;
      if (!still) return;
      still.className = "pass-frame";
      document.body.append(still);
      still.animate(
        [
          {
            clipPath:
              "inset(" +
              r.top +
              "px " +
              (innerWidth - r.right) +
              "px " +
              (innerHeight - r.bottom) +
              "px " +
              r.left +
              "px)",
          },
          { clipPath: "inset(0)", opacity: 0.85, offset: 0.62 },
          { clipPath: "inset(0)", opacity: 0 },
        ],
        { duration: 710, easing: "cubic-bezier(.23,.74,.24,1)" },
      ).onfinish = () => still.remove();
    });
  }
  new MutationObserver(() => {
    if (menu.open) {
      preview(links.find((a) => a.hasAttribute("aria-current")) ?? links[0]);
      return;
    }
    clearTimeout(pending);
    active = "";
    if (!portal.dataset.expand) portal.replaceChildren();
  }).observe(menu, { attributes: true, attributeFilter: ["open"] });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && menu.open) menu.close();
    delete portal.dataset.expand;
    if (!menu.open) portal.replaceChildren();
  });
  const rail = document.createElement("nav");
  rail.ariaLabel = "Journey";
  rail.className = "sun-track";
  const list = ["home", "light", "about", "explore", "contact"];
  const titles = [
    "Introduction",
    "Photography",
    "About",
    "Explore",
    "Contact",
  ];
  const chapters = list.map((id) => document.getElementById(id)!);
  const stops = chapters.map((node, i) => {
    const a = document.createElement("a");
    a.href = "#" + node.id;
    a.ariaLabel = titles[i];
    a.dataset.name = titles[i];
    rail.append(a);
    return a;
  });
  document.body.append(rail);

  let frame = 0;
  function draw() {
    frame = 0;
    const h = innerHeight;
    const layout = homeLayout();
    let n = 0;
    for (let i = 1; i < chapters.length; i++)
      if (layout.bounds.get(chapters[i].id)!.top < scrollY + h * 0.46) n = i;
    if (scrollY + innerHeight >= layout.height - 3)
      n = stops.length - 1;
    stops.forEach((a, i) => {
      if (a.hasAttribute("aria-current") === (i === n)) return;
      if (i === n) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
    const progress = clamp(
      scrollY / Math.max(1, layout.height - h),
    );
    rail.style.setProperty("--rise", progress * 100 + "%");
    if (reduced) return;

    home.style.setProperty("--travel", String(clamp(scrollY / h)));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  new ResizeObserver(schedule).observe(document.body);
  schedule();
  const m = moon(Date.now());
  const phase = document.createElement("span");
  phase.role = "img";
  phase.className = "lunar";
  phase.ariaLabel = "Moon " + m.light + "% illuminated";
  phase.title = phase.ariaLabel;
  const disc = document.createElement("canvas");
  disc.width = disc.height = 120;
  const c = disc.getContext("2d")!;
  c.fillStyle = "#fff0d0";
  for (let y = -59; y < 60; y++) {
    const r = Math.sqrt(3600 - y * y),
      span = (r * m.light) / 50;
    c.fillRect(m.waxing ? 60 + r - span : 60 - r, 60 + y, span, 1);
  }
  phase.append(disc);
  document.querySelector(".night-view")!.append(phase);
  const seasonal = new Date().getMonth();
  home.dataset.season = ["winter", "spring", "summer", "autumn"][
    Math.floor(((seasonal + 1) % 12) / 3)
  ];
  const clock = document.querySelector(".clock")!;
  if (window === top) {
    try {
      const last = Number(localStorage.getItem("last-sunrise"));
      if (last && Date.now() - last > 86400000) {
        const greeting = document.createElement("span");
        greeting.textContent = "Welcome back";
        greeting.className = "returning";
        clock.prepend(greeting);
        setTimeout(() => greeting.remove(), 4300);
      }
      localStorage.setItem("last-sunrise", String(Date.now()));
    } catch {}
  }
  if (reduced) return;
  const shooting = document.createElement("i");
  shooting.className = "sky-streak";
  document.querySelector(".night-view")!.append(shooting);
  new IntersectionObserver(
    ([e]) =>
      (shooting.style.animationPlayState = e.isIntersecting
        ? "running"
        : "paused"),
  ).observe(shooting);
  const inactivity = () => {
    if (
      !scrollY &&
      !document.hidden &&
      !document.querySelector("dialog[open],:focus-visible")
    )
      document.body.classList.add("idle-view");
  };
  let timer = window.setTimeout(inactivity, 60000);
  function wake() {
    document.body.classList.remove("idle-view");
    clearTimeout(timer);
    timer = window.setTimeout(inactivity, 60000);
  }
  for (const ev of [
    "pointermove",
    "pointerdown",
    "keydown",
    "scroll",
    "visibilitychange",
  ])
    window.addEventListener(ev, wake, { passive: true });
}
