import { sea } from "./sea";

export const opening = document.querySelector<
  HTMLDialogElement & { earlyAudio?: AudioContext }
>("#opening")!;
let context = opening.earlyAudio;
export function audioContext() {
  return (context ??= new AudioContext());
}

function overture() {
  const audio = audioContext();
  [110, 164.81, 329.63, 493.88, 659.25].forEach((hz, i) => {
    const tone = audio.createOscillator(),
      envelope = audio.createGain(),
      pan = audio.createStereoPanner();
    const start = audio.currentTime + i * 0.105;
    tone.frequency
      .setValueAtTime(hz * 0.984, start)
      .exponentialRampToValueAtTime(hz, start + 0.35);
    pan.pan.value = [0, -0.4, 0.45, -0.7, 0.7][i];
    envelope.gain
      .setValueAtTime(0, start)
      .linearRampToValueAtTime(0.065 / (1 + i * 0.6), start + 0.22)
      .exponentialRampToValueAtTime(0.0001, start + 2.6);
    tone.connect(envelope).connect(pan).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 2.65);
  });
}

export function setupOpening(sound: HTMLElement, reduced: boolean) {
  if (window !== top) return;
  const key = "portfolio-sound";
  if (location.pathname === "/" && location.search.includes("intro"))
    opening.addEventListener(
      "close",
      () => {
        const url = new URL(location.href);
        url.searchParams.delete("intro");
        history.replaceState(history.state, "", url);
      },
      { once: true },
    );
  new MutationObserver(() => {
    try {
      localStorage.setItem(
        key,
        sound.getAttribute("aria-pressed") === "true" ? "on" : "off",
      );
    } catch {}
  }).observe(sound, { attributes: true, attributeFilter: ["aria-pressed"] });
  if (!opening.open) {
    let restore = opening.returnValue === "on";
    try {
      restore ||= localStorage.getItem(key) === "on";
    } catch {}
    if (restore && window.AudioContext) {
      sound.click();
      // A fresh document may need a new gesture before playback can resume.
      const retry = () => {
        if (
          context?.state === "suspended" &&
          sound.getAttribute("aria-pressed") === "true"
        )
          void context.resume();
        window.removeEventListener("pointerup", retry);
        window.removeEventListener("keydown", retry);
      };
      window.addEventListener("pointerup", retry);
      window.addEventListener("keydown", retry);
    }
    return;
  }
  const ready = () => {
    const status = opening.querySelector(".film-status")!;
    status.classList.add("ready");
    status.querySelector("span")!.textContent = "Ready";
  };
  if (document.readyState === "complete") ready();
  else window.addEventListener("load", ready, { once: true });
  opening.classList.toggle("mountain-opening", location.pathname === "/" && !reduced);
  sea(opening, reduced || document.documentElement.classList.contains("lite"));
  const form = opening.querySelector("form")!;
  if (location.pathname === "/" && !reduced) {
    const skip = document.createElement("button");
    skip.type = "button";
    skip.textContent = "Skip intro";
    skip.className = "skip-reel";
    skip.onclick = () => {
      opening.returnValue = "off";
      opening.close();
    };
    opening.querySelector(".film-header")!.append(skip);
  }
  if (opening.dataset.autoplay) {
    const timer = window.setTimeout(() => {
      if (opening.open && !opening.returnValue)
        form.requestSubmit(
          form.querySelector<HTMLButtonElement>('[value="off"]')!,
        );
    }, 3100);
    opening.addEventListener("close", () => clearTimeout(timer), {
      once: true,
    });
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    if (opening.returnValue) return;
    const value = (e.submitter as HTMLButtonElement)?.value || "off";
    opening.returnValue = value;
    try {
      localStorage.setItem(key, value === "on" ? "on" : "off");
    } catch {}
    if (value === "on" && window.AudioContext) {
      sound.click();
      if (context?.createStereoPanner) overture();
    }
    if (reduced) {
      opening.close();
      return;
    }
    opening.classList.add("leaving");
    const ease = "cubic-bezier(.65,0,.2,1)";
    for (const el of opening.querySelectorAll(".listen,.film-header")) {
      el.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.08)" }], {
        duration: 360,
        fill: "forwards",
        easing: "ease-in",
      });
    }
    opening
      .querySelector(".sky")!
      .animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(2.6)", filter: "brightness(2.4)" },
        ],
        { duration: 940, easing: ease, fill: "forwards" },
      );
    const reveal = opening.animate(
      [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(54% 0 46% 0)" }],
      { duration: 720, delay: 230, easing: ease, fill: "forwards" },
    );
    reveal.onfinish = () => opening.close();
  };
}
