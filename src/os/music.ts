import { glyph } from "./icons";
import { read, save, type System } from "./system";

const tapes = [
  {
    title: "Lake at Dusk",
    base: 48,
    beat: 0.48,
    melody: [19, 23, 26, 23, 21, 19, 14, 16],
    bass: [0, -3, 5, 7],
  },
  {
    title: "Blue Hour",
    base: 45,
    beat: 0.63,
    melody: [12, 19, 24, 26, 27, 26, 19, 15],
    bass: [0, 3, -2, -5],
  },
  {
    title: "Last Train",
    base: 50,
    beat: 0.34,
    melody: [19, 24, 28, 31, 28, 26, 24, 19],
    bass: [0, 7, 9, 5],
  },
  {
    title: "Rooftop Demo",
    base: 43,
    beat: 0.53,
    melody: [24, 31, 36, 28, 26, 23, 19, 16],
    bass: [0, 5, 7, -3],
  },
];
let ctx: AudioContext | undefined,
  master: GainNode,
  source: AudioBufferSourceNode | undefined;
let analyser: AnalyserNode;
let track = 0,
  offset = 0,
  started = 0;
let volume = Number(read("volume", "0.48"));
const duration = () => tapes[track].beat * 64;
const position = () =>
  source && ctx ? (ctx.currentTime - started) % duration() : offset;
