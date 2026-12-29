import { photos } from "../photos";
import { catalog } from "../catalog";
import { icon, type App } from "./icons";
import { terminal } from "./terminal";
import { music, volumeControl } from "./music";
import {
  names,
  projects,
  read,
  readme,
  save,
  secrets,
  walls,
  type System,
} from "./system";
export function shortcut(app: App) {
  return (
    '<button data-open="' +
    app +
    '">' +
    icon(app) +
    "<span>" +
    names[app] +
    "</span></button>"
  );
}
export function mount(host: HTMLElement, id: App, os: System, index?: number) {
  host.className = "content " + id;
  switch (id) {
    case "games":
      host.textContent = "Loading games…";
      import("./games")
        .then(({ games }) => {
          if (host.isConnected) games(host);
        })
        .catch(() => {
          host.textContent =
            "Couldn’t load games. Close this window and try again.";
        });
      break;
    case "files":
      host.innerHTML =
        '<div class="path">Sardor HD &nbsp; / &nbsp; Home</div><div class="file-grid">' +
        (
          [
            "projects",
            "photos",
            "shelf",
            "games",
            "readme",
            "notes",
            "music",
            "trash",
          ] as App[]
        )
          .map(shortcut)
          .join("") +
        '<a href="/Sardor-Sunatullayev.pdf" download>' +
        icon("readme") +
        "Résumé.pdf</a></div>";
      break;
    case "projects":
      host.innerHTML = projects
        .map(
          (p) =>
            '<a class="project" href="' +
            p.url +
            '"><img alt="" src="/' +
            (p.image === "art"
              ? "share/art.jpg"
              : "previews/" + p.image + ".webp") +
            '"><div><strong>' +
            p.title +
            " ↗</strong><p>" +
            p.text +
            "</p></div></a>",
        )
        .join("");
      break;
    case "readme":
      host.innerHTML =
        '<img class="avatar" src="/sardor-lake.webp" alt="Sardor"><h2>Hello, visitor.</h2><p>' +
        readme +
        '</p><p>Start with <button data-open="terminal">Terminal</button> and type <code>help</code>. For a quieter visit, play a tape and switch the wallpaper to one of my photos.</p><div class="links"><a href="https://t.me/astro_spectrum">Telegram ↗</a><a href="https://github.com/astrospectrum">GitHub ↗</a><a href="/#about">About me ↗</a></div>';
      break;
    case "shelf":
      host.innerHTML =
        '<input type="search" aria-label="Filter the Shelf" placeholder="Find a film, game or series…"><div class="covers"></div>';
      const search = host.querySelector("input")!;
      function filter() {
        host.querySelector(".covers")!.innerHTML =
          catalog
            .filter((t) =>
              t.title.toLowerCase().includes(search.value.toLowerCase()),
            )
            .map(
              (t) =>
                '<a href="/shelf/' +
                t.id +
                '"><img loading="lazy" src="/posters/' +
                t.id +
                '.webp" alt=""><span>' +
                t.title +
                "</span></a>",
            )
            .join("") || "No matches.";
      }
      search.oninput = filter;
      filter();
      break;
    case "photos": {
      let current = index ?? 0;
      host.innerHTML =
        '<img class="print" alt=""><div class="photo-tools"><button aria-label="Previous photo">←</button><strong></strong><button aria-label="Next photo">→</button></div><button class="apply">Set as wallpaper</button><div class="thumbs">' +
        photos
          .map(
            (p) =>
              '<button aria-label="' +
              p.title +
              '"><img alt="" src="' +
              p.src.replace("lens", "thumbs") +
              '"></button>',
          )
          .join("") +
        "</div>";
      const image = host.querySelector("img")!;
      const [prev, next, apply, ...items] = host.querySelectorAll("button");
      function show(n: number) {
        current = (n + photos.length) % photos.length;
        const p = photos[current];
        image.src = p.src;
        image.alt = p.alt;
        items.forEach((el, i) =>
          el.setAttribute("aria-pressed", String(current === i)),
        );
        host.querySelector("strong")!.textContent = p.title;
        const strip=host.querySelector<HTMLElement>(".thumbs")!;
        const selected=items[current];
        strip.scrollLeft=selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2;
      }
      items.forEach((el, i) => (el.onclick = () => show(i)));
      prev.onclick = () => show(current - 1);
      next.onclick = () => show(current + 1);
      apply.onclick = () => os.wallpaper(current + 1);
      host.onkeydown = (e) => {
        if (e.key === "ArrowLeft") prev.click();
        if (e.key === "ArrowRight") next.click();
      };
      let start = 0;
      image.ontouchstart = (e) => (start = e.touches[0].clientX);
      image.ontouchend = (e) => {
        const delta = e.changedTouches[0].clientX - start;
        if (Math.abs(delta) > 45) show(current - Math.sign(delta));
      };
      show(current);
      break;
    }
    case "notes": {
      host.innerHTML =
        '<textarea aria-label="Notes" placeholder="Write something here…" spellcheck="true"></textarea><div class="path">Saved only in this browser</div>';
      const area = host.querySelector("textarea")!;
      area.value = read("note");
      area.oninput = () => {
        host.querySelector(".path")!.textContent = save("note", area.value)
          ? "Saved in this browser"
          : "Storage unavailable · unsaved";
      };
      break;
    }
    case "terminal":
      terminal(host, os);
      break;
    case "music":
      host.dispatchEvent(new Event("remount"));
      music(host, os, index);
      break;
    case "settings":
      host.innerHTML =
        '<h2>Wallpaper</h2><div class="wallpapers">' +
        walls
          .map(
            (w, i) =>
              '<button data-wall="' +
              i +
              '"><img src="' +
              w.src.replace("lens", "thumbs") +
              '" alt="">' +
              w.title +
              "</button>",
          )
          .join("") +
        "</div>" +
        volumeControl() +
        '<label><input type="checkbox" data-pref="motion"> Animate sky and windows</label><label><input type="checkbox" data-pref="quiet"> Hide desktop icons</label><label><input type="checkbox" data-pref="clock"> Show desktop clock</label><label><input type="checkbox" data-pref="local"> Use my local time</label>';
      break;
    case "trash":
      host.innerHTML =
        '<h2>Trash</h2><p>Earlier versions of this portfolio live here.</p><div class="snapshots">' +
        ["first", "second"]
          .map(
            (name, i) =>
              '<a href="/archive/' + name + '.webp"><img src="/archive/' +
              name +
              '.webp" alt="">Version 0.' +
              (i + 1) +
              " ↗</a>",
          )
          .join("") +
        "</div>" +
        (os.found.has(1)
          ? "<p>Demo restored to Tape Deck.</p>"
          : '<button class="restore">' +
            icon("music") +
            "demo.tape &nbsp; · &nbsp; Restore</button>");
      const restore = host.querySelector<HTMLButtonElement>(".restore");
      if (restore)
        restore.onclick = () => {
          os.unlock(1);
          mount(host, id, os);
          os.open("music", 3);
        };
      break;
    case "help":
      host.innerHTML =
        "<h2>SardorOS 1.0</h2><p>Tap an icon to launch an app. Use the title bar to move a window and its corner to resize. On phones, minimize to switch apps from the dock or Apps menu.</p><p><kbd>Esc</kbd> Minimize active window<br><kbd>Alt + Space</kbd> Find an app<br><kbd>/</kbd> Search the portfolio</p><p>This terminal runs commands inside a virtual filesystem. Notes, preferences and game records stay in your browser.</p><p>Open Games to play Snake, Brick Break or Pairs. You can pause with Space or minimize the window.</p><h3>Secrets · " +
        os.found.size +
        " / 3</h3>" +
        secrets
          .map(
            (s, i) =>
              "<p>" +
              (os.found.has(i)
                ? "✦ " + s
                : "◇ " +
                  [
                    "Look for hidden files in Terminal.",
                    "Even old tapes deserve a second listen.",
                    "Try tapping the clock three times.",
                  ][i]) +
              "</p>",
          )
          .join("");
  }
}
