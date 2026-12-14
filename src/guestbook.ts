const form = document.querySelector<HTMLFormElement>("#sign")!;
const status = form.querySelector("p")!;
const submit = form.querySelector("button")!;
const entries = document.querySelector("#messages")!;
async function load() {
  try {
    const res = await fetch("/api/guestbook");
    if (!res.ok) throw Error();
    const data = await res.json();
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
      entries.append(row);
    }
    if (!data.length) entries.textContent = "No published notes yet.";
    status.textContent = "";
    submit.disabled = false;
  } catch {
    status.innerHTML =
      'The guestbook is offline. <a href="/contact">Contact me directly ↗</a>';
  }
}
form.onsubmit = async (e) => {
  e.preventDefault();
  submit.disabled = true;
  try {
    const response = await fetch("/api/guestbook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    if (!response.ok) {
      status.textContent =
        response.status === 429
          ? "Please wait a minute before sending another note."
          : "Couldn’t send your note. Check both fields and try again.";
      return;
    }
    form.reset();
    status.textContent = "Thanks! Your note is waiting for review.";
  } catch {
    status.textContent = "Connection failed. Your note is still here.";
  } finally {
    submit.disabled = false;
  }
};
void load();
export {};
