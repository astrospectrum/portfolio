const key = "portfolio-lite";
export let lite = false;
try {
  lite = localStorage.getItem(key) === "on";
} catch {}
document.documentElement.classList.toggle("lite", lite);
for (const button of document.querySelectorAll<HTMLButtonElement>(
  "[data-lite]",
)) {
  button.setAttribute("aria-pressed", String(lite));
  button.textContent = lite ? "Lite mode on" : "Lite mode off";
  button.title = "Reduce graphics load and motion. Reloads this page.";
  button.onclick = () => {
    try {
      localStorage.setItem(key, lite ? "off" : "on");
      location.reload();
    } catch {
      button.textContent = "Storage unavailable";
    }
  };
}
