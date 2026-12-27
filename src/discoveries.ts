import { extras } from "./shelf-extras";
import { cover, library, type Title } from "./library";
import { record, rateTitle } from "./tracker";
import { awards, seals } from "./optics";
import { reduced } from "./preferences";
import type { posterWall } from "./wall";
import type { posters } from "./posters";

const themes: Record<string, string[]> = {
  "Christopher Nolan": ["Tenet", "Inception", "Interstellar", "The Prestige"],
  "David Fincher": ["Se7en", "Fight Club", "Zodiac"],
  "Hayao Miyazaki": [
    "Spirited Away",
    "Princess Mononoke",
    "Howl's Moving Castle",
    "Ponyo",
    "The Wind Rises",
  ],
  "Makoto Shinkai": [
    "Your Name",
    "The Garden of Words",
    "5 Centimeters per Second",
  ],
  "Time travel": [
    "Tenet",
    "The Butterfly Effect",
    "Back to the Future",
    "Erased",
    "Meet the Robinsons",
  ],
  Memory: [
    "Eternal Sunshine of the Spotless Mind",
    "Your Name",
    "Shutter Island",
    "Inception",
  ],
  "Machines with a heart": [
    "Big Hero 6",
    "The Iron Giant",
    "WALL-E",
    "Astro Boy",
    "Detroit: Become Human",
  ],
  "Power and justice": [
    "Death Note",
    "Code Geass",
    "The Batman",
    "Dexter",
    "Attack on Titan",
  ],
};
const moods: Record<string, string[]> = {
  Nostalgic: [
    "Cars 2",
    "Minecraft",
    "WALL-E",
    "Meet the Robinsons",
    "The Iron Giant",
    "Back to the Future",
  ],
  Philosophical: [
    "Death Note",
    "Code Geass",
    "The Matrix",
    "Interstellar",
    "Ghost in the Shell",
    "Erased",
  ],
  Melancholic: [
    "5 Centimeters per Second",
    "Clannad",
    "The Garden of Words",
    "Violet Evergarden",
    "Perfect Blue",
  ],
  "Something dark": ["Crime", "Horror", "Thriller"],
  "Make me cry": [
    "Grave of the Fireflies",
    "Wolf Children",
    "Anohana",
    "Violet Evergarden",
    "Maquia: When the Promised Flower Blooms",
    "Clannad",
    "The Iron Giant",
  ],
  "Mind-bending": [
    "Inception",
    "Tenet",
    "The Prestige",
    "Paprika",
    "Shutter Island",
    "Perfect Blue",
    "The Butterfly Effect",
    "Erased",
    "Your Name",
  ],
  Comfort: [
    "K-On!",
    "Ponyo",
    "Fantastic Mr. Fox",
    "The Lego Movie",
    "Rango",
    "Cars 2",
    "Minecraft",
    "Howl's Moving Castle",
  ],
  Adrenaline: ["Action", "Adventure", "Racing", "Shooter"],
};
const random = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: HTMLElement,
  text = "",
  cls = "",
) {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  parent.append(n);
  return n;
}
function button(parent: HTMLElement, label: string, fn: () => void, cls = "") {
  const b = el("button", parent, label, cls);
  b.onclick = fn;
  return b;
}
function image(parent: HTMLElement, t: Title) {
  const img = el("img", parent);
  img.alt = t.title;
  img.src = cover(t.title);
  img.draggable = false;
  return img;
}
const score = (t: Title) => (t.rating == null ? "Unrated" : t.rating + " / 10");
export function discoveries(
  list: HTMLOListElement,
  wall: ReturnType<typeof posterWall>,
  preview: ReturnType<typeof posters>,
) {
  const fx = wall.fx,
    all = [...library.values()],
    lookup = new Map(all.map((t) => [t.title, t]));
  const dialog = el("dialog", document.body, "", "discovery");
  dialog.setAttribute("aria-labelledby", "discovery-heading");
  const head = el("div", dialog, "", "discover-head");
  const back = button(head, "← Discover", home);
  const close = button(head, "×", () => dialog.close());
  close.ariaLabel = "Close discovery";
  const page = el("div", dialog, "", "discover-page");
  let visible: Title[] = [];
  let loaded = false;
  void preview.ready.then(() => {
    loaded = true;
  });
  const detail = (t: Title) => preview.details(t.title);
  const genres = (t: Title) => detail(t)?.genres || [];
  const current = () => visible[wall.selected] || visible[0] || all[0];
  function show(t: Title) {
    dialog.close();
    const node = Array.from(list.children).find(
      (n) => (n as HTMLElement).dataset.poster === t.title,
    );
    if (node) (node as HTMLElement).click();
    else
      location.assign(
        "/shelf?title=" + [...library].find(([, v]) => v === t)![0],
      );
  }
  function start(title: string, sub = "") {
    page.replaceChildren();
    page.className = "discover-page";
    dialog.style.removeProperty("--scene");
    back.hidden = title === "Discover";
    dialog.scrollTop = 0;
    el("h2", page, title).id = "discovery-heading";
    if (sub) el("p", page, sub);
    if (!loaded && title === "Discover") {
      const pending = el("p", page, "Loading title details…");
      preview.ready.then(() => pending.remove());
    }
    if (!dialog.open) dialog.showModal();
    close.focus({ preventScroll: true });
    if (!reduced)
      page.animate(
        [
          { opacity: 0.45, translate: "0 10px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 270, easing: "ease-out" },
      );
  }

  dialog.onclick = (e) => {
    if (
      e.target === dialog &&
      (e.clientX < dialog.getBoundingClientRect().left ||
        e.clientX > dialog.getBoundingClientRect().right)
    )
      dialog.close();
  };
  function card(
    parent: HTMLElement,
    t: Title,
    note = score(t),
    caption = t.title,
  ) {
    const b = button(parent, "", () => show(t), "discovery-card");
    image(b, t);
    el("strong", b, caption);
    el("small", b, note);
    return b;
  }
  function gallery(
    name: string,
    set: Title[],
    note = (t: Title) => score(t),
    caption = (t: Title) => t.title,
  ) {
    start(name);
    const grid = el("div", page, "", "discovery-grid");
    for (const t of set) card(grid, t, note(t), caption(t));
    if (!set.length) el("p", page, "No titles here yet.");
  }
  function hall(index = 0) {
    const perfect = all
      .filter((t) => t.rating === 10)
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    start(
      "Hall of Fame",
      "10 / 10   ·   " + perfect.length + " perfect scores",
    );
    const t = perfect[index];
    if (!t) return;
    dialog.style.setProperty(
      "--scene",
      "url(" + JSON.stringify(cover(t.title, "backdrops")) + ")",
    );
    const stage = el("div", page, "", "hall-stage");
    const b = button(stage, "", () => show(t));
    image(b, t);
    const copy = el("div", stage);
    el("h3", copy, t.title);
    el("p", copy, t.review || t.category);
    button(copy, "Open title ↗", () => show(t), "primary");
    if (perfect.length > 1)
      button(copy, "Next →", () => hall((index + 1) % perfect.length));
  }
  function relations(a: Title, b: Title) {
    return [
      ...Object.entries(themes)
        .filter(([, v]) => v.includes(a.title) && v.includes(b.title))
        .map(([k]) => k),
      ...genres(a).filter((g) => genres(b).includes(g)),
    ];
  }
  function related(t: Title) {
    return all
      .filter((b) => b !== t)
      .map((b) => ({ b, links: relations(t, b) }))
      .filter((x) => x.links.length)
      .sort((a, b) => b.links.length - a.links.length);
  }
  function stars(t = current()) {
    start(
      "Constellation",
      "Follow a shared director, theme or genre. Select a satellite to move the center.",
    );
    const orbit = el("div", page, "", "orbit");
    const satellites = related(t).slice(0, 6);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;stroke:var(--pop);opacity:.5";
    orbit.append(svg);
    const hub = button(orbit, "", () => show(t), "hub");
    image(hub, t);
    el("strong", hub, t.title);
    satellites.forEach(({ b, links }, i) => {
      const angle = (i * 360) / satellites.length;
      const line = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      line.setAttribute("x1", "50%");
      line.setAttribute("y1", "50%");
      svg.append(line);
      const star = button(orbit, "", () => stars(b), "star");
      star.style.left = 50 + 38 * Math.cos((angle * Math.PI) / 180) + "%";
      star.style.top = 50 + 38 * Math.sin((angle * Math.PI) / 180) + "%";
      line.setAttribute("x2", star.style.left);
      line.setAttribute("y2", star.style.top);
      const glow = (b.rating || 0) / 10;
      image(star, b).style.filter =
        "brightness(" +
        (0.62 + glow * 0.48) +
        ") drop-shadow(0 0 " +
        glow ** 5 * 24 +
        "px #ffc474ad)";
      star.title = b.title + " · " + score(b);
      el("strong", star, b.title);
      el("small", star, links[0]);
    });
    if (!satellites.length) el("p", page, "No shared credits or genres yet.");
  }
  function pair(a: Title, b: Title, double = false) {
    start(
      double ? "Double feature" : "Compare",
      relations(a, b).join("  /  ") || "Two different corners of the Shelf",
    );
    const g = el("div", page, "", "pair");
    for (const t of [a, b]) {
      const col = el("div", g);
      card(col, t, score(t) + " · " + (detail(t)?.year || t.category));
      el("p", col, genres(t).join(", ") || t.category);
      const mine = record(t.title).rating;
      if (mine != null) el("p", col, "Your rating " + mine + " / 10");
      if (t.character) el("p", col, t.character);
    }
    if (double)
      button(
        page,
        "Another pairing ↻",
        () => doubleFeature(random(all)),
        "primary",
      );
    else button(page, "Choose another pair", compare, "primary");
  }
  function doubleFeature(a = current()) {
    const choices = related(a).filter(
      (x) => x.b.rating != null && x.b.rating >= 8.5,
    );
    const b = choices[0]?.b || related(a)[0]?.b || all.find((b) => b !== a);
    if (b) pair(a, b, true);
  }
  function compare() {
    start(
      "Compare",
      "Drag a poster onto another on the wall, or choose two titles here.",
    );
    if (document.body.classList.contains("immersive") && visible.length > 1)
      button(
        page,
        "Compare on the wall",
        () => {
          dialog.close();
          fx.compare();
        },
        "primary",
      );
    const selections = [current(), all.find((t) => t !== current())!].map(
      (t, i) => {
        const select = el("select", page);
        select.ariaLabel = "Title " + (i + 1);
        for (const entry of all) select.add(new Option(entry.title));
        select.value = t.title;
        return select;
      },
    );
    const go = button(
      page,
      "Compare →",
      () =>
        pair(
          lookup.get(selections[0].value)!,
          lookup.get(selections[1].value)!,
        ),
      "primary",
    );
    selections.forEach(
      (s) =>
        (s.onchange = () =>
          (go.disabled = selections[0].value === selections[1].value)),
    );
  }
  list.addEventListener("pair", (e) => {
    const [a, b] = (e as CustomEvent<string[]>).detail;
    pair(lookup.get(a)!, lookup.get(b)!);
  });
  function taste() {
    const rated = all.filter((t) => t.rating != null);
    const avg = (ts: Title[]) =>
      (
        ts.reduce((sum, t) => sum + t.rating!, 0) / Math.max(1, ts.length)
      ).toFixed(1);
    start(
      "Taste DNA",
      rated.length +
        " ratings  ·  " +
        avg(rated) +
        " average. Select a bar to see the titles.",
    );
    function bar(label: string, ts: Title[], amount: number) {
      const b = button(page, "", () => gallery(label, ts), "taste-bar");
      el("span", b, label);
      const line = el("i", b);
      line.style.width = amount + "%";
      el("small", b, ts.length + " titles  /  " + avg(ts));
    }
    el("h3", page, "Genre averages");
    const groups = [...new Set(rated.flatMap(genres))]
      .map((g) => ({ g, ts: rated.filter((t) => genres(t).includes(g)) }))
      .filter((x) => x.ts.length >= 3)
      .sort((a, b) => Number(avg(b.ts)) - Number(avg(a.ts)));
    for (const { g, ts } of groups.slice(0, 10))
      bar(g, ts, Number(avg(ts)) * 10);
    el("h3", page, "Rating distribution");
    for (let i = 10; i >= 0; i--) {
      const ts = rated.filter((t) => Math.floor(t.rating!) === i);
      if (ts.length)
        bar(
          i === 10 ? "10" : i + "–" + i + ".9",
          ts,
          (ts.length / rated.length) * 100,
        );
    }
  }
  function opinions() {
    const mine = (t: Title) => record(t.title).rating;
    const delta = (t: Title) => Math.abs(t.rating! - mine(t)!);
    const pairs = all
      .filter((t) => t.rating != null && mine(t) != null && delta(t) > 0)
      .sort((a, b) => delta(b) - delta(a));
    start(
      "Unpopular opinions",
      "Where your ratings differ most from Sardor’s. Only scores saved in this browser are compared.",
    );
    if (!pairs.length)
      el(
        "p",
        page,
        "No disagreements yet. Give a title your own rating to compare.",
      );
    const grid = el("div", page, "", "discovery-grid");
    pairs.forEach((t) =>
      card(grid, t, "You " + mine(t) + " · Sardor " + t.rating),
    );
  }
  function roulette() {
    start("Roulette", visible.length + " titles in this selection");
    const winner = random(visible),
      stage = el("div", page, "", "reel"),
      strip = el("div", stage);
    for (let i = 0; i < 23; i++)
      image(strip, i === 20 ? winner : random(visible));
    const result = el("div", page, "", "winner");
    function reveal() {
      if (!dialog.open || !result.isConnected) return;
      fx.tick();
      el("h3", result, winner.title);
      button(result, "Open title", () => show(winner), "primary");
      button(result, "Spin again", roulette);
    }
    const end = "translateX(-" + (20.5 * 100) / 23 + "%)";
    strip.style.transform = end;
    if (reduced) {
      reveal();
      return;
    }
    const spin = strip.animate(
      [{ transform: "translateX(-2.174%)" }, { transform: end }],
      { duration: 3100, easing: "cubic-bezier(.24,.04,.12,1)" },
    );
    spin.onfinish = reveal;
  }
  function blind() {
    const pool = visible.filter((t) => detail(t)?.description);
    start("Blind pick");
    if (!pool.length) {
      el("p", page, "No synopses in this selection.");
      return;
    }
    const t = random(pool);
    el("blockquote", page, detail(t).description.replaceAll(t.title, "…"));
    button(
      page,
      "Reveal poster",
      () => {
        start("Blind pick");
        card(page, t);
        button(page, "Another clue", blind);
      },
      "primary",
    );
    button(page, "Skip", blind);
  }
  function guess() {
    const pool = visible.filter((t) => t.rating != null);
    start("Guess my rating");
    if (!pool.length) {
      el("p", page, "No rated titles in this selection.");
      return;
    }
    const t = random(pool);
    const stage = el("div", page, "", "hall-stage");
    image(stage, t);
    const col = el("div", stage);
    el("h3", col, t.title);
    const slider = el("input", col);
    slider.type = "range";
    slider.min = "0";
    slider.max = "10";
    slider.step = "0.1";
    slider.value = "8";
    slider.ariaLabel = "Guess rating";
    const label = el("p", col, "8 / 10");
    slider.oninput = () => (label.textContent = slider.value + " / 10");
    const reveal = button(
      col,
      "Check score",
      () => {
        const gap = Math.abs(Number(slider.value) - t.rating!);
        if (!gap) fx.earn("Perfect guess");
        slider.disabled = true;
        label.textContent =
          (gap ? gap.toFixed(1) + " away" : "Exactly right") +
          " · Sardor " +
          score(t);
        reveal.textContent = "Next title";
        reveal.onclick = guess;
      },
      "primary",
    );
  }
  function mood() {
    start("Pick a mood", "Suggestions from your current selection");
    const controls = el("div", page, "", "mood-controls"),
      grid = el("div", page, "", "discovery-grid");
    for (const [name, keys] of Object.entries(moods)) {
      const b = button(controls, name, () => {
        controls
          .querySelectorAll("button")
          .forEach((n) => (n.ariaPressed = String(n === b)));
        grid.replaceChildren();
        visible
          .filter(
            (t) =>
              keys.includes(t.title) || genres(t).some((g) => keys.includes(g)),
          )
          .forEach((t) => card(grid, t));
        if (!grid.childElementCount)
          el("p", grid, "No matches. Try a different mood or collection.");
      });
    }
    controls.querySelector("button")?.click();
  }

  function vault(i = 0) {
    const ten = all.filter((t) => t.rating === 10);
    start("The Vault", "10 / 10   ·   " + ten.length + " masterpieces");
    if (!ten.length) return;
    const index = (i + ten.length) % ten.length;
    const item = ten[index];
    const stage = el("div", page, "", "vault-stage");
    stage.style.backgroundImage =
      "linear-gradient(90deg,#090808f5,#090808ae),url(" +
      JSON.stringify(cover(item.title)) +
      ")";
    const art = button(stage, "", () => show(item));
    image(art, item);
    const info = el("div", stage);
    el("small", info, index + 1 + " / " + ten.length);
    el("h3", info, item.title);
    el("p", info, genres(item).join(" · "));
    button(info, "← Previous", () => vault(index - 1));
    button(info, "Next →", () => vault(index + 1));
  }
  const extra = extras(page, all, start, show, genres, relations, matchTaste);
  try {
    document.body.dataset.room =
      localStorage.getItem("shelf-room") || "Original";
  } catch {}
  function matchTaste() {
    const rated = all.filter((t) => typeof t.rating === "number");
    start(
      "Compare taste",
      "Rate titles you know from 1 to 10. Your ratings stay in My lists on this device.",
    );
    const result = el("h3", page);
    const share = button(
      page,
      "Save compatibility card ↓",
      () => extra.compatibility(result.textContent!),
      "primary",
    );
    const quiz = el("div", page, "", "match-quiz");
    const update = () => {
      const both = rated.filter((t) => !!record(t.title).rating);
      share.hidden = both.length < 3;
      const difference = both.reduce(
        (sum, t) => sum + Math.abs(t.rating! - record(t.title).rating!),
        0,
      );
      result.textContent =
        both.length < 3
          ? "Rate " + (3 - both.length) + " more to compare"
          : Math.round(100 * (1 - difference / (9 * both.length))) +
            "% match · " +
            both.length +
            " ratings";
    };
    let i = 0;
    function draw() {
      quiz.replaceChildren();
      const item = rated[i];
      if (!item) return;
      image(quiz, item);
      const copy = el("div", quiz);
      el("small", copy, i + 1 + " / " + rated.length);
      el("h3", copy, item.title);
      const options = el("div", copy, "", "scores");
      for (let j = 1; j <= 10; j++) {
        const rate = button(options, String(j), () => {
          rateTitle(item.title, j);
          update();
          i = (i + 1) % rated.length;
          draw();
        });
        rate.ariaPressed = String(record(item.title).rating === j);
      }
      button(copy, "← Previous", () => {
        i = (i - 1 + rated.length) % rated.length;
        draw();
      });
      button(copy, "Skip →", () => {
        i = (i + 1) % rated.length;
        draw();
      });
    }
    update();
    draw();
  }
  function universe() {
    start(
      "Rating universe",
      "The brighter the star, the higher my rating. Choose one to open its poster.",
    );
    const sky = el("div", page, "", "rating-universe");
    const info = el("p", page, "Hover or focus a star");
    const titles = all
      .filter((t) => t.rating != null)
      .sort((a, b) => b.rating! - a.rating!);
    titles.forEach((t, i) => {
      const dot = button(sky, "", () => show(t));
      dot.ariaLabel = dot.title = t.title + " · " + score(t);
      const radius = Math.sqrt(i / titles.length) * 46;
      dot.style.left = 50 + radius * Math.cos(i * 2.4) + "%";
      dot.style.top = 50 + radius * Math.sin(i * 2.4) + "%";
      dot.style.setProperty("--star", String((t.rating! / 10) ** 5));
      dot.onfocus = dot.onpointerenter = () => (info.textContent = dot.title);
    });
  }
  function trophies() {
    start(
      "Keepsakes",
      seals.size + " / " + awards.length + " collected in this browser",
    );
    const hints = [
      "See the entire wall",
      "Go fullscreen",
      "Compare on the wall",
      "Guess a rating exactly",
      "Try N on the wall",
      "Save a poster card",
    ];
    awards.forEach((a, i) =>
      el("p", page, (seals.has(a) ? "✦  " : "○  ") + a + "   /   " + hints[i]),
    );
  }
  function home() {
    fx.reset();
    start("Discover");
    const hero = el("div", page, "", "discover-hero");
    const coverTitle = current();
    const art = button(hero, "", () => show(coverTitle));
    image(art, coverTitle);
    const copy = el("div", hero);
    el("small", copy, "IN FOCUS");
    el("h3", copy, coverTitle.title);
    button(copy, "Constellation ↗", () => stars(), "primary");
    button(copy, "Double feature", () => doubleFeature());
    const sections = el("div", page, "", "discover-sections");
    function group(name: string, actions: Record<string, () => void>) {
      const col = el("div", sections);
      el("h3", col, name);
      for (const [key, act] of Object.entries(actions)) button(col, key, act);
    }
    group("Play", {
      "For you": extra.picks,
      "Top nine": extra.nine,
      "Compare taste": matchTaste,
      Roulette: roulette,
      "Blind pick": blind,
      "Pick a mood": mood,
      Compare: compare,
      "Guess my rating": guess,
    });
    group("Personal", {
      Collections: extra.collections,
      "Cinematic recap": extra.recap,
      "The Vault": () => vault(),
      "Rating universe": universe,
      "Sardor’s Cut": () =>
        gallery(
          "Sardor’s Cut",
          all
            .filter((t) => t.favorite)
            .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)),
        ),
      "Hall of Fame": () => hall(),
      "Favorite characters": () =>
        gallery(
          "Favorite characters",
          all.filter((t) => t.character),
          (t) => t.title,
          (t) => t.character!,
        ),
      "Year in review": () => {
        dialog.close();
        document.querySelector<HTMLButtonElement>(".picks-jump")!.click();
      },
      "Taste DNA": taste,
      "Unpopular opinions": opinions,
    });
    group("Controls", {
      "Screening rooms": extra.environments,
      ["Sound " + (fx.enabled() ? "on" : "off")]: () => {
        fx.toggleSound();
        home();
      },
      "Fullscreen · F": fx.fullscreen,
      ["Keepsakes · " + seals.size]: trophies,
      "How to explore": () => {
        start("How to explore");
        for (const text of [
          "Drag to travel. Scroll or pinch to zoom. Tap a tiny poster to dive in.",
          "Hold Space for an overview. Use + and − to zoom, 0 to reset.",
          "Use the arrow keys to move and Enter to open a title.",
          "Double-click the space between posters to shuffle. Press F for fullscreen.",
          "In Compare mode drag one poster onto another, or select two. Escape cancels.",
        ])
          el("p", page, text);
      },
    });
  }
  // Keep discovery choices available while metadata is loading.
  page.addEventListener(
    "click",
    (e) => {
      const target = (e.target as Element).closest("button");
      if (
        !loaded &&
        target &&
        [
          "For you",
          "Constellation ↗",
          "Double feature",
          "Taste DNA",
          "Blind pick",
          "Pick a mood",
        ].includes(target.textContent || "")
      ) {
        e.stopImmediatePropagation();
        void preview.ready.then(() => {
          if (dialog.open && target.isConnected) target.click();
        });
      }
    },
    true,
  );
  const entry = button(
    document.querySelector(".wall-hud")!,
    "Discover",
    () => (fx.comparing() ? fx.reset() : home()),
    "discover-trigger",
  );
  const menu = button(
    document.querySelector(".extras-menu .menu-body")!,
    "Discover ↗",
    () => {
      menu.closest("details")!.open = false;
      home();
    },
    "discover-menu",
  );
  menu.parentElement!.prepend(menu);
  const save = button(
    document.querySelector("#viewer .detail-bar")!,
    "Save card",
    async () => {
      const t = lookup.get(document.querySelector("#caption")!.textContent!);
      if (!t) return;
      save.disabled = true;
      try {
        await download(t);
        fx.earn("Collector");
        save.textContent = "Saved ✓";
      } catch {
        save.textContent = "Retry card";
      } finally {
        save.disabled = false;
        setTimeout(() => (save.textContent = "Save card"), 1500);
      }
    },
  );
  document.querySelector("#reroll")!.before(save);
  return (data: { title: string }[]) => {
    visible = data.map((x) => lookup.get(x.title)!).filter(Boolean);
    entry.disabled = menu.disabled = !visible.length;
  };
}
async function download(t: Title) {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const ctx = c.getContext("2d")!;
  const art = new Image();
  art.crossOrigin = "anonymous";
  art.src = cover(t.title);
  await art.decode();
  ctx.fillStyle = "#121212";
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "#fff8ef";
  ctx.font = "32px monospace";
  ctx.fillText("THE SHELF   /   " + t.category.toUpperCase(), 65, 90);
  ctx.drawImage(art, 65, 150, 620, 930);
  ctx.fillStyle = "#ff7743";
  ctx.font = "bold 110px sans-serif";
  ctx.fillText(String(t.rating ?? "—"), 740, 300, 260);
  ctx.font = "30px monospace";
  ctx.fillText(t.rating == null ? "UNRATED" : "OUT OF 10", 750, 360);
  ctx.fillStyle = "#fff8ef";
  ctx.font = "bold 76px sans-serif";
  ctx.fillText(t.title, 65, 1190, 950);
  ctx.font = "28px monospace";
  ctx.fillText("SARDOR SUNATULLAYEV   /   ASTROSPECTRUM.ART", 65, 1290);
  const a = document.createElement("a");
  a.download = "shelf-" + t.title.replace(/[^a-z0-9]+/gi, "-") + ".png";
  a.href = c.toDataURL();
  a.click();
}
