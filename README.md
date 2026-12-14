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
