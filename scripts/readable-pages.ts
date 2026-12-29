import { catalog } from "../src/catalog.ts";
import { watching, watchlist, reviews } from "../src/collection.ts";
import { paintings } from "../src/art/paintings.ts";
import { scenes } from "../src/lab/scenes.ts";
import { studies } from "../src/projects/cases.ts";
import { photos } from "../src/photos.ts";
import { names, readme } from "../src/os/system.ts";

export const escapeHTML = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const link = (url: string, text: string) =>
  `<a href="${escapeHTML(url)}">${escapeHTML(text)}</a>`;
const paragraph = (text: string) => `<p>${escapeHTML(text)}</p>`;
const heading = (text: string) => `<h2>${escapeHTML(text)}</h2>`;
export function readingView(title: string, body: string) {
  return `<article id="reading-view">
  ${link("/", "Sardor Sunatullayev")}
  <h1>${escapeHTML(title)}</h1>
  ${body}
  <p>${link("/projects", "Projects")} · ${link("/photography", "Photography")} · ${link("/lab", "The Lab")} · ${link("/art", "Art")} · ${link("/os", "SardorOS")} · ${link("/shelf", "The Shelf")}</p>
  </article>`;
}

// Generate from the same content as the interactive views. No user-agent checks.
function content(route: string) {
  switch (route) {
    case "projects":
      return readingView(
        "Selected work",
        studies
          .map(
            (s) =>
              heading(s.name.join("")) +
              paragraph(s.role) +
              paragraph(s.problem) +
              paragraph(s.decision) +
              paragraph(s.result) +
              paragraph(s.stack.join(" · ")) +
              link(s.url, s.visit) +
              " · " +
              link(s.repo, "Source code"),
          )
          .join(""),
      );
    case "photography":
      return readingView(
        "Photography",
        photos
          .map(
            (p) =>
              heading(p.title) +
              paragraph(p.series + " · " + p.location) +
              paragraph(p.note) +
              link(p.src, p.alt),
          )
          .join(""),
      );
    case "art":
      return readingView(
        "Five Ways of Seeing",
        paragraph(
          "A traveler in red crosses five AI-generated interpretations of mountain landscapes.",
        ) +
          paintings
            .map(
              (p) =>
                `<section id="painting-${p.id}">${heading(p.title)}${paragraph(p.style)}${paragraph(p.note)}${link("/art/" + p.id + ".webp", p.alt)}</section>`,
            )
            .join(""),
      );
    case "lab":
      return readingView(
        "The Lab",
        paragraph(
          "Eight interactive experiments in light, motion and sound. Enable JavaScript to run the simulations.",
        ) +
          scenes
            .map(
              ([title, , note], i) =>
                heading(title) +
                paragraph(note) +
                link("/lab/" + i + ".webp", "View " + title),
            )
            .join(""),
      );
    case "os":
      return readingView(
        "SardorOS",
        paragraph(readme) +
          paragraph(
            "SardorOS is my interactive desktop. Open Terminal and type help to explore its commands, play a tape, or try Snake, Brick Break and Pairs.",
          ) +
          heading("Desktop apps") +
          paragraph(Object.values(names).join(" · ")) +
          link("/os/dusk.webp", "Pixel dusk wallpaper"),
      );
    case "shelf":
      return readingView(
        "The Shelf",
        paragraph(
          "My films, series, animation and games. I revisit my scores after a week to see what stayed with me.",
        ) +
          [...new Set(catalog.map((t) => t.category))]
            .map(
              (category) =>
                heading(category) +
                "<ul>" +
                catalog
                  .filter((t) => t.category === category)
                  .map((t) => {
                    const label = watching.includes(t.title)
                      ? "Currently watching"
                      : watchlist.includes(t.title)
                        ? "Watchlist"
                        : t.rating != null
                          ? t.rating + "/10"
                          : "Unrated";
                    return (
                      "<li>" +
                      link("/shelf/" + t.id, t.title) +
                      " · " +
                      label +
                      "</li>"
                    );
                  })
                  .join("") +
                "</ul>",
            )
            .join(""),
      );
  }
}

export function withReadingView(html: string, route: string) {
  const article = content(route);
  if (!article) return html;
  return html
    .replace(
      "</head>",
      `<style>
    @media (scripting:enabled){#reading-view{display:none}}
    </style><noscript><style>
    html:root,html:root body{overflow:auto!important;height:auto!important;background:#f6f1e9!important;color:#181613!important;display:block!important;position:static!important;touch-action:auto!important}
    body > :not(#reading-view){display:none!important}
    #reading-view{display:block;margin:auto;max-width:65ch;padding:5vw;font:17px/1.6 system-ui,sans-serif;overflow-wrap:anywhere;text-align:left}
    #reading-view :is(h1,h2,p,ul,li,a){all:revert;font-family:inherit}
    #reading-view h1{line-height:1.1}
    #reading-view h2{margin:2em 0 .5em;line-height:1.2}
    #reading-view a{color:#913515;text-decoration:underline}
    </style></noscript></head>`,
    )
    .replace("</body>", () => article + "\n</body>");
}

export function titleReadingView(title: string, desc: string, id: string) {
  return readingView(
    title,
    paragraph(desc) +
      (reviews[title] ? paragraph(reviews[title]) : "") +
      link("/posters/" + id + ".webp", "View poster"),
  );
}
