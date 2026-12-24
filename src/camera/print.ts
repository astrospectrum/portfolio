import { featured as photos } from "../photos";

// Render from the original file so the print keeps the full frame, even
// when the viewfinder is cropped for a phone screen.
export function printDialog(dialog: HTMLDialogElement) {
  const paper = dialog.querySelector<HTMLElement>(".print-paper")!;
  const image = paper.querySelector("img")!;
  const actions = dialog.querySelector(".print-actions")!;
  const link = document.createElement("a");
  link.textContent = "Download print ↓";
  const status = dialog.querySelector<HTMLElement>(".print-message")!;
  const label = paper.querySelector("span")!;
  const signature = paper.querySelector("em")!.textContent!;
  let url = "",
    version = 0;
  dialog.querySelector("button")!.onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  dialog.onclose = () => {
    version++;
    if (url) URL.revokeObjectURL(url);
    url = "";
    link.remove();
  };
  return async (index: number) => {
    const request = ++version;
    const photo = photos[index];
    const location =
      photo.series === "Yusufxona" ? "Yusufxona, Uzbekistan" : photo.series;
    label.textContent = location;
    image.src = photo.src;
    image.alt = photo.alt;
    paper.querySelector("strong")!.textContent = photo.title;
    link.download = "Sardor-" + photo.title.replaceAll(" ", "-") + ".jpg";
    status.textContent = "Preparing print…";
    dialog.showModal();
    try {
      await Promise.all([image.decode(), document.fonts.ready]);
      if (version !== request) return;
      const surface = document.createElement("canvas");
      const { naturalWidth: w, naturalHeight: h } = image;
      const border = Math.round(w * 0.047);
      surface.width = w + 2 * border;
      surface.height = h + border * 4;
      const ctx = surface.getContext("2d")!;
      ctx.fillStyle = "#f7f2eb";
      ctx.fillRect(0, 0, surface.width, surface.height);
      ctx.drawImage(image, border, border);
      ctx.fillStyle = "#171512";
      ctx.font = "550 " + w * 0.034 + "px Inter, sans-serif";
      ctx.fillText(photo.title, border, h + border * 2.38);
      ctx.font = "400 " + w * 0.018 + "px Inter, sans-serif";
      ctx.fillText(location, border, h + border * 3.08);
      ctx.textAlign = "right";
      ctx.font = "italic " + w * 0.038 + "px 'Instrument Serif', serif";
      ctx.fillText(signature, w + border, h + border * 2.75);
      const blob = await new Promise<Blob | null>((resolve) =>
        surface.toBlob(resolve, "image/jpeg", 0.96),
      );
      if (version !== request) return;
      if (!blob) throw Error("Print encoding unavailable");
      url = URL.createObjectURL(blob);
      link.href = url;
      actions.append(link);
      status.textContent = "";
    } catch {
      if (request === version)
        status.textContent = "Couldn’t prepare the print. Close and try again.";
    }
  };
}
