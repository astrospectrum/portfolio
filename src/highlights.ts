import { library, custom, type Title } from "./library";
import { record } from "./tracker";
export function highlights() {
  let items: Title[] = [];
  const box = document.createElement("details");
  box.className = "highlights";
  box.innerHTML =
    '<summary>Year in review & personal picks</summary><div class="recap"><div><select aria-label="Year in review"></select><h2></h2><p></p><button type="button">Save share card ↓</button></div><div class="picks"></div></div>';
  document.querySelector('section[aria-label="Collection"]')!.after(box);
  const jump = document.createElement("button");
  jump.className = "picks-jump";
  jump.textContent = "View personal picks ↓";
  jump.onclick = () => {
    box.open = true;
    if (!document.body.classList.contains("immersive"))
      box.scrollIntoView({ block: "start" });
    box.querySelector("summary")!.focus({ preventScroll: true });
  };
  document.querySelector(".cover")!.after(jump);
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      box.open &&
      !document.querySelector("dialog[open]")
    ) {
      box.open = false;
      jump.focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (
      box.open &&
      document.body.classList.contains("immersive") &&
      !box.contains(e.target as Node) &&
      e.target !== jump
    )
      box.open = false;
  });
  const year = box.querySelector("select")!;
  function refresh() {
    items = Array.from(library.values());
    year.replaceChildren();
    const years = [
      ...new Set(items.map((t) => t.year).filter((y): y is number => !!y)),
    ].sort((a, b) => b - a);

    for (const y of years) year.add(new Option(String(y)));
    year.add(new Option("All years", "all"));
  }
  refresh();
  function draw() {
    if (!box.open) return;
    const subset = items.filter(
      (t) => year.value === "all" || t.year === Number(year.value),
    );
    const ranked = subset
      .filter((t) => t.rating === 10)
      .sort((a, b) => (a.rank ?? 11) - (b.rank ?? 11))
      .slice(0, 10);
    const heading = box.querySelector("h2")!,
      summary = box.querySelector("p")!;
    heading.textContent = subset.length
      ? subset.length + (subset.length === 1 ? " title" : " titles")
      : "No dated titles yet";
    const favorites = subset.filter((t) => t.favorite);
    const best = subset
      .slice()
      .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))[0];
    summary.textContent = subset.length
      ? favorites.length +
        " favorites · " +
        subset.filter((t) => t.rating === 10).length +
        " perfect scores" +
        (best?.rating ? " · Highest rated: " + best.title : "")
      : "Choose All years to explore the full collection.";
    const picks = box.querySelector(".picks")!;
    picks.replaceChildren();
    function group(
      label: string,
      rows: Title[],
      caption: (t: Title, i: number) => string,
    ) {
      if (!rows.length) return;
      const h = document.createElement("h3");
      h.textContent = label;
      picks.append(h);
      rows.forEach((t, i) => {
        const a = document.createElement("a");
        a.href =
          "/shelf?title=" +
          (custom.get(t.title) ?? [...library].find(([, v]) => v === t)?.[0]);
        a.textContent = caption(t, i);
        picks.append(a);
      });
    }
    group("Masterpieces · Top 10", ranked, (t, i) => i + 1 + ". " + t.title);
    group(
      "Favorite characters",
      items.filter((t) => t.character),
      (t) => t.character + " · " + t.title,
    );
    group(
      "Lines I kept",
      items.filter((t) => t.quote),
      (t) => "“" + t.quote + "” · " + t.title,
    );
    const shared = items.filter((t) => record(t.title).favorite && t.favorite);
    const also = items
      .filter(
        (t) =>
          !record(t.title).favorite &&
          t.favorite &&
          shared.some((s) => s.category === t.category),
      )
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    if (!shared.length || !also.length) {
      const tip = document.createElement("p");
      tip.textContent = shared.length
        ? "You’ve saved all my favorites in our shared categories."
        : "Mark a favorite we share to get recommendations here.";
      picks.append(tip);
    }
    group("Based on our shared favorites", also.slice(0, 3), (t) => t.title);
    const save = box.querySelector("button")!;
    save.disabled = !subset.length;
    save.onclick = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const c = canvas.getContext("2d")!;
      c.fillStyle = "#181819";
      c.fillRect(0, 0, 1080, 1350);
      c.fillStyle = "#ff642f";
      c.beginPath();
      c.arc(886, 175, 94, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff9ec";
      c.font = "40px monospace";
      c.fillText("THE SHELF   /   " + year.selectedOptions[0].text, 72, 132);
      c.font = "bold 134px sans-serif";
      c.fillText(heading.textContent!, 72, 414, 940);
      c.font = "46px sans-serif";
      c.fillText(favorites.length + " favorites", 76, 506);
      c.font = "42px sans-serif";
      subset
        .slice()
        .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
        .slice(0, 6)
        .forEach((t, i) => {
          c.fillText(t.title, 76, 660 + i * 86, 740);
          c.fillText(String(t.rating ?? "—"), 890, 660 + i * 86);
        });
      c.fillStyle = "#ff8455";
      c.fillText("astrospectrum.art/shelf", 76, 1260);
      const a = document.createElement("a");
      a.download = "shelf-" + year.value + ".png";
      a.href = canvas.toDataURL();
      a.click();
    };
  }
  year.onchange = draw;
  box.ontoggle = draw;
  document.querySelector("#viewer")?.addEventListener("close", draw);
  return refresh;
}
