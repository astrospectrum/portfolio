import { found, names, secrets, type Launch, type Sound } from "./archive";
import { photos } from "../photos";

const paths: Record<string, string> = {
  home: "/",
  observatory: "/#sky",
  playground: "/lab?particles=1",
  rooms: "/photography/rooms",
  credits: "/credits",
  about: "/#about",
  photos: "/photography",
  projects: "/projects",
  lab: "/lab",
  shelf: "/shelf",
  contact: "/contact",
  guestbook: "/guestbook",
  uses: "/uses",
  credentials: "/credentials",
};
const help: Record<string, string> = {
  secrets: "Open the secret archive",
  reveal: "Show every shortcut",
  achievements: "View discoveries",
  random: "Play a surprise",
  reset: "Restore visual effects",
  about: "Meet Sardor",
  neofetch: "My setup",
  stats: "Live portfolio counts",
  wallpaper: "Download a photograph",
  guestbook: "Read published notes",
  shelf: "Get a recommendation",
  theme: "Switch terminal colors",
  ls: "List pages",
  open: "Open a page",
  time: "Tashkent clock",
  clear: "Clear screen",
  exit: "Return to page",
  help: "All commands",
};
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
function read(key: string) {
  try {
    return localStorage.getItem("terminal-" + key) || "";
  } catch {
    return "";
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem("terminal-" + key, value);
  } catch {}
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const c of a) {
    const next = [row[0] + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(row[j + 1] + 1, next[j] + 1, row[j] + Number(c !== b[j])),
      );
    row = next;
  }
  return row[b.length];
}
function clack(ctx?: AudioContext) {
  if (!ctx) return;
  const buffer = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 0.039),
    ctx.sampleRate,
  );
  const data = buffer.getChannelData(0);
  const pitch = 480 + Math.random() * 130;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    data[i] =
      0.042 * (Math.random() - 0.5) * Math.exp(-t * 240) +
      0.015 * Math.sin(t * pitch * 6.28) * Math.exp(-t * 122);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start();
}
export function terminal(
  box: HTMLDialogElement,
  tone: (hz: number) => void,
  close: () => void,
  launch: Launch,
  sound: Sound,
  signal: AbortSignal,
) {
  box.innerHTML = `<div class="shell"><div class="shell-bar"><i></i> sardor@tashkent <span>~/portfolio</span></div>
 <div class="scrollback" role="log"></div>
 <nav aria-label="Quick commands"></nav>
 <form autocomplete="off"><label for="prompt">~ <b>❯</b></label><input id="prompt" aria-label="Terminal command" placeholder="Type a command" autocapitalize="off" autocomplete="off" spellcheck="false" autofocus maxlength="140"><button>Run ↵</button></form></div>`;
  const log = box.querySelector<HTMLElement>(".scrollback")!,
    input = box.querySelector("input")!,
    nav = box.querySelector("nav")!;
  const themes = ["ember", "phosphor", "ice"];
  box.dataset.theme = themes.find((t) => t === read("theme")) || themes[0];
  const commands = [
    ...Object.keys(help),
    "whoami",
    "pick",
    ...Object.keys(paths).map((p) => "open " + p),
  ];
  const history = read("history")
    .split("\n")
    .filter((c) => commands.includes(c.replace(/^\//, "").toLowerCase()))
    .slice(-40);
  let cursor = history.length;
  function print(text = "", kind = "") {
    const line = document.createElement("div");
    line.className = kind;
    line.textContent = text;
    log.append(line);
    while (log.childElementCount > 100) log.firstElementChild?.remove();
    log.scrollTop = log.scrollHeight;
    return line;
  }
  function button(parent: HTMLElement, text: string, click: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.onclick = click;
    parent.append(b);
    return b;
  }
  function link(parent: HTMLElement, text: string, url: string) {
    const a = document.createElement("a");
    a.href = url;
    a.textContent = text;
    parent.append(a);
    return a;
  }
  function start(line: HTMLElement) {
    log.scrollTop = line.offsetTop - 12;
  }
  function play(id: string) {
    if (id === "sudo") {
      input.focus();
      return;
    }
    launch(id);
  }
  function archive(mode: string) {
    const all = mode === "reveal",
      complete = found.size === names.length;
    const panel = print("", "archive");
    const head = document.createElement("strong");
    head.textContent =
      (mode === "achievements" ? "Discoveries" : "Secret archive") +
      "   " +
      String(found.size).padStart(2, "0") +
      " / " +
      names.length;
    const meter = document.createElement("progress");
    meter.max = names.length;
    meter.value = found.size;
    meter.ariaLabel = "Discovered";
    panel.append(head, meter);
    if (complete)
      button(panel, "✳  All found   ·   Play Afterglow", () =>
        play("afterglow"),
      ).className = "reward";
    else
      button(panel, all ? "Hide shortcuts" : "Reveal all shortcuts ↗", () =>
        run(all ? "secrets" : "reveal"),
      );
    for (const id of names) {
      const known = found.has(id),
        visible = known || all;
      const key = id === "nine" ? "↑↑↓↓←→←→BA" : id === "b" ? "B" : id;
      const row = button(panel, "", () => play(id));
      row.title = known || all ? "Play " + secrets[id][0] : "Play this secret";
      row.className = "record" + (known ? " known" : "");
      const label = document.createElement("span");
      label.textContent = (known ? "◆ " : "◇ ") + (visible ? key : "????");
      row.append(
        label,
        document.createTextNode(" " + secrets[id][visible ? 0 : 1]),
      );
    }
    start(panel);
  }
  const shortcuts = ["secrets", "help", "random", "stats", "theme"];
  function matches() {
    const q = input.value.trim().replace(/^\//, "").toLowerCase();
    return q
      ? [...new Set([...commands, ...found])].filter((c) => c.startsWith(q))
      : [];
  }
  function suggest() {
    nav.replaceChildren();
    const choices = matches();
    for (const c of choices.length ? choices.slice(0, 5) : shortcuts)
      button(nav, "/" + c, () => run(c));
  }
  input.oninput = () => {
    clack(sound());
    suggest();
  };
  input.onkeydown = (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      cursor = Math.min(
        history.length,
        Math.max(0, cursor + (e.key === "ArrowUp" ? -1 : 1)),
      );
      input.value = history[cursor] ?? "";
      suggest();
    }
    if (e.key === "Tab" && !e.shiftKey && input.value) {
      const first = matches()[0];
      if (first && input.value.replace(/^\//, "") !== first) {
        e.preventDefault();
        input.value = (input.value.startsWith("/") ? "/" : "") + first;
        suggest();
      }
    }
  };
  box.querySelector("form")!.onsubmit = (e) => {
    e.preventDefault();
    run(input.value.trim());
  };
  async function notes() {
    const res = await fetch("/api/guestbook", { signal });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (!Array.isArray(data)) throw Error();
    return data;
  }
  function run(command: string) {
    input.value = "";
    if (matchMedia("(pointer:fine)").matches)
      input.focus({ preventScroll: true });
    suggest();
    if (!command) return;
    const normalized = command.toLowerCase().replace(/^\//, "");
    const [cmd, arg] = (
      normalized === "↑↑↓↓←→←→ba" ? "nine" : normalized
    ).split(/\s+/);
    if (commands.includes(normalized)) {
      history.push(command);
      save("history", history.slice(-40).join("\n"));
    }
    cursor = history.length;
    print("~ ❯ " + command, "echo");
    tone(330);
    if (names.includes(cmd) && cmd !== "sudo") return play(cmd);
    switch (cmd) {
      case "sudo":
      case "help": {
        const list = print("↑ ↓ History    Tab Complete\n", "command-list");
        for (const [id, desc] of Object.entries(help))
          button(list, "/" + id + "   " + desc, () => run(id));
        start(list);
        break;
      }
      case "secrets":
      case "achievements":
      case "reveal":
        archive(cmd);
        break;
      case "random": {
        const options = names.filter((id) => id !== "sudo");
        const fresh = options.filter((id) => !found.has(id));
        play(pick(fresh.length ? fresh : options));
        break;
      }
      case "reset":
        window.dispatchEvent(
          new CustomEvent("day-secret", { detail: "reset" }),
        );
        print("Effects reset. Discoveries kept.");
        break;
      case "theme": {
        box.dataset.theme = themes.includes(arg)
          ? arg
          : themes[(themes.indexOf(box.dataset.theme!) + 1) % themes.length];
        save("theme", box.dataset.theme);
        print("Theme · " + box.dataset.theme);
        break;
      }
      case "whoami":
      case "about":
        print(
          "Sardor Sunatullayev\nI write software and take photographs in Tashkent. I’m building AstroSpectrum and learning at Unicon Soft.",
        );
        break;
      case "neofetch":
        print(
          "       /\\        sardor@tashkent\n      /  \\       ASUS TUF Gaming A15\n  /\\ /    \\      Ryzen 7 6800H · RTX 3060\n /  V      \\     OnePlus Ace 6\n/___________\\    8BitDo Ultimate 2\n                iMac M1 · Unicon Soft",
          "setup",
        );
        break;
      case "time":
        print(
          new Date().toLocaleString("en-GB", { timeZone: "Asia/Tashkent" }) +
            " · Tashkent",
        );
        break;
      case "ls":
      case "open": {
        if (cmd === "open" && Object.hasOwn(paths, arg)) {
          close();
          location.assign(paths[arg]);
          return;
        }
        const list = print("Choose a page\n", "command-list");
        for (const id of Object.keys(paths))
          button(list, id, () => run("open " + id));
        start(list);
        break;
      }
      case "pick":
      case "shelf": {
        const line = print("Picking a title…");
        void import("../catalog")
          .then(({ catalog }) => {
            const item = pick(catalog);
            line.replaceChildren();
            link(line, item.title + " ↗", "/shelf/" + item.id);
          })
          .catch(() => (line.textContent = "Shelf unavailable."));
        break;
      }
      case "guestbook": {
        const line = print("Reading the guestbook…");
        void notes()
          .then((data) => {
            line.textContent =
              data
                .slice(0, 5)
                .map((n) => n.name + "\n" + n.message)
                .join("\n\n") || "No published notes yet.";
          })
          .catch(() => (line.textContent = "Guestbook unavailable."))
          .finally(() => {
            link(line, "\nOpen guestbook ↗", "/guestbook");
            if (line === log.lastElementChild) start(line);
          });
        break;
      }
      case "stats": {
        const line = print("Counting…");
        void Promise.all([
          import("../catalog").then((m) => m.catalog.length).catch(() => "—"),
          notes()
            .then((n) => n.length)
            .catch(() => "—"),
        ]).then(([titles, posts]) => {
          line.textContent =
            photos.length +
            " photographs · " +
            titles +
            " Shelf titles\n" +
            posts +
            " published notes · " +
            found.size +
            "/" +
            names.length +
            " secrets";
          if (line === log.lastElementChild) start(line);
        });
        break;
      }
      case "wallpaper": {
        const line = print("", "wallpapers");
        for (const photo of photos) {
          const a = link(line, photo.title + " ↓", photo.src);
          a.download = photo.src.split("/").pop()!;
          const img = new Image();
          img.loading = "lazy";
          img.src = photo.src;
          img.alt = "";
          a.prepend(img);
        }
        start(line);
        break;
      }
      case "clear":
        log.replaceChildren();
        break;
      case "exit":
        close();
        break;
      default: {
        const best = [...commands, ...found]
          .map((c) => ({ c, d: distance(cmd, c) }))
          .sort((a, b) => a.d - b.d)[0];
        const line = print("Unknown command. Try ");
        const suggestion = best.d <= 2 ? best.c : "help";
        button(line, "/" + suggestion, () => run(suggestion));
        log.scrollTop = log.scrollHeight;
      }
    }
  }
  print("Between Code & Light", "welcome");
  print("Type help or choose a command below.");
  const intro = print("", "archive");
  button(
    intro,
    "✳  Secret archive    " + found.size + " / " + names.length + "   ↗",
    () => run("secrets"),
  ).className = "reward";
  suggest();
}
