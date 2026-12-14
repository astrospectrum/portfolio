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
function signIn(configured: boolean, expired = false) {
  clear();
  gate.hidden = false;
  gate.querySelector("a")!.hidden = !configured;
  const retry = new URLSearchParams(location.search).get("retry");
  const messages = new Map([
    ["expired", "The sign-in request expired. Start again in this tab."],
    ["configuration", "Google couldn’t confirm this site’s sign-in settings."],
    ["google", "Google sign-in couldn’t finish. Start again with Google."],
    [
      "verification",
      "The server couldn’t verify Google’s response. Try again shortly.",
    ],
    [
      "database-url",
      "The database address is invalid. Check DATABASE_URL in Vercel and redeploy.",
    ],
    [
      "database",
      "The review database couldn’t save the sign-in. Try again shortly.",
    ],
  ]);
  notice.textContent = !configured
    ? "Sign-in is unavailable until the server is configured."
    : location.hash === "#signed-in"
      ? "The browser didn’t keep the sign-in. Allow cookies for this site and try again."
      : expired
        ? "Your session expired. Sign in again."
        : retry
          ? (messages.get(retry) ??
            "Unable to complete sign-in. Please try again.")
          : "";
}
async function refresh(action = "", id = "") {
  if (busy) return;
  busy = true;
  queue.inert = true;
  notice.textContent = action ? "Saving…" : "Checking sign-in…";
  try {
    if (!data && !action) {
      const check = await fetch("/api/admin?session=1", { cache: "no-store" });
      if (!check.ok) throw Error();
      const { authenticated, configured } = await check.json();
      if (!authenticated) return signIn(configured);
      if (location.hash === "#signed-in" || location.search)
        history.replaceState(null, "", location.pathname);
    }
    if (action) {
      const response = await fetch(
        "/api/admin?" + new URLSearchParams({ action, id }),
        { method: "POST", headers: { "X-Portfolio-Action": "moderate" } },
      );
      if (response.status === 401)
        return signIn((await response.json()).configured, true);
      if (response.ok && action === "logout") return signIn(true);
      if (!response.ok && response.status !== 404) throw Error();
    }
    const response = await fetch("/api/admin", { cache: "no-store" });
    if (response.status === 401)
      return signIn((await response.json()).configured, true);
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
