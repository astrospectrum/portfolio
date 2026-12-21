import { audioContext } from "../opening";
import shutterUrl from "./dslr.wav";

// Three consecutive slots of isolated DSLR releases, trimmed and faded.
// Smial, CC0 — https://commons.wikimedia.org/wiki/File:Auslösegeräusch_SLR_Serienaufnahme_bis_Puffer_voll.oga
const takeDuration = 0.22;

export function cameraAudio(button: HTMLButtonElement) {
  const ambient = document.querySelector<HTMLButtonElement>("#sound")!;
  const masterOn = () => ambient.getAttribute("aria-pressed") === "true";
  const key = "portfolio-camera-sound";
  let enabled = false,
    solo: AudioContext | undefined,
    recording: Promise<AudioBuffer> | undefined;
  let take = 0;

  function load(ctx: AudioContext) {
    return (recording ??= fetch(shutterUrl)
      .then((response) => {
        if (!response.ok) throw Error("Shutter recording unavailable");
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch((error) => {
        recording = undefined;
        throw error;
      }));
  }
  let last = -Infinity;
  function update(on: boolean) {
    enabled = on && !!window.AudioContext;
    button.setAttribute("aria-pressed", String(enabled));
    const label = enabled ? "Shutter on" : "Shutter off";
    button.querySelector("span")!.textContent = label;
    button.setAttribute("aria-label", label);
  }
  function sync() {
    let allowed = true;
    try {
      allowed = localStorage.getItem(key) !== "off";
    } catch {}
    update(masterOn() && allowed);
    if (enabled) void load(audioContext()).catch(() => update(false));
  }
  sync();
  const followAmbient = new MutationObserver(sync);
  followAmbient.observe(ambient, {
    attributes: true,
    attributeFilter: ["aria-pressed"],
  });
  button.disabled = !window.AudioContext;
  function context() {
    return solo ?? (masterOn() ? audioContext() : undefined);
  }
  function confirm() {
    if (!enabled) return;
    const ctx = context();
    if (!ctx || ctx.state !== "running" || performance.now() - last < 250)
      return;
    const tone = ctx.createOscillator(),
      volume = ctx.createGain(),
      now = ctx.currentTime;
    tone.frequency.value = 1568;
    volume.gain
      .setValueAtTime(0, now)
      .linearRampToValueAtTime(0.027, now + 0.005)
      .exponentialRampToValueAtTime(0.0001, now + 0.075);
    tone.connect(volume).connect(ctx.destination);
    tone.start();
    tone.stop(now + 0.08);
  }
  button.onclick = async () => {
    // After an explicit choice the two switches operate independently.
    followAmbient.disconnect();
    update(!enabled);
    try {
      localStorage.setItem(key, enabled ? "on" : "off");
    } catch {}
    if (!enabled) return;
    // A deliberate camera-only opt-in must not start the ambient soundtrack.
    try {
      solo ??= new AudioContext();
      await Promise.all([solo.resume(), load(solo)]);
      confirm();
    } catch {
      update(false);
    }
  };
  return {
    confirm,
    async shutter() {
      if (!enabled || document.hidden || performance.now() - last < 480) return;
      const ctx = context();
      if (!ctx || ctx.state !== "running") return;
      const shot = (last = performance.now());
      try {
        const buffer = await load(ctx);
        // Skip a late first load instead of playing out of sync with the curtain.
        if (
          !enabled ||
          document.hidden ||
          last !== shot ||
          performance.now() - shot > 90
        )
          return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0, take * takeDuration, takeDuration);
        take = (take + 1) % 3;
      } catch {
        update(false);
      }
    },
  };
}
