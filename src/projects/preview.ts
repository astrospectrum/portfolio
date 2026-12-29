import { photos } from "../photos";
import type { CaseStudy } from "./cases";

const demo = document.querySelector<HTMLDialogElement>("#demo")!;
const host = demo.querySelector("section")!;
demo.querySelector("button")!.onclick = () => demo.close();
demo.onclose = () => host.replaceChildren();
demo.onclick = (e) => {
  if (e.target === demo) demo.close();
};

function room() {
  host.append(
    document
      .querySelector<HTMLTemplateElement>("#room")!
      .content.cloneNode(true),
  );
  const join = host.querySelector<HTMLButtonElement>(".join")!;
  const peer = host.querySelector<HTMLButtonElement>(".peer")!;
  const mic = host.querySelector<HTMLButtonElement>(".mic")!;
  const seats = host.querySelector<HTMLElement>(".participants")!;
  let connected = false,
    guest = false,
    muted = false;
  function update() {
    seats.classList.toggle("connected", connected);
    seats.classList.toggle("pair", guest);
    seats.querySelector("span")!.textContent = muted ? "You · Muted" : "You";
    host.querySelector("p")!.textContent = !connected
      ? "Ready to join"
      : guest
        ? "Peer connected · WebRTC"
        : "Access granted · Waiting for a guest";
    join.textContent = connected ? "Leave room" : "Join room";
    mic.disabled = peer.disabled = !connected;
    mic.textContent = muted ? "Unmute" : "Mute";
    mic.setAttribute("aria-pressed", String(muted));
    peer.textContent = guest ? "Remove guest" : "Add guest";
  }
  join.onclick = () => {
    connected = !connected;
    muted = guest = false;
    update();
  };
  peer.onclick = () => {
    guest = !guest;
    update();
  };
  mic.onclick = () => {
    muted = !muted;
    update();
  };
  update();
}

export function preview(data: CaseStudy) {
  demo.querySelector("strong")!.textContent = data.preview;
  if (data.id === "astrospectrum") return moderation();
  if (data.demo) {
    const frame = document.createElement("iframe");
    frame.title = data.preview;
    frame.src = data.demo;
    host.append(frame);
  } else room();
  demo.showModal();
}

// Local examples only. No uploads or live moderation requests.
document.querySelector<HTMLButtonElement>(".review-demo")!.onclick = moderation;
function moderation() {
  demo.querySelector("strong")!.textContent = "AstroSpectrum · Moderation demo";
  host.append(
    document
      .querySelector<HTMLTemplateElement>("#review")!
      .content.cloneNode(true),
  );
  const queue = host.querySelector(".review-items")!;
  const results = host.querySelector(".review-results")!;
  const gallery = host.querySelector(".result-gallery div")!;
  const hint = host.querySelector<HTMLElement>(".result-gallery p")!;
  const samples = photos.slice(0, 3);
  const flagged = new Set<number>();
  const checked = new Set<number>();
  samples.forEach((photo, index) => {
    const item = document.createElement("div");
    const img = new Image();
    img.src = photo.src.replace("/lens/", "/thumbs/");
    img.alt = photo.title;
    const copy = document.createElement("div");
    const status = document.createElement("small");
    status.setAttribute("role", "status");
    copy.append(photo.title, status);
    const action = document.createElement("button");
    action.textContent = "Submit";
    action.setAttribute("aria-label", "Submit " + photo.title + " for a simulated check");
    status.textContent = "Unchecked";
    action.onclick = () => {
      action.disabled = true;
      status.textContent = "Checking…";
      window.setTimeout(() => {
        if (!item.isConnected) return;
        checked.add(index);
        if (index === 1) flagged.add(index);
        else {
          hint.hidden = true;
          const sample = document.createElement("figure");
          const caption = document.createElement("figcaption");
          caption.textContent = photo.title;
          const image = new Image();
          image.alt = photo.alt;
          image.src = photo.src;
          sample.append(image, caption);
          gallery.append(sample);
        }
        status.textContent = flagged.has(index) ? "Simulated flag" : "No flags";
        action.textContent = "Checked";
        action.setAttribute("aria-label", "Checked " + photo.title);
        results.textContent =
          checked.size +
          " of " +
          samples.length +
          " checked · " +
          flagged.size +
          " flagged";
      }, 450);
    };
    item.append(img, copy, action);
    queue.append(item);
  });
  demo.showModal();
}
