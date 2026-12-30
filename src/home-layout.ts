// All scroll consumers share document coordinates. A scroll changes the
// viewport offset, not the distance between sections.
const sections = Array.from(
  document.querySelectorAll<HTMLElement>("#home, .chapter, #selected-work, .lens-track"),
);
function measure() {
  const y = scrollY;
  const bounds = new Map<string, { top: number; height: number }>();
  for (const section of sections) {
    const { top, height } = section.getBoundingClientRect();
    bounds.set(section.id, { top: top + y, height });
  }
  return { bounds, height: document.documentElement.scrollHeight };
}
let cached: ReturnType<typeof measure> | undefined;
export function homeLayout() {
  return (cached ??= measure());
}
export function invalidateHomeLayout() {
  cached = undefined;
}
const observer = new ResizeObserver(invalidateHomeLayout);
for (const section of [document.body, ...sections]) observer.observe(section);
window.addEventListener("resize", invalidateHomeLayout);
window.addEventListener("pageshow", invalidateHomeLayout);
