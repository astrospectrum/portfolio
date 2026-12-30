// Slide the mask with the gesture while the image settles inside the crop.
export function changeFrame(
  previous: HTMLElement,
  incoming: HTMLElement,
  direction: number,
  horizontal = true,
) {
  // A contained photo can reveal the sides of the outgoing image.
  const portrait = incoming instanceof HTMLImageElement;
  const forward = direction > 0;
  const crop = horizontal
    ? forward
      ? "0 0 0 100%"
      : "0 100% 0 0"
    : forward
      ? "100% 0 0"
      : "0 0 100%";
  const offset = (forward ? 5 : -5) + "%";
  const axis = horizontal ? "X" : "Y";
  const timing = { duration: 650, easing: "cubic-bezier(.19,1,.22,1)" };
  previous.animate(
    [
      { display: "block", zIndex: 0, opacity: 1, transform: "scale(1)" },
      {
        display: "block",
        zIndex: 0,
        opacity: portrait ? 0 : 0.65,
        transform: portrait ? "scale(.96)" : "scale(1.06)",
      },
    ],
    timing,
  );
  incoming.animate(
    [
      {
        clipPath: "inset(" + crop + ")",
        transform: `translate${axis}(${offset}) scale(${portrait ? 0.9 : 1.11})`,
      },
      { clipPath: "inset(0)", transform: "translate" + axis + "(0) scale(1)" },
    ],
    timing,
  );
}
