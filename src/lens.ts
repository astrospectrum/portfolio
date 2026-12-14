import gsap from "gsap";
import { program } from "./webgl";
import fragment from "./lens.frag?raw";
import { photos } from "./photos";
import "./lens.css";

function projector(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    depth: false,
    antialias: false,
  });
  if (!gl) return;
  const shader = program(
    gl,
    `#version 300 es
 out vec2 uv;
 void main(){
   vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
   uv=vec2(p.x,1.-p.y);
   gl_Position=vec4(p*2.-1.,0.,1.);
 }`,
    fragment,
  );
  shader.use();
  const u = shader.u;
  const textures = images.map((img) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    return texture;
  });
  const bind = (unit: number, index: number) => {
    const img = images[index];
    const [x, y] = photos[index].focus;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[index]);
    gl.uniform1i(u(unit ? "destination" : "origin"), unit);
    gl.uniform3f(
      u(unit ? "last" : "first"),
      img.naturalWidth / img.naturalHeight,
      x,
      y,
    );
  };
  const state = { from: 0, to: 0, phase: 1, direction: 1, x: 0, y: 0 };
  const draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    bind(0, state.from);
    bind(1, state.to);
    gl.uniform1f(u("phase"), state.phase);
    gl.uniform1f(u("direction"), state.direction);
    gl.uniform1f(u("aspect"), canvas.width / canvas.height);
    gl.uniform2f(u("pointer"), state.x, state.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  canvas.hidden = false;
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw();
  });
  resize.observe(canvas);
  canvas.addEventListener("webglcontextlost", () => {
    canvas.hidden = true;
    resize.disconnect();
    gsap.killTweensOf(state);
  });
  return {
    show(index: number, direction: number, instant = false) {
      if (canvas.hidden) return;
      state.from = state.phase > 0.5 ? state.to : state.from;
      state.direction = direction;
      state.to = index;
      state.phase = 0;
      gsap.to(state, {
        phase: 1,
        duration: instant ? 0 : 1.12,
        ease: "power2.inOut",
        overwrite: "auto",
        onUpdate: draw,
      });
    },
    move(x: number, y: number) {
      if (!canvas.hidden)
        gsap.to(state, {
          x,
          y,
          duration: 0.85,
          overwrite: "auto",
          onUpdate: draw,
        });
    },
  };
}

