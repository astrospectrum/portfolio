import { decorate, type Entry } from "./notes";
import { studio, resetStudio, updateCount } from "./studio";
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
  document.getElementById("frame-monitor")?.remove();
  resetStudio();
  data = undefined;
  notes.replaceChildren();
  queue.hidden = logout.hidden = gate.hidden = true;
}
function draw() {
  if (!data) return;
  updateCount(data.pending.length);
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
    const author = document.createElement("strong");
    author.textContent = item.name;
    heading.append(author, date);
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
    article.append(heading, p);
    decorate(article, author, item, true);
    article.append(controls);
    if (selected === "published") {
      const answer = document.createElement("button");
      answer.textContent = item.reply ? "Edit reply" : "Reply";
      const editor = document.createElement("form");
      editor.className = "editor";
      editor.hidden = true;
      const text = document.createElement("textarea");
      text.value = item.reply || "";
      text.maxLength = 1000;
      text.setAttribute("aria-label", "Reply as Sardor");
      text.placeholder = "Write a public reply…";
      const save = document.createElement("button");
      save.className = "solid";
      save.textContent = "Publish reply";
      const actions = document.createElement("div");
      actions.append(save);
      if (item.reply) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove reply";
        remove.onclick = () => {
          if (confirm("Remove your public reply?"))
            void refresh("reply", item.id, "");
        };
        actions.append(remove);
      }
      editor.append(text, actions);
      article.append(editor);
      editor.onsubmit = (e) => {
        e.preventDefault();
        if (text.value.trim()) void refresh("reply", item.id, text.value);
      };
      answer.onclick = () => {
        editor.hidden = !editor.hidden;
        answer.textContent = editor.hidden
          ? item.reply
            ? "Edit reply"
            : "Reply"
          : "Cancel";
        if (!editor.hidden) text.focus();
      };
      controls.append(answer, "♡ " + (item.hearts || 0));
    }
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
async function refresh(action = "", id = "", text = "") {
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
        {
          method: "POST",
          headers: {
            "X-Portfolio-Action": "moderate",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text }),
        },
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
    logout.hidden = false;
    studio(() => signIn(true, true));
    let monitor = document.getElementById("frame-monitor");
    if (!monitor) {
      monitor = document.createElement("details");
      monitor.id = "frame-monitor";
      logout.parentElement!.after(monitor);
      monitor.innerHTML = "<summary>Performance · This tab</summary>";
      try {
        for (const key of Object.keys(sessionStorage).filter((k) =>
          k.startsWith("frame-log-"),
        )) {
          const sample = JSON.parse(sessionStorage.getItem(key)!);
          const row = document.createElement("p");
          row.textContent =
            key.slice(10) +
            " · " +
            sample.fps +
            " fps · " +
            sample.slow +
            " slow frames · " +
            sample.load +
            " ms to DOM ready" +
            (sample.lcp ? " · LCP " + sample.lcp + " ms" : "") +
            (sample.shift !== undefined
              ? " · Layout shift " + sample.shift
              : "") +
            (sample.worst ? " · Longest input " + sample.worst + " ms" : "") +
            (sample.eco ? " · Adaptive Lite" : "");
          monitor.append(row);
        }
      } catch {}
      monitor.append(
        "Samples cover four seconds after page load. Visit public pages in this tab to collect readings.",
      );
    }
    draw();
    notice.textContent = "";
  } catch {
    if (data) {
      notice.textContent =
        "Connection lost. Your edits are still here. Try again.";
      return;
    }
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
setInterval(() => {
  if (
    data &&
    !document.hidden &&
    !busy &&
    !notes.querySelector("form:not([hidden])")
  )
    void refresh();
}, 60000);
document.addEventListener("visibilitychange", () => {
  if (
    document.visibilityState === "visible" &&
    data &&
    !notes.querySelector("form:not([hidden])")
  )
    void refresh();
});
window.addEventListener("pagehide", clear);
window.addEventListener("pageshow", () => refresh());
if (document.readyState === "complete") void refresh();
export {};
