// Scoped to /shelf. Never store API responses, visitor content or other pages.
const prefix = "portfolio-shelf-";
const key = prefix + revision;
const media = key + "-media";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(key).then((cache) =>
      cache.addAll(
        files.map(
          (path) =>
            new Request(path, {
              cache: path.startsWith("/assets/") ? "force-cache" : "no-cache",
            }),
        ),
      ),
    ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== key && name !== media)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
const staticFiles = new Set(files);
// Public build files have a single representation. Module and font requests
// can send a different Origin than the initial cache fill.
const built = (path) =>
  caches.match(path, { cacheName: key, ignoreVary: true });
let sheet;
async function smallPoster(path) {
  const id = path.split("/").pop().split(".")[0];
  const cell = posters.indexOf(id);
  if (cell < 0 || !path.includes("/posters/") || !self.OffscreenCanvas)
    return Response.error();
  sheet ??= built("/wall-preview.webp")
    .then((r) => r.blob())
    .then((blob) => createImageBitmap(blob));
  const bitmap = await sheet;
  const span = Math.ceil(Math.sqrt(posters.length));
  const w = bitmap.width / span,
    h = bitmap.height / span;
  const canvas = new OffscreenCanvas(w, h);
  canvas
    .getContext("2d")
    .drawImage(
      bitmap,
      (cell % span) * w,
      Math.floor(cell / span) * h,
      w,
      h,
      0,
      0,
      w,
      h,
    );
  return new Response(await canvas.convertToBlob());
}
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.search) return;
  const path = url.pathname;
  if (req.mode === "navigate") {
    if (path === "/shelf" || path === "/shelf/")
      event.respondWith(fetch(req).catch(() => built("/shelf")));
    return;
  }
  if (path === "/wall-preview.webp") {
    // A new deployment may have reordered the sprites before worker activation.
    event.respondWith(fetch(req).catch(() => built(path)));
    return;
  }
  if (staticFiles.has(path) && path !== "/shelf") {
    event.respondWith(
      built(path)
        .catch(() => null)
        .then((hit) => hit || fetch(req)),
    );
    return;
  }
  if (
    !/^\/(?:preview\/(?:440|288)\/)?(?:posters|backdrops)\/[a-z0-9-]+\.(?:avif|webp)$/.test(
      path,
    )
  )
    return;
  // Cache only requested art. Keep the most recent 96 files, independently
  // of the permanent tiny contact sheet used by the offline wall.
  const store = caches.open(media);
  const result = store
    .then((c) => c.match(req))
    .catch(() => undefined)
    .then(async (hit) => {
      if (hit) return { response: hit };
      const response = await fetch(req);
      return {
        response,
        copy:
          response.ok &&
          response.headers.get("content-type")?.startsWith("image/")
            ? response.clone()
            : null,
      };
    });
  event.respondWith(
    result.then((r) => r.response).catch(() => smallPoster(path)),
  );
  event.waitUntil(
    result
      .then(async ({ copy }) => {
        if (!copy) return;
        const cache = await store;
        await cache.put(req, copy);
        const urls = await cache.keys();
        for (const old of urls.slice(0, Math.max(0, urls.length - 96)))
          await cache.delete(old);
      })
      .catch(() => {}),
  );
});
