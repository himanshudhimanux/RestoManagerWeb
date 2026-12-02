# RestoManager Web

React 19 + Vite + Bootstrap 5 web app for RestoManager, a multi-restaurant dine-in QR ordering SaaS.
One app with four areas: restaurant admin (`/admin`), kitchen display (`/kitchen`), customer QR menu (`/m/:token`)
and Super Admin (`/platform`).

API server: [RestoManagerServer](https://github.com/himanshudhimanux/RestoManagerServer).

## Development

```bash
npm install
npm run dev     # http://localhost:5173 — proxies /api and /socket.io to the API on http://localhost:5000
npm test        # unit tests (Node's built-in test runner)
npm run build   # production build in dist/
```

Point the dev proxy at another API with `VITE_PROXY_TARGET=http://host:port npm run dev`.

## Configuration

Copy `.env.example` to `.env` if you need to override defaults:

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | API base URL (default `/api/v1`, same origin) |
| `VITE_SOCKET_URL` | Socket.IO origin if different from the page (default: same origin) |
| `VITE_SUPPORT_EMAIL` | Shown as "Help & Support" in the sidebar |

## Installable app (PWA)

The app can be installed on phones, tablets and desktops ("Install app" in the account menu or the kitchen
display header; on iPhone/iPad: Share → Add to Home Screen). No extra packages are used:

| File | Purpose |
|---|---|
| `public/manifest.webmanifest` | Name, colours, icons, shortcuts (Orders, Kitchen display, Billing) |
| `public/sw.js` | Service worker: hashed assets cache-first, pages network-first with `offline.html` fallback, notification clicks. API and Socket.IO are never cached. Registered in production builds only. |
| `public/_headers` | Netlify: `sw.js` and the manifest are never cached; assets are immutable |
| `scripts/generate-icons.mjs` | Regenerates `public/icons/*.png` from the logo artwork (`node scripts/generate-icons.mjs`) |

Requires HTTPS (or `localhost`). Test with `npm run build && npm run preview`, then Chrome DevTools → Application.

## Production

Recommended: build this app and let the API serve `dist/` (`SERVE_CLIENT=true`, `CLIENT_DIST=<path to dist>`),
so the app, API and WebSockets share one origin. See the server repository's README for deployment.
