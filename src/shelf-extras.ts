import { cover, type Title } from "./library";
import { record } from "./tracker";
import { reduced } from "./preferences";
export function extras(
  page: HTMLElement,
  all: Title[],
  start: (title: string, sub?: string) => void,
  show: (t: Title) => void,
  genres: (t: Title) => string[],
  relations: (a: Title, b: Title) => string[],
  compare: () => void,
) {
  function button(parent: Element, text: string, run: () => void) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = run;
    parent.append(b);
    return b;
  }
  function posters(list: Title[], click: (t: Title) => void) {
    const grid = document.createElement("div");
    grid.className = "discovery-grid";
    page.append(grid);
    for (const t of list) {
      const b = button(grid, "", () => click(t));
      b.className = "discovery-card";
      const img = new Image();
      img.loading = "lazy";
      img.alt = "";
      img.src = cover(t.title);
      b.append(img, t.title);
    }
    return grid;
  }
  function controls() {
    const row = document.createElement("div");
    row.className = "mood-controls";
    page.append(row);
    return row;
  }
  function save(canvas: HTMLCanvasElement, file: string) {
    const a = document.createElement("a");
    a.download = file + ".png";
    a.href = canvas.toDataURL();
    a.click();
  }
  function nine() {
    start("My top nine", "Choose nine covers in order, then save your print.");
    const selected: Title[] = [];
    const row = controls();
    const exportButton = button(row, "0 / 9", async () => {
      if (selected.length !== 9) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 1800;
        const ctx = canvas.getContext("2d")!;
        await Promise.all(
          selected.map(async (t, i) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = cover(t.title);
            await img.decode();
            ctx.drawImage(
              img,
              (i % 3) * 400,
              Math.floor(i / 3) * 600,
              400,
              600,
            );
          }),
        );
        save(canvas, "my-top-nine");
      } catch {
        exportButton.textContent = "Cover unavailable · try another";
      }
    });
    const grid = posters(all, (t) => {
      const i = selected.indexOf(t);
      if (i >= 0) selected.splice(i, 1);
      else if (selected.length < 9) selected.push(t);
      exportButton.textContent =
        selected.length === 9
          ? "Download top nine ↓"
          : selected.length + " / 9";
      Array.from(grid.children).forEach((node, j) => {
        const n = selected.indexOf(all[j]);
        node.ariaPressed = String(n !== -1);
        node.lastChild!.textContent =
          (n >= 0 ? n + 1 + ". " : "") + all[j].title;
      });
    });
    row.classList.add("sticky-export");
  }
  function picks() {
    const rated = all.filter((t) => record(t.title).rating);
    if (!rated.length) {
      start(
        "For you",
        "Rate a few titles first. Recommendations use genres and themes shared with your favorites.",
      );
      button(controls(), "Compare taste", compare);
      return;
    }
    const scores = all
      .filter((t) => !record(t.title).rating)
      .map((t) => {
        let rank = 0;
        for (const liked of rated) {
          const weight = (record(liked.title).rating! - 5.5) / 4.5;
          rank +=
            weight *
            (relations(liked, t).length +
              (liked.category === t.category ? 0.12 : 0));
        }
        return { t, rank };
      });
    start(
      "For you",
      "Based on shared genres and themes across " +
        rated.length +
        " of your ratings.",
    );
    posters(
      scores
        .sort((a, b) => b.rank - a.rank)
        .slice(0, 12)
        .map((s) => s.t),
      show,
    );
  }
  function collections() {
    start("Collections", "Directors and franchises on the Shelf");
    const row = controls();
    const groups: Record<string, string[]> = {
      "Christopher Nolan": [
        "Tenet",
        "Inception",
        "Interstellar",
        "The Prestige",
      ],
      "David Fincher": ["Fight Club", "Se7en", "Zodiac"],
      "Makoto Shinkai": [
        "Your Name",
        "5 Centimeters per Second",
        "The Garden of Words",
      ],
      "Hayao Miyazaki": [
        "Howl's Moving Castle",
        "Spirited Away",
        "Ponyo",
        "The Wind Rises",
      ],
      Marvel: [
        "Avengers:",
        "Ant-Man",
        "Loki",
        "The Fantastic Four:",
        "Shang-Chi",
        "The New Avengers",
        "Spider-Man:",
      ],
      "Back to the Future": ["Back to the Future"],
    };
    for (const [name, keys] of Object.entries(groups)) {
      const b = button(row, name, () => {
        page.querySelector(".discovery-grid")?.remove();
        for (const option of row.children)
          option.ariaPressed = String(option === b);
        posters(
          all.filter((t) => keys.some((k) => t.title.startsWith(k))),
          show,
        );
      });
    }
    row.querySelector("button")!.click();
  }
  function environments() {
    start("Screening rooms", "Choose the setting for the wall.");
    const row = controls();
    for (const name of ["Original", "Planetarium", "Cinema", "Library"]) {
      const b = button(row, name, () => {
        document.body.dataset.room = name;
        try {
          localStorage.setItem("shelf-room", name);
        } catch {}
        page.closest("dialog")?.close();
      });
      b.ariaPressed = String(
        (document.body.dataset.room || "Original") === name,
      );
    }
  }
  function recap() {
    start(
      "In frames",
      "Top rated titles by completion year. Undated titles appear only in All time.",
    );
    const row = controls(),
      slide = document.createElement("div");
    slide.className = "vault-stage";
    page.append(slide);
    const years = [
      ...new Set(all.flatMap((t) => (t.year ? [t.year] : []))),
    ].sort((a, b) => b - a);
    let tick = 0;
    function play(list: Title[], i = 0) {
      clearTimeout(tick);
      if (!slide.isConnected || !page.closest("dialog")?.open || !list.length)
        return;
      slide.replaceChildren();
      const item = list[i];
      const img = new Image();
      img.alt = item.title;
      img.src = cover(item.title);
      slide.append(img);
      const copy = document.createElement("div");
      slide.append(copy);
      const title = document.createElement("h3");
      title.textContent = item.title;
      copy.append(
        i + 1 + " / " + list.length + " · " + item.rating + " / 10",
        title,
        genres(item).join(" · "),
        document.createElement("br"),
      );
      button(copy, "Open", () => show(item));
      button(copy, "Next →", () => play(list, (i + 1) % list.length));
      if (!reduced && list.length > 1) {
        img.animate(
          [
            { opacity: 0.5, scale: ".93" },
            { opacity: 1, scale: "1.03" },
          ],
          { duration: 3200, easing: "ease-out" },
        );
        tick = window.setTimeout(() => play(list, (i + 1) % list.length), 3500);
        const pause = button(copy, "Pause", () => {
          if (tick) {
            clearTimeout(tick);
            tick = 0;
            pause.textContent = "Play";
          } else play(list, i);
        });
      }
    }
    for (const y of [0, ...years])
      button(row, y ? String(y) : "All time", () =>
        play(
          all
            .filter((t) => t.rating && (!y || t.year === y))
            .sort((a, b) => b.rating! - a.rating!)
            .slice(0, 12),
        ),
      );
    row.querySelector("button")!.click();
  }
  function compatibility(text: string) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 900;
    const c = canvas.getContext("2d")!;
    const gradient = c.createLinearGradient(0, 0, 1100, 950);
    gradient.addColorStop(0, "#241416");
    gradient.addColorStop(1, "#080917");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1200, 900);
    c.strokeStyle = "#ffaf6b66";
    for (let i = 0; i < 22; i++) {
      c.beginPath();
      c.ellipse(960, 280, 160 + i * 16, 85 + i * 8, -0.56, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "#ffab71";
    c.font = "28px monospace";
    c.fillText("ASTROSPECTRUM   /   THE SHELF", 66, 91);
    c.fillStyle = "#fff3df";
    c.font = "bold 202px sans-serif";
    c.fillText(text.split(" ")[0], 60, 503);
    c.font = "44px sans-serif";
    c.fillText("Taste compatibility with Sardor", 68, 601);
    c.font = "28px monospace";
    c.fillText(
      text.split("·")[1]?.trim() + "    /    astrospectrum.art/shelf",
      68,
      807,
    );
    save(canvas, "taste-match");
  }
  return { picks, collections, nine, environments, recap, compatibility };
}
