const deck = document.getElementById("instruments")!,
  stage = document.getElementById("installation")!;
function control(label: string, action: () => void, parent = deck) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  parent.append(b);
  return b;
}
function behind() {
  const frame = document.createElement("iframe");
  frame.title = "Live landscape rendering";
  frame.src = "/?mini=1#home";
  stage.append(frame);
  for (const [label, token] of [
    ["Atmosphere", "no-air"],
    ["Light", "no-lamp"],
    ["Typography", "no-title"],
    ["UV grid", "wire"],
  ]) {
    const b = control(label, () => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      const on = body.classList.toggle(token);
      b.ariaPressed = String(token === "wire" ? on : !on);
    });
    b.ariaPressed = String(token !== "wire");
  }
  frame.onload = () => {
    const d = frame.contentDocument;
    if (!d) return;
    const style = d.createElement("style");
    style.textContent =
      "html{overflow:hidden}body>header,.sun-track,#home .rail,.intro p,.hero-links,.no-title h1,.no-air .airborne{visibility:hidden}";
    d.head.append(style);
  };
  const note = document.createElement("p");
  note.textContent =
    "The UV grid follows the landscape texture. Move across the ridge to see which parts drift. The lettering is drawn separately and masked by the rock. Layer controls require WebGL and full motion.";
  stage.append(note);
}
behind();
