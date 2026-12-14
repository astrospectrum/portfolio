# Between Code & Light

One Vite project serves the portfolio at `/`, the collection at `/shelf`, and a read-only JSON endpoint at `/api/shelf`. The Shelf uses the API for title details and has a static fallback if the endpoint is unavailable.

## Local development

Use Node 24 LTS. Run `npm ci` once after cloning to install the locked dependencies. Then use either `npm run dev` or `pnpm run dev` from this directory. Open the URL printed by Vite. Only one dev server is needed.

Run `npm run build` followed by `npm run preview` to preview production assets with the API. Run `node server-test.mjs` after building to check both development commands and preview. The test needs both npm and pnpm installed.

## Vercel

Import this directory as one Vercel project, or run the Vercel CLI from the root. The root contains `vercel.json`, `api/`, and `package.json`. Vercel builds the static pages into `dist/` and deploys `api/shelf.js` as a Node function on the same domain. No environment variables or external database are needed. The original photos in `me/` are excluded from uploads. The optimized website copies are in `public/`.

## Editing

- Edit titles, categories and ratings in `src/collection.ts`.
- Edit years, genres, descriptions and trailer IDs in `src/details.json`.
- Store artwork in `public/posters/` and `public/backdrops/`.
- The dev and preview middleware in `vite.config.ts` uses the same API handler as Vercel.

## Through My Lens

The photography chapter keeps the original `/#light` anchor. Edit `src/photos.ts` to change the sequence, captions and focal points. Store optimized images in `public/lens/`. Focus coordinates range from 0 to 1, measured from the top left. The full-frame button shows the entire image without cropping.

Run `node lens-test.mjs` with the development server on port 5174, or set `SITE_URL` to its origin.

## The Lab

Open `/lab` to explore the eight browser-based experiments. The arrow keys cycle through them, 1–8 select directly and F hides the interface. Each scene has a shareable URL fragment such as `/lab#solar-atlas`. Controls includes an image export without the interface.

The renderer uses WebGL 2. Browsers without it show local previews from `public/lab/`. Reduced-motion preferences start the scenes paused. ASCII Mirror uses the camera only after a button press and permission. It needs HTTPS or localhost. Frames are processed in the browser.
