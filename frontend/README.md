# Frontend (Vite + React + TypeScript)

Quick scaffolded frontend for Campus LFP.

Setup

```bash
cd frontend
npm install
npm run dev
```

Notes
- Uses Tailwind CSS via CDN for development (quick start). To integrate Tailwind properly as a PostCSS plugin, install `tailwindcss`, `postcss`, and `autoprefixer` and restore `postcss.config.cjs` and `tailwind.config.cjs`.
- Configure API base URL via `VITE_API_BASE_URL` env var (defaults to `http://localhost:8080`).
- Main source: `src/` — components, pages, services.

To switch to npm-based Tailwind:

```bash
cd frontend
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

Then add Tailwind directives to `src/index.css` and remove the CDN script from `index.html`.
