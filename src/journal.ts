import { read, type Article } from "./library";
void read<Article>("journal").then((entries) => {
  const anchor = document.querySelector("#stories article")!;
  for (const { id, value } of entries.sort((a, b) =>
    b.value.date.localeCompare(a.value.date),
  )) {
    const post = document.createElement("article");
    post.id = id;
    const date = document.createElement("time");
    date.dateTime = date.textContent = value.date;
    const body = document.createElement("div");
    const h = document.createElement("h2");
    h.textContent = value.title;
    const p = document.createElement("p");
    p.textContent = value.text;
    p.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere";
    body.append(h, p);
    post.append(date, body);
    anchor.before(post);
    if (location.hash === "#" + id) post.scrollIntoView();
  }
});
