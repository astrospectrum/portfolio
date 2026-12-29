<h1 align="center">Sardor Sunatullayev</h1>

<p align="center">
  Software engineer &amp; photographer in Tashkent, Uzbekistan
</p>

<p align="center">
  <a href="https://www.astrospectrum.art/"><strong>Visit portfolio ↗</strong></a> &nbsp; · &nbsp;
  <a href="https://www.astrospectrum.art/#light">Photography</a> &nbsp; · &nbsp;
  <a href="https://www.astrospectrum.art/lab">The Lab</a> &nbsp; · &nbsp;
  <a href="https://www.astrospectrum.art/shelf">The Shelf</a>
</p>

<p align="center">
  <a href="https://www.astrospectrum.art/"><img src="docs/portfolio.jpg" width="100%" alt="Between Code &amp; Light — an orange beam cuts through a mountain ridge"></a>
</p>

I’m an intern at Unicon Soft and build [AstroSpectrum](https://astrospectrum.uz/). You can browse my photographs, play with eight graphics experiments, and compare my movie ratings with yours.

## Photography

<p align="center">
  <a href="https://www.astrospectrum.art/#light"><img src="public/lens/blue-hour.webp" width="49%" alt="The Blue Tower — a water tower and a poplar in a mountain valley"></a>
  <a href="https://www.astrospectrum.art/#light"><img src="public/lens/silhouette.webp" width="49%" alt="Afterglow — the same tower silhouetted against the sky"></a>
</p>

<p align="center"><em>The Blue Tower &nbsp; / &nbsp; Afterglow</em></p>

I photographed the same water tower twice. Look for the blue paint on the left and the silhouette on the right. [Browse the gallery ↗](https://www.astrospectrum.art/#light)

### Analyze Shot

Choose **Composition geometry** to trace the lines in the frame. Hover over a swatch or focus it with the keyboard to isolate nearby colors. On touchscreens, tap once to highlight and copy, then again to clear. Each photograph’s guide is drawn by hand in `src/shot-overlay.ts` using coordinates at 540 pixels wide. Add or update the paths and markers when the framing changes. Photos without guides still show the composition text.

The gallery bundles its saved analyses from `src/shot-cache.json`. Viewing a prepared shot requires no API key or network request. To prepare new photos, set `GEMINI_API_KEY` in the ignored `.env.local` file and in the Vercel project's server environment. Restart the local server or redeploy after a key change. Keep the key out of browser variables and version control.

Open a photograph on the homepage or at `/photography` and choose **Analyze Shot**. The server reads only local `public/lens/*.webp` files. Gemini receives a JPEG up to 768 pixels on its longest side and any available aperture, exposure time, ISO and focal length. The server strips other metadata. When an export has no EXIF, you can add an optional `exifData` object to its entry in `src/photos.ts` with `aperture`, `shutterSpeed` (seconds or a fraction), `iso` and `focalLength` (mm).

Run `npm run analyze:photos` after adding or replacing a photo. It checks the image bytes and camera settings, then requests only missing or changed analyses. Commit the updated `src/shot-cache.json` with your photos. Use `npm run analyze:photos -- --force` to regenerate every entry.

The production build also checks the cache. If the key is unavailable or Gemini fails, the build keeps existing valid results and leaves missing shots to the on-demand analyzer. The fallback uses session storage and a 24-hour server cache. Run `npm run build` and `node tests/shot-test.mjs` to check that every listed photo opens immediately without a request.

## The Lab

Pick a scene to open it in your browser. Try flicking the ink in **Liquid Light** or turning on sound in **Resonant Matter** and dragging to bend the chord.

<p align="center">
  <a href="https://www.astrospectrum.art/lab#event-horizon"><img src="public/lab/0.webp" width="23%" alt="Event Horizon"></a>
  <a href="https://www.astrospectrum.art/lab#spiral-drift"><img src="public/lab/1.webp" width="23%" alt="Spiral Drift"></a>
  <a href="https://www.astrospectrum.art/lab#resonant-matter"><img src="public/lab/2.webp" width="23%" alt="Resonant Matter"></a>
  <a href="https://www.astrospectrum.art/lab#gravity-well"><img src="public/lab/3.webp" width="23%" alt="Gravity Well"></a>
  <br>
  <a href="https://www.astrospectrum.art/lab#contour-range"><img src="public/lab/4.webp" width="23%" alt="Contour Range"></a>
  <a href="https://www.astrospectrum.art/lab#liquid-light"><img src="public/lab/5.webp" width="23%" alt="Liquid Light"></a>
  <a href="https://www.astrospectrum.art/lab#solar-atlas"><img src="public/lab/6.webp" width="23%" alt="Solar Atlas"></a>
  <a href="https://www.astrospectrum.art/lab#ascii-mirror"><img src="public/lab/7.webp" width="23%" alt="ASCII Mirror"></a>
</p>

<details>
<summary><strong>Keyboard controls, image export and camera access</strong></summary>

| Key | Action |
| --- | --- |
| `←` / `→` | Previous or next experiment |
| `1`–`8` | Jump to an experiment |
| `Space` | Pause or resume |
| `F` | Hide or show the interface |
| `Esc` | Leave focus mode |

The Controls panel can export a PNG without the interface. Live scenes use WebGL 2. Browsers without it show still previews, and reduced-motion settings start scenes paused. **ASCII Mirror** works with a sculpture by default. Its optional camera mode requires permission and HTTPS or localhost. Frames stay in the browser.

</details>

## The Shelf

<p align="center">
  <a href="https://www.astrospectrum.art/shelf"><img src="public/posters/death-note.webp" width="18%" alt="Death Note"></a>
  <a href="https://www.astrospectrum.art/shelf"><img src="public/posters/tenet.webp" width="18%" alt="Tenet"></a>
  <a href="https://www.astrospectrum.art/shelf"><img src="public/posters/big-hero-6.webp" width="18%" alt="Big Hero 6"></a>
  <a href="https://www.astrospectrum.art/shelf"><img src="public/posters/inception.webp" width="18%" alt="Inception"></a>
  <a href="https://www.astrospectrum.art/shelf"><img src="public/posters/your-name.webp" width="18%" alt="Your Name"></a>
</p>

*Death Note* gets my only 10. *Tenet* and *Big Hero 6* both come close at 9.9. [Browse my ratings and favorite games ↗](https://www.astrospectrum.art/shelf)

[Currently watching](https://www.astrospectrum.art/shelf#watching) · [Watchlist](https://www.astrospectrum.art/shelf#watchlist)

The music player streams [Sweden by C418](https://c418.bandcamp.com/track/sweden) from Bandcamp. [Artwork credits](POSTERS.md)

## Run locally

Use Node.js 24 and npm. The site runs without a database, API keys or an environment file.

```sh
git clone https://github.com/astrospectrum/portfolio.git
cd portfolio
npm ci
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open [the portfolio](http://127.0.0.1:5174/), [the Lab](http://127.0.0.1:5174/lab) or [the Shelf](http://127.0.0.1:5174/shelf). The sunset plays on the first homepage visit and continues silently after four seconds unless you choose sound. Section links, Lite mode and reduced motion skip autoplay. To replay the intro, open [/?intro](http://127.0.0.1:5174/?intro).

<details>
<summary><strong>Architecture and content guide</strong></summary>

[Vite](vite.config.ts) builds separate HTML pages for the portfolio, Projects, Credentials, Now, Photo map, Lab, Shelf and [404 page](404.html). TypeScript handles interaction, GSAP drives transitions, and the WebGL shaders render the landscapes and experiments.

The Shelf keeps my ratings separate from title metadata. [The API](api/shelf.js) serves [details.json](src/details.json) at `/api/shelf` via `GET` or `HEAD`. Development and preview use the same handler as Vercel. If the request fails, [the viewer](src/posters.ts) loads a bundled copy.

### Updating the content

| Change | Where to edit |
| --- | --- |
| Projects and credentials | [project case studies](src/projects/cases.ts), [project layout](projects/index.html) and [credentials/index.html](credentials/index.html) |
| Bio, portraits and contact links | [index.html](index.html) and [public/](public/) |
| Photo order, captions, alt text and crop focus | [src/photos.ts](src/photos.ts) and [public/lens/](public/lens/) |
| Lab scenes, controls and rendering | [scenes.ts](src/lab/scenes.ts), [main.ts](src/lab/main.ts) and [engine.ts](src/lab/engine.ts) |
| Shelf categories, titles, ratings and notes | [src/collection.ts](src/collection.ts) |
| Release years, descriptions and trailer IDs | [src/details.json](src/details.json) |

For a **photograph**, set `focus` to a pair of coordinates measured from the top left. For example, `[0.62, 0.52]` keeps the crop centered just to the right of the image midpoint.

Edit `watching`, `watchlist`, `favorites` and `reviews` in [collection.ts](src/collection.ts). Visitors’ lists and reviews are stored in their own browser. The public Favorites filter uses exact titles from the `favorites` set. Changing a score leaves that set intact. Masterpiece only includes titles rated exactly 10/10.

Press **/** outside a text field, or use **Ctrl K** or **⌘ K**, to find pages, articles, photos, experiments and titles. The search panel also controls the site’s sounds. Type `sudo` outside a text field, then run `secrets` to discover the hidden interactions. On touchscreens, open site search and enter `/sudo`.

The [gallery and photo stories](photography/index.html), [equipment](uses/index.html) and [contact card](contact/index.html) have separate layouts. Update the [vCard](public/Sardor-Sunatullayev.vcf) when contact details change.

[Shelf stats](/shelf#stats) groups rated titles by genre and score. A visitor’s match is 100 × (1 − average absolute score difference / 9) across titles both people rated on a 1–10 scale. The visitor’s ratings stay local.

A build produces a separate HTML page and 1200 × 630 share image for each Shelf title, for example `/shelf/death-note`. The [generator](scripts/title-pages.ts) uses the local cover and backdrop.

For a **Shelf entry**, use the exact same title in the collection and details file. For example, `Death Note` maps to `death-note.webp` in [posters](public/posters/) and [backdrops](public/backdrops/). Record artwork credits in [POSTERS.md](POSTERS.md).

</details>

<details>
<summary><strong>Guestbook moderation</strong></summary>

The [guestbook](guestbook/index.html) queues messages in Neon PostgreSQL until an approved reviewer publishes them. The public API only returns published messages. Google sign-in requires a verified account on the server’s allowlist.

Set `DATABASE_URL` (or `POSTGRES_URL`) and `GOOGLE_CLIENT_SECRET` on the server. The OAuth client ID is preconfigured and can be overridden with `GOOGLE_CLIENT_ID`. For a different canonical domain, set `ADMIN_ORIGIN` to its HTTPS origin and register that origin’s OAuth callback in Google Cloud. Keep credentials out of Git and browser code.

### Publishing and storage

The first request for missing tables or columns runs the additive setup in [database.js](scripts/database.js). Use a Neon branch to test upgrades. The server role needs permission to create tables in the public schema and alter the existing guestbook table for this upgrade. Existing messages and sessions are retained.

The private studio saves each publication directly to Neon. Reload the public page to see changes. Original Shelf entries and Now text can be restored. New journal entries and uploads are managed separately from the static archive. Photos are resized to a maximum of 2560 pixels and encoded as WebP before upload. Keep the original files separately. The database stores a single optimized copy with each photo.

Only 10/10 titles qualify for the ranking. Completion years populate the annual recap. Personal lists and shared-favorite matching stay in the visitor's browser.

The overview counts page views and estimates visits per tab after 30 minutes of inactivity. The server stores daily totals by route. No visitor identifier is sent for analytics. The guestbook uses separate rate limits for submissions and reactions.

Run `npm run build` followed by `node tests/studio-test.mjs` for a local Chrome test with temporary PostgreSQL storage and a test session. This exercises publishing, moderation, sharing and sign-out without contacting a production database.

For local development, use a separate Neon branch and put server variables in an ignored `.env.local` file. Without a database the local public form uses files outside the project, and Google review is disabled. Run `node tests/guestbook-test.mjs` and `node tests/admin-test.mjs` for isolated checks.

</details>

<details>
<summary><strong>Testing and deployment</strong></summary>

With the dev server running on port 5174, run these checks in a second terminal. The browser tests use Playwright with Google Chrome installed.

```sh
node tests/navigation-test.mjs
node tests/worlds-test.mjs
node tests/os-test.mjs
node tests/art-test.mjs
node tests/poster-test.mjs
node tests/portrait-test.mjs
node tests/lens-test.mjs
node tests/mobile-test.mjs
node tests/features-test.mjs
node tests/secrets-test.mjs
node tests/guestbook-test.mjs
node tests/shelf-test.mjs
node tests/grid-test.mjs
node tests/lab-test.mjs
```

For a production preview, run the type check and build first.

```sh
npm run build
npm run preview
```

To check the main routes and the Shelf API against that preview, set `SITE_URL` to the origin Vite prints, without a trailing slash. The PowerShell example below uses the default preview port.

```powershell
$env:SITE_URL = "http://localhost:4173"
node tests/server-test.mjs
```

### Portfolio checks

[GitHub Actions](.github/workflows/portfolio.yml) builds the site on pull requests and pushes to main. It checks internal links and artwork, tests browser history, simulates a WebGL context loss and runs axe and keyboard tests. Lighthouse reports for six routes appear in the run summary and as JSON artifacts. Performance below 90 generates a warning because runner load affects timing.

To repeat those checks locally, build the site, start the preview and run the following commands in a second terminal with Chrome installed.

```sh
export SITE_URL=http://127.0.0.1:4173
node tests/portfolio-assets.mjs
node tests/return-test.mjs
node tests/graphics-test.mjs
bash scripts/audit-pages.sh
npm run test:a11y
```

The [visit helper](src/visit.ts) stores the latest browsing position in the current tab. Opening a direct link takes priority. The Lab saves the scene and instrument settings. Camera and audio permissions stay under visitor control.

### Deployment

Import the repository root as a single Vercel project. [vercel.json](vercel.json) sets the install and build commands, publishes `dist/`, and redirects retired pages and maps `/map`, `/projects`, `/credentials`, `/lab` and `/shelf` to their HTML pages. Vercel deploys the Shelf and guestbook APIs as Node.js functions.

</details>

---

<p align="center">
  <a href="https://astrospectrum.uz/photos">More photos</a> &nbsp; · &nbsp;
  <a href="https://t.me/astro_spectrum">Telegram</a> &nbsp; · &nbsp;
  <a href="https://www.instagram.com/astro_spectrum/">Instagram</a> &nbsp; · &nbsp;
  <a href="https://www.linkedin.com/in/astrospectrum/">LinkedIn</a>
</p>
