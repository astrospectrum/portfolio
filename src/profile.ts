export function profile() {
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
