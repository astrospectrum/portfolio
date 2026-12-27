import { decorate, signature, type Point } from "./notes";
const form = document.querySelector<HTMLFormElement>("#sign")!;
const status = form.querySelector("p")!;
const submit = form.querySelector("button")!;
const entries = document.querySelector("#messages")!;
function localNotice(saved: boolean) {
  const link = document.createElement("a");
  link.href = "https://www.astrospectrum.art/guestbook";
  link.textContent = "Open the live guestbook ↗";
  status.replaceChildren(
    saved
      ? "Saved locally. This note won’t appear in the live review queue. "
      : "This preview saves notes on this computer only. ",
    link,
  );
}
const ink: Point[] = [];
const pad = signature(ink, true);
const erase = document.createElement("button");
erase.type = "button";
erase.textContent = "Clear signature";
erase.onclick = () => {
  ink.length = 0;
  pad.dispatchEvent(new Event("erase"));
};
const extra = document.createElement("details");
extra.innerHTML =
  '<summary>Optional website, avatar & signature</summary><label>Website<input type="url" name="website" placeholder="https://" pattern="https://.*" maxlength="600"></label><label>Avatar image URL<input type="url" name="avatar" placeholder="https://" pattern="https://.*" maxlength="600"></label><small>Draw below. These details become public if approved.</small>';
extra.append(pad, erase);
submit.before(extra);
async function load() {
  try {
    const res = await fetch("/api/guestbook");
    if (!res.ok) throw Error();
    const data = await res.json();
    if (Array.isArray(data) && data.length)
      void import("./universe").then((m) => m.universe(data, entries));
    for (const item of data) {
      const row = document.createElement("div");
      row.className = "community";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const time = document.createElement("small");
      time.textContent = new Date(item.date).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
        day: "numeric",
      });
      name.append(time);
      const text = document.createElement("p");
      text.textContent = item.message;
      row.append(name, text);
      const body = document.createElement("div");
      text.replaceWith(body);
      body.append(text);
      decorate(body, name, item);
      if (!res.headers.has("X-Guestbook-Storage")) {
        const heart = document.createElement("button");
        heart.textContent = "♡ " + (item.hearts || 0);
        heart.setAttribute("aria-label", "Like this note");
        heart.onclick = async () => {
          heart.disabled = true;
          try {
            const r = await fetch("/api/guestbook", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Reaction": "heart",
              },
              body: JSON.stringify({ heart: item.id }),
            });
            if (r.status === 429) {
              heart.textContent = "Already liked today";
              return;
            }
            if (!r.ok) throw Error();
            heart.textContent = "♥ " + (await r.json()).hearts;
          } catch {
            heart.disabled = false;
            heart.textContent = "Try again";
          }
        };
        body.append(heart);
      }
      entries.append(row);
    }
    if (!data.length) entries.textContent = "No published notes yet.";
    if (res.headers.get("X-Guestbook-Storage") === "local") localNotice(false);
    else status.textContent = "";
    submit.disabled = false;
  } catch {
    status.innerHTML =
      'The guestbook is offline. <a href="/contact">Contact me directly ↗</a>';
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Retry";
    retry.onclick = () => {
      status.textContent = "Loading…";
      void load();
    };
    status.append(" ", retry);
  }
}
form.onsubmit = async (e) => {
  e.preventDefault();
  submit.disabled = true;
  try {
    const response = await fetch("/api/guestbook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), ink }),
    });
    if (!response.ok) {
      status.textContent =
        response.status === 429
          ? "Please wait a minute before sending another note."
          : response.status >= 500
            ? "The guestbook is offline. Your note is still here."
            : "Check your name, message and any HTTPS links.";
      return;
    }
    if (
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !document.documentElement.classList.contains("lite")
    ) {
      const meteor = document.createElement("div");
      meteor.ariaHidden = "true";
      meteor.style.cssText =
        "position:fixed;z-index:1000;pointer-events:none;top:14vh;right:-36vw;width:32vw;height:2px;background:linear-gradient(90deg,#ff5a16,transparent);filter:drop-shadow(0 0 6px #ff9859);rotate:-21deg";
      document.body.append(meteor);
      meteor.animate(
        [
          { translate: "0 0", opacity: 0 },
          { opacity: 1, offset: 0.38 },
          { translate: "-140vw 54vw", opacity: 0 },
        ],
        { duration: 1500, easing: "ease-out" },
      ).onfinish = () => meteor.remove();
    }
    if (response.headers.get("X-Guestbook-Storage") === "local") {
      localNotice(true);
      return;
    }
    form.reset();
    erase.click();
    extra.open = false;
    status.textContent = "Thanks! Your note is waiting for review.";
  } catch {
    status.textContent = "Connection failed. Your note is still here.";
  } finally {
    submit.disabled = false;
  }
};
void load();
export {};
