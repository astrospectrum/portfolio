import { homeLayout } from "./home-layout";
import { viewerHistory } from "./visit";
import { darkroom } from "./darkroom";
import { shotAnalyzer } from "./shot";
import { step, roll, length } from "./camera/layout";
import gsap from "gsap";
import { projector } from "./camera/projector";
import { cameraAudio } from "./camera/audio";
import { printDialog } from "./camera/print";
import { featured as photos, photos as archive } from "./photos";

export function lens(reduced: boolean) {
  const track = document.querySelector<HTMLElement>(".lens-track")!;
  const stage = track.querySelector<HTMLElement>(".viewfinder")!;
  const holder = stage.querySelector<HTMLElement>(".negative")!;
  const proofs = stage.querySelector<HTMLElement>(".proofs")!;
  const caption = stage.querySelector<HTMLElement>(".lens-caption")!;
  const canvas = holder.querySelector("canvas")!;
  const count = photos.length;
  let active = -1,
    renderer: Awaited<ReturnType<typeof projector>>;
  const ui = stage.querySelector<HTMLElement>(".camera-ui")!;
  const sheet = stage.querySelector<HTMLElement>(".contact-sheet")!;
  const sheetToggle = ui.querySelector<HTMLButtonElement>(".show-sheet")!;
  const frames = sheet.querySelector<HTMLElement>(".sheet-frames")!;
  const audio = cameraAudio(ui.querySelector(".shutter-sound")!);
  const printFrame = printDialog(document.querySelector(".camera-print")!);
  const finder = ui.querySelector<HTMLElement>(".finder-guides")!;
  const box = stage.querySelector<HTMLElement>(".focus-box")!;
  const guideToggle = ui.querySelector<HTMLButtonElement>(".toggle-guides")!;
  const shutter = ui.querySelector<HTMLButtonElement>(".capture")!;
  const curtain = stage.querySelector<HTMLElement>(".curtain")!;
  const number = (n: number) => String(n).padStart(2, "0");
  let sheetOpen = false,
    returnIndex: number | undefined;
  let focusTimer = 0,
    shotTimer = 0;
  const images = photos.map((photo, i) => {
    const img = new Image();
    img.alt = photo.alt;
    img.width = photo.width;
    img.height = photo.height;
    img.decoding = "async";
    img.loading = "lazy";
    img.fetchPriority = "low";
    img.dataset.src = photo.src;
    img.style.objectPosition = photo.focus.map((v) => v * 100 + "%").join(" ");
    holder.insertBefore(img, canvas);
    const button = document.createElement("button");
    button.setAttribute("aria-label", "Show " + photo.title);
    const thumb = new Image();
    thumb.style.objectPosition = img.style.objectPosition;
    thumb.width = photo.width;
    thumb.height = photo.height;
    thumb.loading = "lazy";
    thumb.decoding = "async";
    thumb.fetchPriority = "low";
    thumb.src = photo.src.replace("/lens/", "/thumbs/");
    thumb.alt = "";
    button.append(thumb);
    button.onclick = () => go(i);
    proofs.append(button);
    const tile = document.createElement("button");
    const label = document.createElement("span");
    label.textContent = number(i + 1) + "   " + photo.title;
    const frame = img.cloneNode() as HTMLImageElement;
    frame.alt = "";
    tile.append(frame, label);
    tile.onclick = () => go(i);
    frames.append(tile);
    return img;
  });
  const develop = darkroom();
  ui.querySelector<HTMLButtonElement>(".develop")!.onclick = () =>
    develop(Math.max(0, active));
  const full = document.querySelector<HTMLDialogElement>(".full-photo")!;
  const print = full.querySelector("img")!;
  const data = full.querySelector<HTMLElement>("#photo-data")!;
  const info = full.querySelector<HTMLButtonElement>(".photo-info")!;
  function photoInfo(open: boolean) {
    data.hidden = !open;
    data.setAttribute("aria-hidden", String(!open));
    info.setAttribute("aria-expanded", String(open));
  }
  const analyzer = shotAnalyzer(full, full, () => photoInfo(false));
  info.onclick = () => {
    analyzer.hide();
    photoInfo(!!data.hidden);
  };
  full.onclose = () => {
    if (!full.open) photoInfo(false);
  };
  const remember = viewerHistory(
    full,
    "lens",
    (id) => expand(Number(id)),
    location.href,
  );
  stage.querySelector<HTMLButtonElement>(".expand-photo")!.onclick = () =>
    expand(active);
  function expand(n: number) {
    const photo = photos[n];
    print.alt = photo.alt;
    remember(String(n), location.href);
    analyzer.select(photo);
    photoInfo(false);
    const id = archive.indexOf(photo);
    const mapped = !photo.randomized;
    data.innerHTML =
      '<strong></strong><span></span><span class="dimensions"></span><a></a>';
    data.querySelector("span")!.textContent = mapped
      ? "Renessans oromgohi · Yusufxona, Uzbekistan"
      : photo.location;
    const link = data.querySelector("a")!;
    link.href = "/map#" + id;
    link.textContent = "View on map ↗";
    data.querySelector("strong")!.textContent = photo.title;
    const story = document.createElement("p");
    story.textContent = photo.note;
    link.before(story);
    print.onload = () => {
      data.querySelector(".dimensions")!.textContent =
        print.naturalWidth + " × " + print.naturalHeight + " px · WebP";
    };
    print.src = photo.src;
    full.showModal();
  }
  let closing = false;
  function closePhoto() {
    if (reduced) return full.close();
    if (closing) return;
    closing = true;
    full.animate(
      { opacity: [1, 0], scale: [1, 0.985] },
      { duration: 190, easing: "ease-in" },
    ).onfinish = () => {
      closing = false;
      full.close();
    };
  }
  full.oncancel = (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    closePhoto();
  };
  full.onclick = (e) => {
    if (
      e.target === print ||
      e.target === full ||
      (e.target as Element).closest(".circle")
    )
      closePhoto();
  };
  function focus(x: number, y: number, manual = false) {
    clearTimeout(focusTimer);
    box.style.left = x * 100 + "%";
    box.style.top = y * 100 + "%";
    if (!reduced) {
      box.getAnimations().forEach((anim) => anim.cancel());
      box.animate(
        [
          { scale: 1.55, opacity: 0.35 },
          { scale: 0.94, opacity: 1, offset: 0.7 },
          { scale: 1, opacity: 1 },
        ],
        { duration: 430, easing: "ease-out" },
      );
      renderer?.focus(x, y);
    }
    box.classList.remove("locked");
    focusTimer = window.setTimeout(
      () => {
        box.classList.add("locked");
        if (manual && !sheetOpen && inFrame()) audio.confirm();
      },
      reduced ? 0 : 290,
    );
  }
  // Project the subject into the same cover crop used in lens.frag.
  function autofocus() {
    const {
      width,
      height,
      focus: [x, y],
    } = photos[active];
    const ratio = (stage.clientWidth * height) / (stage.clientHeight * width);
    const project = (point: number, crop: number) => {
      const center = Math.max(crop / 2, Math.min(1 - crop / 2, point));
      return 0.5 + (point - center) / (crop * 0.966);
    };
    focus(project(x, Math.min(1, ratio)), project(y, Math.min(1, 1 / ratio)));
  }
  function inFrame() {
    const r = stage.getBoundingClientRect();
    return (
      r.top < innerHeight * 0.35 &&
      r.bottom > innerHeight * 0.65 &&
      !document.querySelector("dialog[open]")
    );
  }
  let lastShot = -Infinity;
  function expose(manual = false) {
    if (!manual && performance.now() - lastShot < 470) return;
    lastShot = performance.now();
    audio.shutter();
    if (reduced) return;
    curtain.getAnimations().forEach((anim) => anim.cancel());
    curtain.animate(
      [
        { transform: "translateY(-101%)" },
        { transform: "translateY(0)", offset: 0.38 },
        { transform: "translateY(0)", offset: 0.53 },
        { transform: "translateY(101%)" },
      ],
      { duration: 178, easing: "ease-in-out" },
    );
    shutter.animate([{ scale: 1 }, { scale: 0.87 }, { scale: 1 }], {
      duration: 250,
    });
  }
  let printing = false;
  function capture() {
    if (printing || sheetOpen || document.querySelector("dialog[open]")) return;
    printing = true;
    clearTimeout(shotTimer);
    const index = active;
    expose(true);
    if (!reduced) navigator.vibrate?.(12);
    window.setTimeout(
      () => {
        printing = false;
        if (!document.querySelector("dialog[open]")) void printFrame(index);
      },
      reduced ? 0 : 155,
    );
  }
  shutter.onclick = capture;
  guideToggle.onclick = () => {
    finder.hidden = !finder.hidden;
    guideToggle.setAttribute("aria-pressed", String(!finder.hidden));
  };
  window.addEventListener("keydown", (e) => {
    if (
      e.code !== "Space" ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      sheetOpen ||
      !inFrame()
    )
      return;
    if (
      (e.target as Element)?.closest(
        "button,a,input,textarea,select,[contenteditable]",
      )
    )
      return;
    e.preventDefault();
    if (!e.repeat) capture();
  });

  const settings = ui.querySelector<HTMLButtonElement>(".settings-toggle")!;
  const panel = ui.querySelector<HTMLElement>("#settings-panel")!;
  function toggleSettings(open: boolean) {
    panel.hidden = !open;
    settings.setAttribute("aria-expanded", String(open));
  }
  settings.onclick = () => toggleSettings(!!panel.hidden);
  stage.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      toggleSettings(false);
      settings.focus();
    }
  });
  stage.addEventListener("focusin", (e) => {
    if (
      !panel.hidden &&
      e.target !== settings &&
      !panel.contains(e.target as Node)
    )
      toggleSettings(false);
  });
  stage.addEventListener("pointerdown", (e) => {
    if (!panel.hidden && !(e.target as Element).closest(".camera-tools"))
      toggleSettings(false);
  });
  function show(index: number, direction: number) {
    if (active === index) return;
    const initial = active < 0;
    active = index;
    const photo = photos[index];
    // Reuse the proof while a direct gallery visit decodes the full exposure.
    const current = images[index];
    if (initial && (location.hash === "#light" || location.hash === "#work")) {
      const thumb = proofs.children[index].querySelector("img")!;
      holder.style.background = `#0b0b0b url("${thumb.src}") ${current.style.objectPosition} / cover`;
      current.fetchPriority = "high";
      current.loading = "eager";
      current.src = photo.src;
    }
    if ((reduced || inFrame()) && !images[index].hasAttribute("src"))
      images[index].src = photo.src;
    images.forEach((image, i) => {
      image.classList.toggle("active", i === index);
      image.setAttribute("aria-hidden", String(i !== index));
      if (i === index) proofs.children[i].setAttribute("aria-current", "true");
      else proofs.children[i].removeAttribute("aria-current");
    });
    const frameLabel = caption.querySelector("span")!;
    frameLabel.textContent = photo.location;
    frameLabel.dataset.frame = number(index + 1) + " / " + number(count);
    caption.querySelector("h3")!.textContent = photo.title;
    caption.querySelector("p")!.textContent = photo.note;
    const visible = !sheetOpen && inFrame();
    renderer?.show(index, direction, !visible);
    clearTimeout(shotTimer);
    if (initial || !visible || reduced) {
      if (!initial && visible) audio.shutter();
      if (reduced) autofocus();
      return;
    }
    shotTimer = window.setTimeout(() => {
      if (inFrame() && !sheetOpen) {
        expose();
        autofocus();
      }
    }, 275);
    gsap.fromTo(
      caption,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.48, delay: 0.12, ease: "power3.out", overwrite: true },
    );
  }

  // The last part of the pinned scroll pulls back into the contact sheet.
  // Shrink the current frame to its actual tile, cropping as it travels.
  // Measure the live grid so the same move works with two rows on phones.
  const pullback = { amount: 0 };
  let target = 0;
  function paintSheet() {
    const t = pullback.amount;
    if (t > 0 && t < 1) {
      const button = frames.children[active] as HTMLButtonElement;
      const tile = button.querySelector("img")!;
      const w = stage.clientWidth,
        h = stage.clientHeight;
      const tw = tile.offsetWidth,
        th = tile.offsetHeight;
      const dx = button.offsetLeft + tile.offsetLeft + (tw - w) / 2;
      const dy = button.offsetTop + tile.offsetTop + (th - h) / 2;
      const fit = Math.max(tw / w, th / h);
      const scale = 1 + (fit - 1) * t;
      const insetX = ((w - tw / fit) * t) / 2;
      const insetY = ((h - th / fit) * t) / 2;
      holder.style.transform = `translate(${dx * t}px, ${dy * t}px) scale(${scale})`;
      holder.style.clipPath = `inset(${insetY}px ${insetX}px)`;
    } else {
      holder.style.transform = "";
      holder.style.clipPath = "";
    }
    stage.style.setProperty("--sheet", String(t));
  }
  function sheetProgress(amount: number, animate = false, visibleTrack = true) {
    const visible = amount > 0.5;
    if (visibleTrack && amount > 0 && !sheet.dataset.loaded) {
      for (const image of frames.querySelectorAll("img"))
        image.src = image.dataset.src!;
      sheet.dataset.loaded = "true";
    }
    if (visible !== sheetOpen) {
      const refocus = (visible ? ui : sheet).contains(document.activeElement);
      sheetOpen = visible;
      toggleSettings(false);
      sheetToggle.setAttribute("aria-expanded", String(visible));
      const incoming = visible ? sheet : ui;
      const outgoing = visible ? ui : sheet;
      incoming.inert = false;
      incoming.removeAttribute("aria-hidden");
      if (refocus && active >= 0)
        (visible
          ? (frames.children[active] as HTMLElement)
          : sheetToggle
        ).focus({
          preventScroll: true,
        });
      outgoing.inert = true;
      outgoing.setAttribute("aria-hidden", "true");
    }
    if (amount === target) return;
    target = amount;
    gsap.killTweensOf(pullback);
    if (animate && !reduced) {
      gsap.to(pullback, {
        amount,
        duration: 0.7,
        ease: "power3.inOut",
        onUpdate: paintSheet,
      });
    } else {
      pullback.amount = amount;
      paintSheet();
    }
  }
  function seek(distance: number) {
    window.scrollTo({
      top:
        scrollY +
        track.getBoundingClientRect().top +
        ((track.offsetHeight - stage.offsetHeight) * distance) / length,
      behavior: "instant",
    });
  }
  function go(index: number, direction = Math.sign(index - active)) {
    const next = (index + count) % count;
    if (!reduced) seek(next * step);
    returnIndex = undefined;
    show(next, direction);
    if (sheetOpen && !reduced) autofocus();
    sheetProgress(0, sheetOpen);
  }
  sheetToggle.onclick = () => {
    returnIndex = active;
    if (!reduced) seek(length);
    sheetProgress(1, true);
  };
  sheet.querySelector<HTMLButtonElement>(".circle")!.onclick = () =>
    go(returnIndex ?? active);
  stage.querySelector<HTMLButtonElement>(".prev")!.onclick = () =>
    go(active - 1, -1);
  stage.querySelector<HTMLButtonElement>(".next")!.onclick = () =>
    go(active + 1, 1);
  stage.onkeydown = (e) => {
    if (sheetOpen) {
      if (e.key === "Escape") go(returnIndex ?? active);
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(active + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  let start: PointerEvent | undefined;
  stage.onpointerdown = (e) => {
    if (
      e.isPrimary &&
      !sheetOpen &&
      e.button === 0 &&
      !(e.target as Element).closest("button,a")
    )
      start = e;
  };
  stage.onpointercancel = () => (start = undefined);
  stage.onpointerup = (e) => {
    if (start && e.pointerId === start.pointerId) {
      const dx = e.clientX - start.clientX;
      if (
        Math.abs(dx) > (e.timeStamp - start.timeStamp < 220 ? 26 : 48) &&
        Math.abs(dx) > Math.abs(e.clientY - start.clientY) * 1.5
      )
        go(active - Math.sign(dx));
      else if (Math.hypot(dx, e.clientY - start.clientY) < 10) {
        const rect = stage.getBoundingClientRect();
        focus(
          (e.clientX - rect.left) / rect.width,
          (e.clientY - rect.top) / rect.height,
          true,
        );
      }
      start = undefined;
    }
  };
  if (reduced) {
    show(0, 1);
    return;
  }
  let entering = true;
  let offscreen = 0;
  function update() {
    const bounds = homeLayout().bounds.get(track.id)!;
    const top = bounds.top - scrollY;
    const bottom = top + bounds.height;
    // Scroll positions are rounded to device pixels. A fractional sliver
    // at a section boundary must not load the five contact sheet originals.
    const side = top >= innerHeight - 1 ? -1 : bottom <= 1 ? 1 : 0;
    if (side && side === offscreen) return;
    offscreen = side;
    const h = stage.offsetHeight;
    const position = Math.min(
      1,
      Math.max(0, -top / Math.max(1, bounds.height - h)),
    );
    const distance = position * length;
    const phase = Math.min(count - 1, distance / step);
    const next = Math.round(phase);
    const pull = Math.min(1, Math.max(0, (distance - roll - 10) / 43));
    if (pull < 1) returnIndex = undefined;
    if (returnIndex === undefined) show(next, Math.sign(next - active));
    sheetProgress(pull * pull * (3 - 2 * pull), false, side === 0);
    if (!side) {
      const entry = Math.max(0, top / h);
      const exit = Math.max(0, 1 - bottom / h);
      if (entry > 0.6) entering = true;
      if (entry < 0.14 && entering) {
        entering = false;
        if (active === 0 && inFrame()) autofocus();
      }
      stage.style.setProperty(
        "--details",
        String(Math.max(0, 1 - (entry + exit) * 2.6)),
      );
      stage.style.setProperty(
        "--roll",
        (100 * phase) / Math.max(1, count - 1) + "%",
      );
      holder.style.scale = entry > 0 ? String(1 + 0.16 * entry) : "";
      // Let the curved horizon show through as the contact sheet leaves.
      const iris = entry * entry;
      stage.style.clipPath =
        "inset(" +
        iris * 6 +
        "% " +
        iris * 13 +
        "% 0 round " +
        iris * 36 +
        "px)";
      stage.style.maskImage =
        exit > 0
          ? `linear-gradient(black ${100 - Math.min(11, exit * 40)}%, transparent ${100 - Math.min(4, exit * 16)}%)`
          : "";
      renderer?.scroll(Math.abs(phase - next) * 2, entry);
    }
  }
  update();
  let queued = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          update();
        });
      }
    },
    { passive: true },
  );
  new ResizeObserver(update).observe(document.body);
  const near = new IntersectionObserver(
    async (entries) => {
      if (!entries[0].isIntersecting) return;
      near.disconnect();
      try {
        await Promise.all(
          images.map((image) => {
            if (!image.hasAttribute("src")) image.src = image.dataset.src!;
            image.loading = "eager";
            return image.decode();
          }),
        );
        renderer = await projector(canvas, images);
        renderer?.show(active, 1, true);
        update();
      } catch (error) {
        canvas.hidden = true;
        console.warn("Using photo crossfade", error);
      }
    },
    // Edge contact at either end is not a visible frame. In particular,
    // a restored #about visit must not fetch every full-size photograph.
    { rootMargin: "-1px 0px" },
  );
  near.observe(track);
  stage.onpointermove = (e) => {
    if (e.pointerType !== "mouse" || sheetOpen) return;
    const r = stage.getBoundingClientRect();
    renderer?.move(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      ((e.clientY - r.top) / r.height) * 2 - 1,
    );
  };
  stage.onpointerleave = () => renderer?.move(0, 0);
}
