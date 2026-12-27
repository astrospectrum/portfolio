export function profile() {
  const modal = document.createElement("dialog");
  modal.className = "home-panel";
  modal.innerHTML =
    '<div class="panel-bar"><small>Tashkent · Uzbekistan</small><button aria-label="Close panel">×</button></div><h2></h2><section></section>';
  document.body.append(modal);
  modal.querySelector("button")!.onclick = () => modal.close();
  const content = modal.querySelector("section")!;
  function show(title: string) {
    modal.querySelector("h2")!.textContent = title;
    modal.ariaLabel = title;
    content.replaceChildren();
    modal.showModal();
  }
  document.querySelector<HTMLButtonElement>("#commits")!.onclick = async () => {
    show("GitHub activity");
    content.innerHTML =
      '<p>Loading public events…</p><div class="activity"></div><a href="https://github.com/astrospectrum">Open GitHub ↗</a>';
    const p = content.querySelector("p")!,
      chart = content.querySelector(".activity")!;
    try {
      const response = await fetch(
        "https://api.github.com/users/astrospectrum/events/public?per_page=100",
        { signal: AbortSignal.timeout(6000), referrerPolicy: "no-referrer" },
      );
      if (!response.ok) throw Error();
      const rows: { created_at: string }[] = await response.json();
      const counts = Array<number>(28).fill(0),
        day = Math.floor(Date.now() / 86400000);
      for (const { created_at } of rows) {
        const i = 27 - day + Math.floor(Date.parse(created_at) / 86400000);
        if (i >= 0 && i < 28) counts[i]++;
      }
      const total = counts.reduce((a, b) => a + b, 0);
      p.textContent =
        total +
        " public events in the last 28 days, from GitHub’s latest 100 events. Select a day for details.";
      const hint = document.createElement("p");
      chart.after(hint);
      counts.forEach((count, i) => {
        const bar = document.createElement("button");
        bar.style.setProperty(
          "--amount",
          Math.max(3, (count * 100) / Math.max(1, ...counts)) + "%",
        );
        bar.title =
          new Date((day + i - 27) * 86400000).toISOString().slice(0, 10) +
          " · " +
          count +
          " events";
        bar.ariaLabel = bar.title;
        bar.onfocus =
          bar.onclick =
          bar.onpointerenter =
            () => {
              hint.textContent = bar.title;
            };
        chart.append(bar);
      });
    } catch {
      p.textContent = "Public activity is unavailable right now.";
      chart.remove();
    }
  };
  const section = document.querySelector("#about")!;
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void fetch("/api/content?kind=now")
        .then(async (res) => {
          if (!res.ok) return;
          const [row] = await res.json();
          if (!row) return;

          document.querySelector(".today span")!.textContent = [
            row.value.work,
            row.value.learning,
            row.value.building,
          ]
            .filter(Boolean)
            .join(" ");
        })
        .catch(() => {});
    },
    { rootMargin: "550px" },
  );
  observer.observe(section);
}
