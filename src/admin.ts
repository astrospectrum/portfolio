type Entry = { id: string; date: string; message: string; name: string };
const get = (id: string) => document.getElementById(id)!;
const notice = get("notice"),
  gate = get("gate"),
  queue = get("queue"),
  notes = get("notes"),
  logout = get("logout");
const tabs = ["pending", "published"] as const;
let selected: (typeof tabs)[number] = "pending";
let data: { pending: Entry[]; published: Entry[] } | undefined;
let busy = false;
function clear() {
  data = undefined;
  notes.replaceChildren();
  queue.hidden = logout.hidden = gate.hidden = true;
}
function draw() {
  if (!data) return;
  notes.replaceChildren();
  for (const tab of tabs) {
    get(tab).textContent =
      (tab === "pending" ? "Pending" : "Published") + " " + data[tab].length;
    get(tab).setAttribute("aria-pressed", String(selected === tab));
  }
  for (const item of data[selected]) {
    const article = document.createElement("article");
    article.className = "entry";
    const heading = document.createElement("div");
    heading.className = "entry-heading";
    const date = document.createElement("small");
    date.textContent = new Date(item.date).toLocaleString();
    heading.append(item.name, date);
    const p = document.createElement("p");
    p.textContent = item.message;
    const controls = document.createElement("div");
    for (const action of selected === "pending"
      ? ["Approve", "Reject"]
      : ["Remove"]) {
      const button = document.createElement("button");
      button.textContent = action;
      if (action === "Approve") button.className = "solid";
      button.onclick = () => {
        if (
          action !== "Approve" &&
          !confirm(action + " this message permanently?")
        )
          return;
        void refresh(action.toLowerCase(), item.id);
      };
      controls.append(button);
    }
    article.append(heading, p, controls);
    notes.append(article);
  }
  if (!notes.childElementCount)
    notes.textContent =
      selected === "pending"
        ? "No messages waiting for review."
        : "No published messages.";
}
async function refresh(action = "", id = "") {
  if (busy) return;
  busy = true;
  queue.inert = true;
  notice.textContent = action ? "Saving…" : "Checking sign-in…";
  try {
    if (action) {
      const response = await fetch(
        "/api/admin?" + new URLSearchParams({ action, id }),
        { method: "POST", headers: { "X-Portfolio-Action": "moderate" } },
      );
      if (!response.ok && response.status !== 401 && response.status !== 404)
        throw Error();
    }
    const response = await fetch("/api/admin", { cache: "no-store" });
    if (response.status === 401) {
      clear();
      gate.hidden = false;
      const { configured } = await response.json();
      gate.querySelector("a")!.hidden = !configured;
      notice.textContent = !configured
        ? "Sign-in is unavailable until the server is configured."
        : location.search.includes("retry")
          ? "Unable to complete sign-in. Please try again."
          : "";
      return;
    }
    if (!response.ok) throw Error();
    data = await response.json();
    gate.hidden = true;
    queue.hidden = logout.hidden = false;
    draw();
    notice.textContent = "";
  } catch {
    clear();
    notice.textContent =
      "Couldn’t reach the review service. Reload to try again.";
  } finally {
    busy = false;
    queue.inert = false;
  }
}
for (const tab of tabs)
  get(tab).onclick = () => {
    selected = tab;
    draw();
  };
logout.onclick = () => refresh("logout");
get("refresh").onclick = () => refresh();
window.addEventListener("pagehide", clear);
window.addEventListener("pageshow", () => refresh());
if (document.readyState === "complete") void refresh();
export {};