export function lens(reduced: boolean, chime: (i: number) => void) {
  const track = document.querySelector<HTMLElement>(".lens-track")!;
  const stage = track.querySelector<HTMLElement>(".viewfinder")!;
  const holder = stage.querySelector<HTMLElement>(".negative")!;
  const proofs = stage.querySelector<HTMLElement>(".proofs")!;
  const caption = stage.querySelector<HTMLElement>(".lens-caption")!;
  const canvas = holder.querySelector("canvas")!;
  const count = photos.length;
  let active = -1,
    renderer: ReturnType<typeof projector>;
  const images = photos.map((photo, i) => {
    const img = new Image();
    img.alt = photo.alt;
    img.decoding = "async";
    img.loading = "lazy";
    img.fetchPriority = "low";
    img.src = photo.src;
    img.style.objectPosition = photo.focus.map((v) => v * 100 + "%").join(" ");
    holder.insertBefore(img, canvas);
    const button = document.createElement("button");
    button.setAttribute("aria-label", "Show " + photo.title);
    const thumb = img.cloneNode() as HTMLImageElement;
    thumb.alt = "";
    button.append(thumb);
    button.onclick = () => go(i);
    proofs.append(button);
    return img;
  });
  const full = document.querySelector<HTMLDialogElement>(".full-photo")!;
  const print = full.querySelector("img")!;
  stage.querySelector<HTMLButtonElement>(".expand-photo")!.onclick = () => {
    print.src = photos[active].src;
    print.alt = photos[active].alt;
    full.showModal();
  };
  full.onclick = () => full.close();
  function show(index: number, direction: number) {
    if (active === index) return;
    const initial = active < 0;
    active = index;
    const photo = photos[index];
    images.forEach((image, i) => {
      image.classList.toggle("active", i === index);
      image.setAttribute("aria-hidden", String(i !== index));
      if (i === index) proofs.children[i].setAttribute("aria-current", "true");
      else proofs.children[i].removeAttribute("aria-current");
    });
    caption.querySelector("span")!.textContent = [index + 1, count]
      .map((n) => String(n).padStart(2, "0"))
      .join(" / ");
    caption.querySelector("h3")!.textContent = photo.title;
    caption.querySelector("p")!.textContent = photo.note;
    renderer?.show(index, direction);
    if (!reduced && !initial) {
      gsap.fromTo(
        caption,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.58, delay: 0.18, overwrite: true },
      );
      if (
        stage.getBoundingClientRect().bottom > 0 &&
        stage.getBoundingClientRect().top < innerHeight
      )
        chime(index % 3);
    }
  }
  // Keep the scroll position and the chosen photograph in sync, even after a swipe.
  function go(index: number, direction = Math.sign(index - active)) {
    const next = (index + count) % count;
    if (!reduced && count > 1) {
      const distance = track.offsetHeight - stage.offsetHeight;
      window.scrollTo({
        top:
          scrollY +
          track.getBoundingClientRect().top +
          (distance * next) / (count - 1),
        behavior: "instant",
      });
    }
    show(next, direction);
  }
  stage.querySelector<HTMLButtonElement>(".prev")!.onclick = () =>
    go(active - 1, -1);
  stage.querySelector<HTMLButtonElement>(".next")!.onclick = () =>
    go(active + 1, 1);
  stage.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(active + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  let start: PointerEvent | undefined;
  stage.onpointerdown = (e) => {
    if (e.isPrimary) start = e;
  };
  stage.onpointercancel = () => (start = undefined);
  stage.onpointerup = (e) => {
    if (start && e.pointerId === start.pointerId) {
      const dx = e.clientX - start.clientX;
      if (
        Math.abs(dx) > 50 &&
        Math.abs(dx) > Math.abs(e.clientY - start.clientY) * 1.5
      )
        go(active - Math.sign(dx));
      start = undefined;
    }
  };
  if (reduced) {
    show(0, 1);
    return;
  }
  track.style.height = "calc(" + (100 + Math.max(0, count - 1) * 68) + "svh)";
  const lines = document.querySelectorAll<HTMLElement>(".manifesto p span");
  function update() {
    const rect = track.getBoundingClientRect();
    const h = stage.offsetHeight;
    const position = Math.min(
      1,
      Math.max(0, -rect.top / Math.max(1, rect.height - h)),
    );
    const next = Math.round(position * (count - 1));
    show(next, Math.sign(next - active));
    if (rect.top < innerHeight && rect.bottom > 0) {
      const entry = Math.max(0, rect.top / innerHeight);
      const exit = Math.max(0, 1 - rect.bottom / h);
      stage.style.setProperty("--details", String(Math.max(0, 1 - exit * 2.6)));
      holder.style.transform = "scale(" + (1 + 0.16 * (entry + exit)) + ")";
      stage.style.clipPath = "inset(0 " + entry * entry * 10 + "% 0)";
    }
    for (const line of lines) {
      const t = Math.max(
        0,
        Math.min(
          1,
          (innerHeight * 0.91 - line.getBoundingClientRect().top) /
            (innerHeight * 0.28),
        ),
      );
      line.style.opacity = String(0.18 + 0.82 * t);
      line.style.transform = "translateY(" + (1 - t) * 0.26 + "em)";
    }
  }
  update();
  window.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(document.body);
  const near = new IntersectionObserver(
    async (entries) => {
      if (!entries[0].isIntersecting) return;
      near.disconnect();
      try {
        await Promise.all(
          images.map((image) => {
            image.loading = "eager";
            return image.decode();
          }),
        );
        renderer = projector(canvas, images);
        renderer?.show(active, 1, true);
      } catch (error) {
        canvas.hidden = true;
        console.warn("Using photo crossfade", error);
      }
    },
    { rootMargin: "80% 0px" },
  );
  near.observe(track);
  stage.onpointermove = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = stage.getBoundingClientRect();
    renderer?.move(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      ((e.clientY - r.top) / r.height) * 2 - 1,
    );
  };
  stage.onpointerleave = () => renderer?.move(0, 0);
}
