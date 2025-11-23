# StreamFlix (Demo)

Minimal demo UI for a Netflix-like streaming front-end. This repo is organized to be easy to scale toward a mid-level project.

Structure added:
- `data/movies.json` — dummy movie dataset (used by frontend via fetch)
- `index.html`, `login.html`, `script.js`, `style.css` — main files (kept at root for demo)
- `assets/` (recommended) — place to store images, icons, videos in future

What's included
- Header, hero, carousel, responsive grid
- Modal detail with playable trailer (YouTube/embed/mp4)
- Real-time search filtering
- Dark mode persistence
- Wishlist (localStorage)
- Login mock (localStorage)
- Skeleton shimmer while images load
- Infinite scroll (client-side cloning)
- Dynamic rendering from `data/movies.json`

How to run
1. Start a simple HTTP server from the project root:
```bash
cd /home/fakih/workspace
python3 -m http.server 8000
# open http://localhost:8000/index.html
```

Alternatively you can run the bundled Node API (provides persistence to `data/movies.json`):

```bash
cd /home/fakih/workspace
npm install
# start the server (serves static files and the API)
npm start
# open http://localhost:3000/index.html
```

Next steps to make it more "mid-level" ready
- Move JS/CSS into `js/` and `css/` folders and use a bundler (esbuild/webpack/rollup)
- Add build scripts for minification
- Replace client-side mock data with an API endpoint
- Add a real auth backend and protect wishlist on server
- Add tests and CI, branch workflow (develop/main)

If you want, I can now:
- Move `style.css` and `script.js` into `css/` and `js/` folders and update paths
- Create a `pages/movie.html` detail page that reads `?id=` and fetches the specific movie
- Create `assets/` folder and put a few sample images
