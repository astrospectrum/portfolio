import ryukUrl from "./ryuk.png";
import "./secrets.css";
import { apple, rain, resonance } from "./visuals";
type Tone = (hz: number) => void;
let dispose = () => {};
export async function reveal(name: string, tone: Tone) {
  dispose();
  const calm =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("lite");
  const events = new AbortController(),
    signal = events.signal;
  const box = document.createElement("dialog");
  box.id = "secret-dialog";
  box.dataset.secret = name;
  const close = document.createElement("button");
  close.className = "secret-close";
  close.textContent = "×";
  close.ariaLabel = "Close";
  let frame = 0;
  let timer = 0;
  dispose = () => {
    events.abort();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (box.open) box.close();
    dispose = () => {};
    box.remove();
  };
  close.onclick = dispose;
  window.addEventListener("pagehide", dispose, { signal });
  if (name === "sudo" || name === "sardor") {
    box.ariaLabel =
      name === "sudo" ? "Portfolio terminal" : "A note from Sardor";
    box.addEventListener("close", dispose, { signal });
    box.onclick = (e) => {
      if (e.target === box) dispose();
    };
    if (name === "sudo") terminal(box, tone, dispose);
    else
      box.innerHTML = `<div class="postcard"><img src="/lens/still-water.webp" alt="A shaft of light over the lake at Renessans oromgohi"><div class="paper"><div class="stamp">Renessans oromgohi &nbsp; / &nbsp; UZ</div><h2>Hey, you found this.</h2>
  <p>There’s a moment in this photo when the sun gets through the clouds and touches just one patch of water.</p>
  <p>I wanted to keep that little piece of light. Now you’ve seen it too.</p>
  <p>Thanks for taking the long way through my site.</p><div class="signed">Sardor<span>✳</span></div></div></div>`;
    box.append(close);
    document.body.append(box);
    box.showModal();
    box.querySelector("input")?.focus();
    tone(name === "sudo" ? 310 : 554);
    if (!calm)
      box.animate(
        [
          { opacity: 0, transform: "translateY(16px) scale(.97)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 380, easing: "cubic-bezier(.2,.8,.18,1)" },
      );
    return;
  }
  // A non-modal overlay lets scrolling and navigation continue underneath.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return dispose();
  const ctx = context;
  box.className = "secret-visual";
  box.ariaLabel =
    name === "ryuk"
      ? "Ryuk rises from a portal, picks up the apple, eats it and disappears."
      : name === "matrix"
        ? "Digital rain"
        : "Resonance";
  box.append(canvas, close);
  document.body.append(box);
  box.setAttribute("open", "");
  const stop = dispose;
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        stop();
      }
    },
    { signal, capture: true },
  );
  const sprite = new Image();
  if (name === "ryuk") {
    // The moon fills the viewport. A tap dismisses it without activating
    // links hidden underneath the scene.
    canvas.onclick = stop;
    sprite.src = ryukUrl;
    try {
      await sprite.decode();
    } catch {
      stop();
      return;
    }
    if (signal.aborted) return;
  }
  const draw =
    name === "ryuk"
      ? apple(ctx, tone, sprite)
      : name === "matrix"
        ? rain(ctx, tone)
        : resonance(ctx, tone);
  const duration = calm
    ? 4
    : name === "ryuk"
      ? 9.7
      : name === "matrix"
        ? 12
        : 6.4;
  const pointer = { x: 0.5, y: 0.5, stamp: -20 };
  const start = performance.now();
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.x = e.clientX / innerWidth;
      pointer.y = e.clientY / innerHeight;
      pointer.stamp = (performance.now() - start) / 1000;
    },
    { signal, passive: true },
  );

  let last = -1;
  function tick(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= duration) return stop();
    if (!calm) frame = requestAnimationFrame(tick);
    if (name !== "ryuk" && t - last < 1 / 65) return;
    last = t;
    const w = innerWidth,
      h = innerHeight,
      d = Math.min(devicePixelRatio, 1.7, 2100 / Math.max(w, h));
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    box.style.opacity = calm
      ? "1"
      : String(Math.min(1, t * 8, (duration - t) * 1.5));
    draw(calm ? (name === "ryuk" ? 5.15 : 2) : t, w, h, pointer);
    ctx.restore();
  }
  tick(start);
  if (calm) {
    timer = window.setTimeout(stop, duration * 1000);
    window.addEventListener(
      "resize",
      () => {
        last = -1;
        tick(start);
      },
      { signal },
    );
  }
}
function terminal(box: HTMLDialogElement, tone: Tone, close: () => void) {
  box.innerHTML = `<div class="shell"><div class="shell-bar"><i></i> sardor@tashkent &nbsp; ~/portfolio</div>
 <div class="scrollback" role="log"></div>
 <form autocomplete="off"><label for="prompt">~ <b>❯</b></label><input id="prompt" aria-label="Terminal command" autocapitalize="off" autocomplete="off" spellcheck="false" autofocus maxlength="140"><button>Run ↵</button></form></div>`;
  const log = box.querySelector<HTMLElement>(".scrollback")!,
    input = box.querySelector("input")!;
  const history: string[] = [];
  let cursor = 0;
  const paths: Record<string, string> = {
    home: "/",
    about: "/#about",
    photos: "/photography",
    projects: "/projects",
    now: "/now",
    lab: "/lab",
    shelf: "/shelf",
    journal: "/journal",
    contact: "/contact",
  };
  function print(text: string, kind = "") {
    const line = document.createElement("div");
    line.className = kind;
    line.textContent = text;
    log.append(line);
    if (log.childElementCount > 100) log.firstElementChild?.remove();
    log.scrollTop = log.scrollHeight;
  }
  print("Between Code & Light", "welcome");
  print("Portfolio terminal  /  Type help to begin.\n");
  const commands = [
    "help",
    "whoami",
    "ls",
    "open",
    "time",
    "pick",
    "clear",
    "exit",
    "secrets",
  ];
  input.onkeydown = (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      cursor = Math.min(
        history.length,
        Math.max(0, cursor + (e.key === "ArrowUp" ? -1 : 1)),
      );
      input.value = history[cursor] ?? "";
    }
    if (e.key === "Tab" && input.value && !e.shiftKey) {
      const match = [
        ...commands,
        ...Object.keys(paths).map((p) => "open " + p),
      ].filter((c) => c.startsWith(input.value));
      if (match.length) {
        e.preventDefault();
        if (match.length === 1) input.value = match[0];
        else print(match.join("   "));
      }
    }
  };
  box.querySelector("form")!.onsubmit = (e) => {
    e.preventDefault();
    const command = input.value.trim();
    input.value = "";
    input.focus();
    if (!command) return;
    history.push(command);
    cursor = history.length;
    print("~ ❯ " + command, "echo");
    tone(330);
    const [cmd, arg] = command.toLowerCase().split(/\s+/);
    switch (cmd) {
      case "help":
        print(
          "whoami       Meet Sardor\nls           List pages\nopen <page>  Jump to a page\ntime         Tashkent clock\npick         A random Shelf title\nsecrets      Find more shortcuts\nclear        Clear the screen\nexit         Return to the page\n\n↑ ↓ History     Tab Complete",
        );
        break;
      case "whoami":
        print(
          "Sardor Sunatullayev\nSoftware engineer and photographer in Tashkent.\nBuilding AstroSpectrum. Learning at Unicon Soft.",
        );
        break;
      case "time":
        print(
          new Date().toLocaleString("en-GB", { timeZone: "Asia/Tashkent" }) +
            " · Tashkent",
        );
        break;
      case "ls":
        print(Object.keys(paths).join("    "));
        break;
      case "open":
        if (Object.hasOwn(paths, arg)) {
          close();
          location.assign(paths[arg]);
        } else print("Try ls to see available pages.");
        break;
      case "pick":
        void import("../catalog").then(({ catalog }) => {
          const item = catalog[Math.floor(Math.random() * catalog.length)];
          const a = document.createElement("a");
          a.href = "/shelf/" + item.id;
          a.textContent = item.title + " ↗";
          log.append(a);
          log.scrollTop = log.scrollHeight;
        });
        break;
      case "secrets":
        print(
          "Outside the terminal, type\nryuk   matrix   sardor   wuwa   light   orbit\n\nFor experiment 09\n↑ ↑ ↓ ↓ ← → ← → B A",
        );
        break;
      case "clear":
        log.replaceChildren();
        break;
      case "exit":
        close();
        break;
      default:
        print("Unknown command. Type help for the list.");
    }
  };
}
