import { photos } from "../photos";
import {
  apps,
  projects,
  read,
  readme,
  timeZone,
  walls,
  type System,
} from "./system";

export function terminal(host: HTMLElement, os: System) {
  host.innerHTML =
    '<div role="log" aria-live="polite"></div><form><label for="cmd"></label><input id="cmd" aria-label="Terminal command" autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="go"></form>';
  const log = host.querySelector("div")!,
    form = host.querySelector("form")!,
    input = host.querySelector("input")!,
    label = host.querySelector("label")!;
  const dirs: Record<string, Record<string, () => string>> = {
    "": {
      "readme.txt": () => readme,
      "notes.txt": () => read("note") || "No saved notes.",
      "contact.txt": () =>
        "Telegram  @astro_spectrum\nGitHub    github.com/astrospectrum\nPhone     +998-99-099-11-12",
      ".signal": () =>
        "A ribbon of color across a midnight sky.\nRun   aurora   to see it.",
    },
    photos: Object.fromEntries(
      photos.map((p, i) => [
        p.src.split("/").pop(),
        () => p.title + " — " + p.note + "\nopen photos " + (i + 1),
      ]),
    ),
    projects: Object.fromEntries(
      projects.map((p) => [p.image + ".url", () => p.title + "   " + p.url]),
    ),
    trash: {},
  };
  let cwd = "",
    cursor = 0,
    draft = "";
  const history: string[] = [];
  function write(line: string, kind = "") {
    const text = document.createElement("div");
    text.className = kind;
    text.textContent = line;
    log.append(text);
    if (log.childElementCount > 200) log.firstElementChild?.remove();
  }
  function prompt() {
    label.textContent = "guest@os:~" + (cwd ? "/" + cwd : "") + " $";
    host.scrollTop = host.scrollHeight;
  }
  function resolve(path: string) {
    const parts: string[] =
      path.startsWith("/") || path.startsWith("~") || !cwd ? [] : [cwd];
    for (const part of path.replace(/^~|^\/home\/guest/, "").split("/")) {
      if (part === "..") parts.pop();
      else if (part && part !== ".") parts.push(part);
    }
    return parts.join("/");
  }
  const help = [
    "ls [-a] [dir]   list files, including hidden ones with -a",
    "cd [dir]        change directory (.. to go up)",
    "cat <file>      read a file",
    "open <app>      launch an app",
    "apps            list installed apps",
    "wallpaper 0–" + (walls.length - 1) + "   change desktop background",
    "secrets         check discoveries",
    "whoami   pwd   date   echo   history   clear   exit",
    "↑ ↓ history    Tab complete",
  ];
  function run(line: string) {
    const [cmd, ...args] = line.toLowerCase().split(/\s+/);
    const arg = args[0] || "";
    dirs.trash = os.found.has(1)
      ? {}
      : { "demo.tape": () => "A lost recording. Restore it in Trash." };
    switch (cmd) {
      case "help":
        return help.join("\n");
      case "ls": {
        const folder = resolve(args.find((s) => !s.startsWith("-")) || ".");
        if (!Object.hasOwn(dirs, folder)) return "Directory not found.";
        const files = Object.keys(dirs[folder]).filter(
          (f) => !f.startsWith(".") || args.includes("-a"),
        );
        return (
          [
            ...(folder ? [] : ["projects/", "photos/", "trash/"]),
            ...files,
          ].join("   ") || "(empty)"
        );
      }
      case "cd": {
        const target = resolve(arg || "~");
        if (!Object.hasOwn(dirs, target)) return "Directory not found.";
        cwd = target;
        return;
      }
      case "cat": {
        const path = resolve(arg).split("/"),
          file = path.pop()!;
        const dir = dirs[path.join("/")];
        return dir && Object.hasOwn(dir, file)
          ? dir[file]()
          : "File not found. Try ls -a";
      }
      case "pwd":
        return "/home/guest" + (cwd ? "/" + cwd : "");
      case "open": {
        const id = apps.find((a) => a === arg || a + ".txt" === arg);
        if (!id) return "Choose an app: " + apps.join("  ");
        const n = Number(args[1] ?? 1);
        if (
          id === "photos" &&
          (!Number.isInteger(n) || n < 1 || n > photos.length)
        )
          return "Try open photos 1";
        os.open(id, id === "photos" ? n - 1 : undefined);
        return;
      }
      case "apps":
        return apps.join("  ");
      case "wallpaper": {
        const n = Number(arg);
        if (!arg || !Number.isInteger(n) || !walls[n])
          return walls.map((p, i) => i + "  " + p.title).join("\n");
        os.wallpaper(n);
        return walls[n].title;
      }
      case "aurora":
        os.unlock(0);
        return "Sky signal toggled. Minimize this window.";
      case "secrets":
        return os.found.size + "/3 discoveries. Try ls -a in ~ or check Trash.";
      case "date":
        return new Date().toLocaleString("en-GB", { timeZone }) + " Tashkent";
      case "history":
        return history.join("\n");
      case "whoami":
        return "guest on SardorOS · Tashkent, UZ\n" + readme;
      case "echo":
        return line.slice(5);
      case "clear":
        log.replaceChildren();
        return;
      case "exit":
        os.close("terminal");
        return;
      default:
        return cmd + ": command not found. Type help.";
    }
  }
  write("SardorOS 1.0   /   guest session", "welcome");
  write("Type help to explore. Some files hide in plain sight.\n");
  prompt();
  form.onsubmit = (e) => {
    e.preventDefault();
    const line = input.value.trim();
    if (!line) return;
    write(label.textContent + " " + line, "command");
    history.push(line);
    cursor = history.length;
    draft = input.value = "";
    const result = run(line);
    if (result) write(result);
    prompt();
  };
  input.onkeydown = (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor = Math.max(
        0,
        Math.min(history.length, cursor + (e.key === "ArrowUp" ? -1 : 1)),
      );
      input.value = history[cursor] ?? draft;
      input.setSelectionRange(input.value.length, input.value.length);
    }
    if (e.key === "Tab" && input.value && !e.shiftKey) {
      const parts = input.value.split(" "),
        last = parts.pop()!;
      const pool = parts.length
        ? parts[0] === "open"
          ? apps
          : [...Object.keys(dirs[cwd]), ...Object.keys(dirs).filter(Boolean)]
        : "help ls cd pwd cat apps open wallpaper secrets whoami date echo history exit clear".split(
            " ",
          );
      const matches = pool.filter((s) => s.startsWith(last));
      if (!matches.length) return;
      e.preventDefault();
      if (matches.length === 1)
        input.value = [...parts, matches[0]].join(" ") + " ";
      else {
        write(matches.join("  "));
        prompt();
      }
    }
  };
  host.onclick = () => {
    if (!getSelection()?.toString()) input.focus();
  };
}
