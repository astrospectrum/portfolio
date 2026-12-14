# Between Code & Light

I'm Sardor Sunatullayev, a software engineer and photographer from Tashkent, Uzbekistan. I work at Unicon Soft and build [AstroSpectrum](https://astrospectrum.uz/). Most of my work is in backend development. This is where I share my photographs, experiment with browser graphics, and keep track of what I watch and play.

![The portfolio homepage with a beam of orange light cutting through a mountain ridge](docs/portfolio.jpg)

## A few places to start

### Photography · `/#light`

Scroll through the gallery or pick a thumbnail. The expand button shows the full photograph, including the parts cropped out on a phone. More of my work is on [AstroSpectrum](https://astrospectrum.uz/photos).

### The Lab · `/lab`

There are eight experiments. Try dragging slowly in **Liquid Light** to paint a ribbon, then flick across it to stir the ink. In **Resonant Matter**, turn on sound and drag to change the chord. In **Solar Atlas**, tap a planet to inspect it. You can share a scene by copying its URL, like `/lab#solar-atlas`.

### The Shelf · `/shelf`

I keep my ratings for films, TV shows, cartoons and anime here, along with my favorite games. Search by title, filter by category, or switch from posters to a list. The player at the top streams [Sweden by C418](https://c418.bandcamp.com/track/sweden) from Bandcamp.

## Run locally

Use Node.js 24 and npm. The site runs without a database, API keys or an environment file.

```sh
git clone https://github.com/astrospectrum/portfolio.git
cd portfolio
npm ci
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open [the portfolio](http://127.0.0.1:5174/), [the Lab](http://127.0.0.1:5174/lab) or [the Shelf](http://127.0.0.1:5174/shelf). To replay the sunset and sound prompt during the same session, open [/?intro](http://127.0.0.1:5174/?intro).

### Lab controls

| Key | Action |
| --- | --- |
| `←` / `→` | Previous or next experiment |
| `1`–`8` | Jump to an experiment |
| `Space` | Pause or resume |
| `F` | Hide or show the interface |
| `Esc` | Leave focus mode |

The Controls panel can export a PNG without the interface. Live scenes use WebGL 2. Browsers without it show still previews, and reduced-motion settings start scenes paused. **ASCII Mirror** works with a sculpture by default. Its optional camera mode requires permission and HTTPS or localhost. Frames stay in the browser.

## How the site works

[Vite](vite.config.ts) builds separate HTML pages for the portfolio, Lab, Shelf and [404 page](404.html). TypeScript handles interaction, GSAP drives transitions, and the WebGL shaders render the landscapes and experiments.

The Shelf keeps my ratings separate from title metadata. [The API](api/shelf.js) serves [details.json](src/details.json) at `/api/shelf` via `GET` or `HEAD`. Development and preview use the same handler as Vercel. If the request fails, [the viewer](src/posters.ts) loads a bundled copy.

### Updating the content

| Change | Where to edit |
| --- | --- |
| Bio, portraits and contact links | [index.html](index.html) and [public/](public/) |
| Photo order, captions, alt text and crop focus | [src/photos.ts](src/photos.ts) and [public/lens/](public/lens/) |
| Lab scenes, controls and rendering | [scenes.ts](src/lab/scenes.ts), [main.ts](src/lab/main.ts) and [engine.ts](src/lab/engine.ts) |
| Shelf categories, titles, ratings and notes | [src/collection.ts](src/collection.ts) |
| Release years, descriptions and trailer IDs | [src/details.json](src/details.json) |

For a **photograph**, set `focus` to a pair of coordinates measured from the top left. For example, `[0.62, 0.52]` keeps the crop centered just to the right of the image midpoint.

For a **Shelf entry**, use the exact same title in the collection and details file. For example, `Death Note` maps to `death-note.webp` in [posters](public/posters/) and [backdrops](public/backdrops/). Record artwork credits in [POSTERS.md](POSTERS.md).

## Verify and deploy

With the dev server running on port 5174, run these checks in a second terminal. The browser tests use Playwright with Google Chrome installed.

```sh
node navigation-test.mjs
node portrait-test.mjs
node lens-test.mjs
node grid-test.mjs
node lab-test.mjs
```

For a production preview, run the type check and build first.

```sh
npm run build
npm run preview
```

To check the three main routes and the Shelf API against that preview, set `SITE_URL` to the origin Vite prints, without a trailing slash. The PowerShell example below uses the default preview port.

```powershell
$env:SITE_URL = "http://localhost:4173"
node server-test.mjs
```

Import the repository root as a single Vercel project. [vercel.json](vercel.json) sets the install and build commands, publishes `dist/`, and maps `/lab` and `/shelf` to their HTML pages. Vercel deploys the Shelf API as a Node.js function.

---

[AstroSpectrum](https://astrospectrum.uz/) · [Telegram](https://t.me/astro_spectrum) · [LinkedIn](https://www.linkedin.com/in/astrospectrum/)
