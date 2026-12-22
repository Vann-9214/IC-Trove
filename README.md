# IC Trove

A clean, minimal personal curation website for open source projects (sourced from GitHub starred repositories) and websites. Built as a fully static Next.js site with zero backend to maintain.

## Stack

- **Next.js (App Router)** with `output: "export"` (static HTML/CSS/JS)
- **TypeScript** & **Tailwind CSS** (archival minimal light theme)
- **JSON data files** in `data/` + static images in `public/images/`
- **Build-time validation** (`scripts/validate-data.ts`, runs automatically on `prebuild`)
- **Vitest** unit tests for search, tag filtering, sorting, and data validation
- **Web3Forms** for the "Suggest a Find" form
- **Vercel** static hosting

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Useful Scripts

- `npm run validate` — checks `data/site.json`, `data/open-source.json`, `data/websites.json`, and all referenced images
- `npm run sync-stars` — refreshes star counts, descriptions, tags, and newly starred repos from GitHub (`Vann-9214`)
- `npm test` — runs Vitest unit tests
- `npm run typecheck` — runs `tsc --noEmit`
- `npm run build` — runs validation and exports the static site to `out/`

## Configure Site Info & Form (`data/site.json`)

Before publishing, update `data/site.json` with:
1. Your real `mailto:` address (and any additional contact links such as LinkedIn).
2. Your free public Web3Forms access key (`web3formsAccessKey` — get one at [web3forms.com](https://web3forms.com)).
3. Optional custom avatar image in `public/images/` (replacing `/images/avatar.svg`).

## Add a New Card (4-Step Owner Flow)

1. **Add Images:** Drop screenshots into `public/images/` (or `public/images/repos/`). Use unique filenames such as `<slug>-1.png`. Images larger than ~1 MB trigger a build warning so you can compress them.
2. **Add the Entry:** Append an object to `data/open-source.json` or `data/websites.json`:

   ```json
   {
     "slug": "my-new-find",
     "name": "My New Find",
     "url": "https://example.com",
     "description": "Short summary shown on the card.",
     "fullDescription": "Longer write-up shown in the detail overlay.\n\nUse blank lines for paragraph breaks.",
     "tags": ["design", "tools"],
     "images": [
       { "src": "/images/my-new-find-1.png", "alt": "Homepage screenshot" }
     ],
     "dateAdded": "2026-12-22"
   }
   ```

3. **Build Check:** Run `npm run validate` (or `npm run build`). The build fails with a clear error on invalid JSON, missing required fields, duplicate slugs across both files, invalid `YYYY-MM-DD` dates, empty image arrays, or missing image files.
4. **Redeploy:** Commit the updated JSON file and images, and push to `main`. Vercel automatically validates, builds, and publishes the updated site (keeping the previous deploy live if validation fails).

## Auto-Sync GitHub Stars

A scheduled GitHub Action ([sync-stars.yml](.github/workflows/sync-stars.yml)) runs daily at `04:00 UTC` (and can also be triggered manually from the **Actions** tab on GitHub). It runs `npm run sync-stars`, validates the updated JSON with `npm run validate`, and commits any changes to `main` so Vercel automatically redeploys with fresh star counts and newly starred repos.

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import the repository in [vercel.com/new](https://vercel.com/new).
3. Keep the default Next.js settings (Vercel detects `output: "export"` and serves `out/`).
4. Click **Deploy**.
