export type Point = [number, number] | null;
export type Entry = {
  id: string;
  date: string;
  message: string;
  name: string;
  hearts?: number;
  reply?: string;
  profile?: { website: string; avatar: string; ink: Point[] };
};
export function signature(ink: Point[], editable = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 184;
  canvas.style.cssText = "display:block;width:min(100%,320px);height:auto;";
  canvas.setAttribute("aria-label", "Handwritten signature");
  const ctx = canvas.getContext("2d")!;
  function draw() {
    ctx.clearRect(0, 0, 640, 184);
    ctx.beginPath();
    ctx.lineWidth = 3;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = "#24365b";
    let start = true;
    for (const pt of ink) {
      if (!pt) {
        start = true;
        continue;
      }
      if (start) ctx.moveTo(...pt);
      else ctx.lineTo(...pt);
      start = false;
    }
    ctx.stroke();
  }
  draw();
  if (editable) {
    canvas.style.touchAction = "none";
    canvas.style.background = "#f7f4ed";
    canvas.style.border = "1px dashed #958977";
    const mark = (e: PointerEvent) => {
      if (!canvas.hasPointerCapture(e.pointerId) || ink.length >= 800) return;
      const rect = canvas.getBoundingClientRect();
      ink.push([
        Math.round(
          Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 640,
        ),
        Math.round(
          Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) * 184,
        ),
      ]);
      draw();
    };
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      if (ink.length < 799) ink.push(null);
      mark(e);
    };
    canvas.onpointermove = mark;
    canvas.addEventListener("erase", draw);
  }
  return canvas;
}
export function decorate(
  row: HTMLElement,
  name: HTMLElement,
  item: Entry,
  review = false,
) {
  const profile = item.profile;
  if (profile?.website) {
    const link = document.createElement("a");
    link.href = profile.website;
    link.rel = "ugc nofollow noreferrer";
    link.target = "_blank";
    link.textContent = item.name + " ↗";
    name.firstChild?.replaceWith(link);
  }
  if (profile?.avatar) {
    const img = new Image(38, 38);
    img.referrerPolicy = "no-referrer";
    img.alt = "";
    img.style.cssText =
      "border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:10px";
    img.onerror = () => img.remove();
    if (review) {
      const preview = document.createElement("button");
      preview.textContent = "View avatar";
      preview.onclick = () => {
        img.src = profile.avatar;
        preview.replaceWith(img);
      };
      name.before(preview);
    } else {
      img.loading = "lazy";
      img.src = profile.avatar;
      name.prepend(img);
    }
  }
  if (profile?.ink?.length) row.append(signature(profile.ink));
  if (item.reply) {
    const response = document.createElement("aside");
    response.style.cssText =
      "margin:16px 0;padding:12px 16px;border-left:2px solid #e95119;white-space:pre-wrap;overflow-wrap:anywhere";
    const badge = document.createElement("strong");
    badge.textContent = "Sardor ✓ · Author";
    response.append(badge, document.createElement("br"), item.reply);
    row.append(response);
  }
}
