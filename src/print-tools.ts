export function printTools(
  dialog: HTMLDialogElement,
  image: HTMLImageElement,
  stopCompare: () => void,
) {
  const controls = dialog.querySelector(".print-caption")!;
  const zoom = document.createElement("button"),
    sound = document.createElement("button");
  controls.append(zoom, sound);
  let x = 0,
    y = 0,
    scale = 1,
    lastX = 0,
    lastY = 0,
    series = "",
    audio: AudioContext | undefined;
  function position() {
    const w = image.clientWidth,
      h = image.clientHeight;
    const fit = Math.min(w / image.naturalWidth, h / image.naturalHeight);
    const limitX = Math.max(0, (image.naturalWidth * fit * scale - w) / 2) || 0;
    const limitY =
      Math.max(0, (image.naturalHeight * fit * scale - h) / 2) || 0;
    x = Math.max(-limitX, Math.min(limitX, x));
    y = Math.max(-limitY, Math.min(limitY, y));
    image.style.transform =
      scale === 1
        ? ""
        : "translate(" + x + "px," + y + "px) scale(" + scale + ")";
    image.style.touchAction = scale === 1 ? "" : "none";
    image.style.cursor = scale === 1 ? "zoom-in" : "grab";
    zoom.textContent = scale === 1 ? "Zoom +" : "Fit";
    dialog.classList.toggle("zoomed", scale > 1);
  }
  function reset() {
    x = y = 0;
    scale = 1;
    position();
  }
  zoom.onclick = () => {
    if (scale > 1) return reset();
    stopCompare();
    scale = Math.max(
      2,
      Math.min(
        8,
        Math.max(
          image.naturalWidth / image.clientWidth,
          image.naturalHeight / image.clientHeight,
        ),
      ),
    );
    position();
  };
  image.ondblclick = () => zoom.click();
  dialog.addEventListener(
    "keydown",
    (e) => {
      if (scale === 1 || !e.key.startsWith("Arrow")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      x += e.key === "ArrowLeft" ? 60 : e.key === "ArrowRight" ? -60 : 0;
      y += e.key === "ArrowUp" ? 60 : e.key === "ArrowDown" ? -60 : 0;
      position();
    },
    true,
  );
  window.addEventListener("resize", () => {
    if (dialog.open) position();
  });
  image.onpointerdown = (e) => {
    if (scale === 1) return;
    image.setPointerCapture(e.pointerId);
    lastX = e.clientX;
    lastY = e.clientY;
  };
  image.onpointermove = (e) => {
    if (!image.hasPointerCapture(e.pointerId)) return;
    x += e.clientX - lastX;
    y += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    position();
  };
  image.ondragstart = () => false;
  dialog.addEventListener("cancel", (e) => {
    if (scale > 1) {
      e.preventDefault();
      reset();
    }
  });
  dialog.querySelector(".shot-toggle")?.addEventListener("click", reset);
  const silence = () => {
    void audio?.close();
    audio = undefined;
    sound.textContent = "Ambience off";
    sound.setAttribute("aria-pressed", "false");
  };
  function play() {
    try {
      const ctx = (audio = new AudioContext());
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate),
        samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        volume = ctx.createGain(),
        swell = ctx.createOscillator(),
        depth = ctx.createGain();
      const seed = Array.from(series).reduce(
        (n, ch) => n + ch.charCodeAt(0),
        0,
      );
      noise.buffer = buffer;
      noise.loop = true;
      filter.type = "lowpass";
      filter.frequency.value = 360 + (seed % 780);
      swell.frequency.value = 0.07 + (seed % 15) / 100;
      depth.gain.value = filter.frequency.value * 0.42;
      swell.connect(depth).connect(filter.frequency);
      volume.gain
        .setValueAtTime(0, ctx.currentTime)
        .linearRampToValueAtTime(0.09, ctx.currentTime + 0.7);
      noise.connect(filter).connect(volume).connect(ctx.destination);
      noise.start();
      swell.start();
      sound.textContent = "Ambience on";
      sound.setAttribute("aria-pressed", "true");
    } catch {
      silence();
      sound.textContent = "Audio unavailable";
    }
  }
  silence();
  sound.onclick = () => (audio ? silence() : play());
  dialog.addEventListener("close", () => {
    silence();
    reset();
  });
  window.addEventListener("pagehide", silence);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) silence();
  });
  return {
    reset,
    get zoomed() {
      return scale > 1;
    },
    select(name: string) {
      reset();
      if (series !== name) {
        series = name;
        if (audio) {
          silence();
          play();
        }
      }
    },
  };
}
