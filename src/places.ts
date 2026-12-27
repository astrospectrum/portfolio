import { photos } from "./photos";
const deck = document.getElementById("instruments")!,
  stage = document.getElementById("installation")!;
function control(label: string, action: () => void, parent = deck) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  parent.append(b);
  return b;
}
function link(parent: HTMLElement, label: string, href: string) {
  const a = document.createElement("a");
  a.textContent = label;
  a.href = href;
  parent.append(a);
  return a;
}
function rooms() {
  const wings = ["Light", "Nature", "Architecture", "After Dark", "Silence"];
  const sets = [
    [0, 2, 6, 12, 14],
    [1, 8, 11, 22, 24],
    [3, 4, 7, 15, 17, 19],
    [5, 9, 13, 16, 18],
    [10, 20, 21, 23],
  ];
  async function enter(index: number) {
    const { exhibition } = await import("./exhibition");
    exhibition(
      photos,
      (id) => location.assign("/photography#" + id),
      sets[index],
      {
        index,
        name: wings[index],
        change: (step) => void enter((index + step + 5) % 5),
      },
    );
  }
  stage.className = "rooms";
  wings.forEach((name, i) => {
    const b = control("", () => void enter(i), stage);
    const img = new Image();
    img.src = photos[sets[i][0]].src;
    img.alt = "";
    const label = document.createElement("span");
    label.textContent = "0" + (i + 1) + "   /   " + name;
    b.append(img, label);
  });
  link(deck, "All photographs ↗", "/photography");
  link(deck, "Build a light table ↗", "/photography#table=");
}
rooms();
