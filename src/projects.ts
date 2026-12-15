const demo = document.querySelector<HTMLDialogElement>("#demo")!;
const frame = demo.querySelector("section")!;
const close = demo.querySelector("button")!;
close.onclick = () => demo.close();
demo.onclose = () => frame.replaceChildren();
const examples: Record<string, [string, string, string]> = {
  photography: [
    "Preview local gallery",
    "/photography",
    "Portfolio gallery · Renessans oromgohi",
  ],
  lab: ["Try Event Horizon", "/lab#event-horizon", "The Lab · Event Horizon"],
  shelf: ["Try the picker", "/shelf#watchlist", "The Shelf · Watchlist"],
};
document.querySelectorAll<HTMLElement>("article[data-preview]").forEach((article) => {
  const [action, path, title] = examples[article.dataset.preview!];
  const button = document.createElement("button");
  button.className = "preview-action";
  const art = article.firstElementChild!;
  const label = document.createElement("span");
  label.textContent = action + " ↗";
  art.replaceWith(button);
  button.append(art, label);
  button.onclick = () => {
    demo.querySelector("strong")!.textContent = title;
    const iframe = document.createElement("iframe");
    iframe.title = title;
    iframe.src = path;
    frame.replaceChildren(iframe);
    demo.showModal();
  };
});
export {};
