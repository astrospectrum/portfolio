import { passport } from "./journey";
import { names, found } from "./secrets/archive";
import { photos } from "./photos";
export function showBook(total: number, visit: () => void) {
  const d = document.createElement("dialog");
  d.className = "booklet";
  d.ariaLabel = "Visitor passport";
  document.body.append(d);
  d.onclose = () => d.remove();
  function draw() {
    const data = passport();
    let on = false;
    try {
      on = !!localStorage.getItem("visitor-book");
    } catch {}
    d.innerHTML =
      '<form method="dialog"><button aria-label="Close passport">×</button></form><small>ASTROSPECTRUM &nbsp; / &nbsp; UZ</small><h2>Visitor passport</h2>';
    function action(label: string, fn: () => void) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = fn;
      d.append(b);
    }
    if (!on) {
      d.append(
        "Save the places, photographs and experiments you discover in this browser. You can erase your passport at any time.",
      );
      action("Start collecting", () => {
        try {
          localStorage.setItem("visitor-book", JSON.stringify(data));
          visit();
          draw();
        } catch {
          d.append("Storage is unavailable.");
        }
      });
      return;
    }
    d.append(
      "Since " +
        new Date(data.since).toLocaleDateString("en-GB", {
          dateStyle: "medium",
        }),
    );
    const lines = [
      ["Places", data.places.length, total],
      ["Secrets", found.size, names.length],
      ["Photographs", data.photo.length, photos.length],
      ["Experiments", data.lab.length, 9],
    ];
    for (const [label, count, max] of lines) {
      const p = document.createElement("p");
      p.textContent = label + " · " + count + " / " + max;
      const meter = document.createElement("progress");
      meter.max = Number(max);
      meter.value = Number(count);
      meter.ariaLabel = String(label);
      p.append(meter);
      d.append(p);
    }
    const awards = [
      ["Night Owl", data.night.length],
      ["Observer", data.photo.length >= 5],
      ["Secret Hunter", found.size >= 5],
      ["Explorer", data.places.length >= 5],
      ["Inventor", data.lab.length >= 4],
    ];
    for (const [title, won] of awards) {
      const stamp = document.createElement("i");
      stamp.textContent = String(title);
      stamp.classList.toggle("earned", !!won);
      d.append(stamp);
    }
    if (data.photo.length >= 5) {
      action("Save limited edition print", async () => {
        const img = new Image();
        img.src = "/lens/still-water.webp";
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 1440;
        canvas.height = 2560;
        const c = canvas.getContext("2d")!;
        c.fillStyle = "#ede6d7";
        c.fillRect(0, 0, 1440, 2560);
        c.drawImage(img, 700, 0, 840, 1440, 70, 70, 1300, 2229);
        c.fillStyle = "#252423";
        c.font = "52px monospace";
        c.fillText("STILL WATER    /    OBSERVER", 70, 2440);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/jpeg", 0.94);
        a.download = "observer.jpg";
        a.click();
      });
    } else
      d.append(
        document.createElement("p"),
        "View five photographs to unlock a print.",
      );
    if (data.places.length >= 5)
      action("Toggle copper theme", () => {
        const copper = document.documentElement.classList.toggle("copper");
        localStorage.setItem("passport-copper", String(copper));
      });
    else
      d.append(
        document.createElement("p"),
        "Visit five places to unlock copper.",
      );
    action("Erase passport", () => {
      if (confirm("Erase this passport on this device?")) {
        localStorage.removeItem("visitor-book");
        localStorage.removeItem("passport-copper");
        document.documentElement.classList.remove("copper");
        draw();
      }
    });
  }
  draw();
  d.showModal();
}
