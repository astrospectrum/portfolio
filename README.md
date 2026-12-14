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

Open [the portfolio](http://127.0.0.1:5174/), [the Lab](http://127.0.0.1:5174/lab) or [the Shelf](http://127.0.0.1:5174/shelf). To watch the optional sunset and choose a sound setting, open [/?intro](http://127.0.0.1:5174/?intro).

<details>
<summary><strong>Architecture and content guide</strong></summary>

[Vite](vite.config.ts) builds separate HTML pages for the portfolio, Projects, Credentials, Now, Photo map, Lab, Shelf and [404 page](404.html). TypeScript handles interaction, GSAP drives transitions, and the WebGL shaders render the landscapes and experiments.

The Shelf keeps my ratings separate from title metadata. [The API](api/shelf.js) serves [details.json](src/details.json) at `/api/shelf` via `GET` or `HEAD`. Development and preview use the same handler as Vercel. If the request fails, [the viewer](src/posters.ts) loads a bundled copy.

### Updating the content

| Change | Where to edit |
| --- | --- |
| Projects and credentials | [projects/index.html](projects/index.html) and [credentials/index.html](credentials/index.html) |
| Bio, portraits and contact links | [index.html](index.html) and [public/](public/) |
| Photo order, captions, alt text and crop focus | [src/photos.ts](src/photos.ts) and [public/lens/](public/lens/) |
| Lab scenes, controls and rendering | [scenes.ts](src/lab/scenes.ts), [main.ts](src/lab/main.ts) and [engine.ts](src/lab/engine.ts) |
| Shelf categories, titles, ratings and notes | [src/collection.ts](src/collection.ts) |
| Release years, descriptions and trailer IDs | [src/details.json](src/details.json) |

For a **photograph**, set `focus` to a pair of coordinates measured from the top left. For example, `[0.62, 0.52]` keeps the crop centered just to the right of the image midpoint.

The [Now page](now/index.html) and public Shelf use the same `watching` list. Edit `watching`, `watchlist` and `reviews` in [collection.ts](src/collection.ts). Visitors’ lists and reviews are stored in their own browser. The public Favorites filter shows ratings of 9.7 and above. Masterpiece only includes titles rated exactly 10/10.

For a **Shelf entry**, use the exact same title in the collection and details file. For example, `Death Note` maps to `death-note.webp` in [posters](public/posters/) and [backdrops](public/backdrops/). Record artwork credits in [POSTERS.md](POSTERS.md).

</details>

<details>
<summary><strong>Testing and deployment</strong></summary>

With the dev server running on port 5174, run these checks in a second terminal. The browser tests use Playwright with Google Chrome installed.

```sh
node navigation-test.mjs
node portrait-test.mjs
node lens-test.mjs
node mobile-test.mjs
node shelf-test.mjs
node grid-test.mjs
node lab-test.mjs
```

For a production preview, run the type check and build first.

```sh
npm run build
npm run preview
```

To check the seven main routes and the Shelf API against that preview, set `SITE_URL` to the origin Vite prints, without a trailing slash. The PowerShell example below uses the default preview port.

```powershell
$env:SITE_URL = "http://localhost:4173"
node server-test.mjs
```

Import the repository root as a single Vercel project. [vercel.json](vercel.json) sets the install and build commands, publishes `dist/`, and maps `/now`, `/map`, `/projects`, `/credentials`, `/lab` and `/shelf` to their HTML pages. Vercel deploys the Shelf API as a Node.js function.

</details>

---

<p align="center">
  <a href="https://astrospectrum.uz/photos">More photos</a> &nbsp; · &nbsp;
  <a href="https://t.me/astro_spectrum">Telegram</a> &nbsp; · &nbsp;
  <a href="https://www.instagram.com/astro_spectrum/">Instagram</a> &nbsp; · &nbsp;
  <a href="https://www.linkedin.com/in/astrospectrum/">LinkedIn</a>
</p>
