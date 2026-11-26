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

## Production

Recommended: build this app and let the API serve `dist/` (`SERVE_CLIENT=true`, `CLIENT_DIST=<path to dist>`),
so the app, API and WebSockets share one origin. See the server repository's README for deployment.
