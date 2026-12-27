import { featured } from "./photos";
import analysis from "./shot-cache.json";
export function darkroom() {
  const dialog = document.createElement("dialog");
  dialog.className = "home-panel darkroom";
  dialog.ariaLabel = "Photography darkroom";
  dialog.innerHTML =
    '<div class="panel-bar"><button class="film-full">Hide controls</button><button aria-label="Close darkroom">×</button></div><div class="enlarger"><img alt=""><img alt=""><i></i></div><div class="process"><div><small></small><h2></h2><p></p><a>Behind the frame ↗</a></div><div><label>Exposure <output></output><input type="range" min="-2" max="2" step=".05" value=".35"></label><label>Original / print<input type="range" min="0" max="100" value="50"></label></div></div><div class="film-roll" aria-label="Film strip"></div>';
  document.body.append(dialog);
  const [base, print] = dialog.querySelectorAll("img"),
    [hide, close] = dialog.querySelectorAll("button"),
    [exposure, split] = dialog.querySelectorAll("input");
  const roll = dialog.querySelector<HTMLElement>(".film-roll")!;
  const palettes: Record<string, { analysis: { palette: string[] } }> =
    analysis;
  function edit() {
    print.style.filter =
      "brightness(" +
      2 ** Number(exposure.value) +
      ") contrast(1.08) saturate(1.08)";
    dialog.querySelector("output")!.textContent =
      Number(exposure.value).toFixed(2) + " EV";
    dialog.style.setProperty("--cut", split.value + "%");
  }
  exposure.oninput = split.oninput = edit;
  function select(i: number) {
    const f = featured[i];
    if (!f) return;
    base.src = print.src = f.src;
    base.alt = f.alt;
    dialog.querySelector("small")!.textContent =
      "0" + (i + 1) + "   /   Renessans oromgohi · " + f.location;
    dialog.querySelector("h2")!.textContent = f.title;
    dialog.querySelector("p")!.textContent = f.note;
    const link = dialog.querySelector("a")!;
    link.href = "/map#" + i;
    dialog.style.setProperty(
      "--dye",
      palettes[f.src]?.analysis.palette[1] || "#756a62",
    );
    roll
      .querySelectorAll("button")
      .forEach((b, j) => (b.ariaPressed = String(i === j)));
    edit();
  }
  featured.forEach((f, i) => {
    const b = document.createElement("button"),
      thumb = new Image();
    thumb.loading = "lazy";
    thumb.alt = f.title;
    thumb.src = f.src.replace("/lens/", "/thumbs/");
    b.append(thumb);
    b.onclick = () => select(i);
    roll.append(b);
  });
  let start = 0,
    offset = 0,
    moved = false;
  roll.onpointerdown = (e) => {
    if (e.pointerType !== "mouse") return;
    start = e.clientX;
    offset = roll.scrollLeft;
    moved = false;
  };
  roll.onpointermove = (e) => {
    if (
      e.buttons !== 1 ||
      e.pointerType !== "mouse" ||
      Math.abs(e.clientX - start) < 6
    )
      return;
    moved = true;
    roll.setPointerCapture(e.pointerId);
    roll.scrollLeft = offset + start - e.clientX;
  };
  roll.addEventListener(
    "click",
    (e) => {
      if (moved && e.detail) e.stopImmediatePropagation();
      moved = false;
    },
    true,
  );
  function clean(on: boolean) {
    dialog.classList.toggle("clean", on);
    hide.textContent = on ? "Show controls" : "Hide controls";
  }
  hide.onclick = () => clean(!dialog.classList.contains("clean"));
  dialog.querySelector<HTMLElement>(".enlarger")!.onclick = () =>
    clean(!dialog.classList.contains("clean"));
  close.onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (dialog.classList.contains("clean")) {
      e.preventDefault();
      clean(false);
    }
  };
  return (i: number) => {
    clean(false);
    select(i);
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