let buffer: AudioBuffer | undefined;
// Render a seamless stereo tape locally. Wrap note tails into the start of the loop.
function compose(audio: AudioContext) {
  const rate = 24000,
    length = Math.round(rate * duration());
  const data = audio.createBuffer(2, length, rate);
  const { base, bass, melody, beat } = tapes[track];
  for (let i = 0; i < 64; i++) {
    const root = base + bass[Math.floor(i / 8) % 4];
    const pluck = melody[(i + (i >= 32 ? 3 : 0)) % 8];
    function tone(
      note: number,
      level: number,
      delay: number,
      decay: number,
      pan: number,
    ) {
      const hz = 440 * Math.pow(2, (note - 69) / 12);
      const l = data.getChannelData(0),
        r = data.getChannelData(1);
      const start = Math.round((i + delay) * beat * rate);
      for (let n = 0; n < rate * decay * 5; n++) {
        const t = n / rate,
          x = t * hz * 2 * Math.PI;
        const sample =
          level *
          (Math.sin(x) + 0.17 * Math.sin(x * 2.003)) *
          Math.exp(-t / decay) *
          Math.min(1, t * 55) *
          Math.min(1, (decay * 5 - t) * 16);
        const k = (start + n) % length;
        l[k] += sample * (1 - pan);
        r[k] += sample * (1 + pan);
      }
    }
    if (i % 4 === 0) tone(root - 12, 0.19, 0, beat * 1.5, 0);
    if (i % 2 === 0) tone(root + 7, 0.075, 0.01, beat * 1.3, -0.3);
    if (i % 8 !== 7) {
      tone(root + pluck, 0.125, 0, beat * 0.63, 0.25);
      tone(root + pluck, 0.045, 1.5, beat * 0.72, -0.48);
    }
  }
  return data;
}
function pause() {
  offset = position();
  source?.stop();
  source = undefined;
  document.querySelector<HTMLElement>("#playing")!.hidden = true;
}
function play() {
  ctx ??= new AudioContext();
  void ctx.resume();
  if (!master) {
    master = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    master.connect(analyser).connect(ctx.destination);
  }
  master.gain.value = volume;
  if (source) pause();
  buffer ??= compose(ctx);
  source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(master);
  started = ctx.currentTime - offset;
  source.start(0, offset);
  document.querySelector<HTMLElement>("#playing")!.hidden = false;
}
export function volumeControl() {
  return (
    '<label class="volume">Volume <input type="range" min="0" max="100" value="' +
    Math.round(volume * 100) +
    '"></label>'
  );
}
export function masterControl() {
  const update = () => {
    document.querySelector("[data-menu=sound]")!.innerHTML = glyph(
      volume ? "sound" : "muted",
    );
    document
      .querySelectorAll<HTMLInputElement>(".volume input")
      .forEach((el) => (el.value = String(volume * 100)));
  };
  update();
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || !el.matches(".volume input"))
      return;
    volume = Number(el.value) / 100;
    if (master && ctx)
      master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
    save("volume", String(volume));
    update();
  });
}
export function music(host: HTMLElement, os: System, index?: number) {
  host.innerHTML =
    '<div class="deck"><div class="cassette"><b></b><div class="reels"><i></i><i></i></div></div><canvas width="240" height="32" aria-hidden="true"></canvas><h2></h2><small>ORIGINAL SYNTH LOOPS</small><input class="seek" aria-label="Track position" type="range" step=".01" min="0"><div class="transport">' +
    ["prev", "play", "next"]
      .map(
        (key) => '<button aria-label="' + key + '">' + glyph(key) + "</button>",
      )
      .join("") +
    "</div>" +
    volumeControl() +
    "</div>";
  const seek = host.querySelector<HTMLInputElement>(".seek")!;
  const [prev, toggle, next] = host.querySelectorAll("button");
  function update() {
    host.querySelector("h2")!.textContent = tapes[track].title;
    host.querySelector("b")!.textContent = "SS  /  0" + (track + 1);
    host.style.setProperty(
      "--tape",
      ["#ffa1cc", "#95c1ff", "#ffab79", "#8ee8cf"][track],
    );
    host.classList.toggle("spinning", !!source);
    toggle.innerHTML = glyph(source ? "pause" : "play");
    toggle.setAttribute("aria-label", source ? "Pause" : "Play");
    seek.max = String(duration());
    seek.value = String(position());
    syncMeter();
  }
  function select(i: number) {
    const playing = !!source;
    pause();
    const count = os.found.has(1) ? 4 : 3;
    track = (i + count) % count;
    offset = 0;
    buffer = undefined;
    if (playing) play();
    update();
  }
  prev.onclick = () => select(track - 1);
  next.onclick = () => select(track + 1);
  toggle.onclick = () => {
    if (source) pause();
    else play();
    update();
  };
  seek.oninput = () => {
    const playing = !!source;
    pause();
    offset = Number(seek.value) % duration();
    if (playing) play();
  };
  const meter = host.querySelector("canvas")!.getContext("2d")!;
  const values = new Uint8Array(512);
  // Keep playback independent of the meter when the deck is minimized.
  let timer = 0;
  let visible = false;
  let silent = false;
  function paintMeter() {
    if (!seek.isConnected) return dispose();
    if (silent && !source) return;
    silent = !source;
    if (source && !seek.matches(":active")) seek.value = String(position());
    if (document.body.classList.contains("still")) return;
    if (source) analyser.getByteFrequencyData(values);
    meter.clearRect(0, 0, 240, 32);
    meter.fillStyle = "#ffead5";
    for (let i = 0; i < 40; i++) {
      const height = source
        ? 2 + Math.round(values[Math.abs(20 - i)] / 18) * 2
        : 2;
      meter.fillRect(i * 6, 16 - height / 2, 4, height);
    }
  }
  function syncMeter() {
    clearInterval(timer);
    if (!visible || document.hidden) return;
    paintMeter();
    if (source) timer = window.setInterval(paintMeter, 80);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMeter();
  });
  const panel = host.closest(".window")!;
  function dispose() {
    clearInterval(timer);
    observer.disconnect();
    document.removeEventListener("visibilitychange", syncMeter);
    panel.removeEventListener("dispose", dispose);
    host.removeEventListener("remount", dispose);
  }
  panel.addEventListener("dispose", dispose);
  host.addEventListener("remount", dispose);
  document.addEventListener("visibilitychange", syncMeter);
  if (index !== undefined) select(index);
  else update();
  observer.observe(seek);
}
export function stopTape() {
  pause();
}
