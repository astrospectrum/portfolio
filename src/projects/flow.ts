import { reduced } from "../preferences";
import type { CaseStudy, Step } from "./cases";

const paths: Record<string, string[]> = {
  astrospectrum: [
    "M12 16V3m-5 5 5-5 5 5M3 14v6h18v-6",
    "M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0",
    "M3 4h18v16H3zM7 12l3 3 7-7",
    "M3 4h18v16H3zM3 17l6-6 6 6 3-3 3 3M16 8h.1",
  ],
  "astro-meet": [
    "M3 4h18v16H3zM3 9h18M7 6.5h.1",
    "M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6",
    "M3 8h18l-5-5M21 16H3l5 5",
    "M3 6h12v12H3zM15 10l6-4v12l-6-4",
  ],
  lab: [
    "M5 3l15 9-8 1-4 7z",
    "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 6v6l4 2",
    "M3 18h6v-6h6V6h6",
    "M2 4h20v14H2zM8 21h8",
  ],
  shelf: [
    "M3 4v16m5-16v16m5-16v16m3-15 5 14",
    "M8 6l-6 6 6 6m8-12 6 6-6 6",
    "M4 3h16v7H4zM4 14h16v7H4zM7 6.5h1M7 17.5h1",
    "M3 4h18v16H3zM7 9h10M7 13h6",
  ],
};
export function diagram(panel: HTMLElement) {
  const nodes = panel.querySelector<HTMLElement>(".nodes")!;
  const svg = panel.querySelector<SVGSVGElement>("svg")!;
  const run = panel.querySelector<HTMLButtonElement>(".run")!;
  const branch = panel.querySelector<HTMLButtonElement>(".branch")!;
  const title = panel.querySelector("h3")!;
  const caption = panel.querySelector(".readout strong")!;
  const detail = panel.querySelector("p")!;
  let study: CaseStudy,
    steps: Step[],
    active = 0,
    timer = 0;
  const buttons = Array.from({ length: 4 }, (_, i) => {
    const button = document.createElement("button");
    button.innerHTML =
      "<small>0" +
      (i + 1) +
      '</small><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><span></span>';
    button.onclick = () => {
      stop();
      select(i);
    };
    nodes.append(button);
    return button;
  });
  let visible = false;
  function connect() {
    if (!visible) return;
    const rect = svg.getBoundingClientRect();
    const points = buttons.map((b) => {
      const box = b.getBoundingClientRect();
      return {
        x: box.left - rect.left + box.width / 2,
        y: box.top - rect.top + box.height / 2,
        w: box.width,
        h: box.height,
      };
    });
    svg.innerHTML = points
      .slice(1)
      .map((end, i) => {
        const start = points[i],
          dx = Math.sign(end.x - start.x),
          dy = Math.sign(end.y - start.y);
        const path = `M${start.x + (dx * start.w) / 2} ${start.y + (dy * start.h) / 2} L${end.x - (dx * end.w) / 2} ${end.y - (dy * end.h) / 2}`;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return `<g><path d="${path}"/><path class="pulse" pathLength="100" d="${path}"/><path class="direction" transform="translate(${(start.x + end.x) / 2} ${(start.y + end.y) / 2}) rotate(${angle})" d="M-3 -5L2 0-3 5"/></g>`;
      })
      .join("");
    trace();
  }
  function trace() {
    Array.from(svg.children).forEach((g, i) =>
      g.classList.toggle("lit", i < active),
    );
  }
  function select(index: number) {
    active = index;
    if (!timer) run.textContent = active === 3 ? "↻ Replay" : "▶ Run flow";
    buttons.forEach((b, i) => {
      b.setAttribute("aria-pressed", String(i === index));
      b.classList.toggle("passed", i < index);
    });
    trace();
    caption.textContent = "0" + (active + 1) + " / 04 — " + steps[index][0];
    detail.textContent = steps[index][1];
    if (!reduced)
      detail.animate(
        [
          { opacity: 0, translate: "0 6px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 260 },
      );
  }
  function choose(alternate: boolean) {
    stop();
    steps = alternate
      ? [...study.steps.slice(0, 2), ...study.alternate]
      : study.steps;
    branch.setAttribute("aria-pressed", String(alternate));
    branch.textContent = study.toggle[+alternate];
    buttons.forEach(
      (b, i) => (b.querySelector("span")!.textContent = steps[i][0]),
    );
    select(0);
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    run.textContent = active === 3 ? "↻ Replay" : "▶ Run flow";
  }
  function play() {
    if (active === 3) select(0);
    run.textContent = "Ⅱ Pause";
    timer = window.setInterval(() => {
      select(active + 1);
      if (active === 3) stop();
    }, 2900);
  }
  run.onclick = () => (timer ? stop() : play());
  branch.onclick = () => {
    choose(branch.getAttribute("aria-pressed") !== "true");
    select(2);
    if (!reduced) play();
  };
  new ResizeObserver(connect).observe(nodes);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) stop();
    else connect();
    panel.classList.toggle("visible", entry.isIntersecting);
  }).observe(panel);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  return (data: CaseStudy) => {
    study = data;
    title.textContent = data.flow;
    buttons.forEach((b, i) =>
      b.querySelector("path")!.setAttribute("d", paths[data.id][i]),
    );
    choose(false);
    if (visible) requestAnimationFrame(connect);
  };
}
