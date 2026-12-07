# Deploying Holiday Kingdoms to Netlify

## What is already done

The deploy setup is verified against the Netlify Server docs
(https://docs.netlify.com/build/server/):

- Server entry is `netlify/server/index.ts`, the only file Netlify looks for. It
  exports a plain Node `http.createServer()` without calling `listen()`, which is
  exactly the documented pattern for a request listener, and it supports
  WebSockets. The same game engine also runs locally via `server/local.ts`.
- `npm run build` passes (`tsc -b && vite build`). The build output is `dist/`.
- `netlify.toml` sets the build command (`npm run build`), publish directory
  (`dist`), Node 24 (Netlify Server requires Node 24 or later), the server
  region (`fra`, Frankfurt, closest to the players in Nigeria) and
  `scale.max = 1`.
- The client connects to the server on the same origin at `/ws`. Static files
  are served by the CDN first, so `/ws` and `/api/health` reach the server.
- No environment variables are needed. No secrets exist in this project.

## Why max = 1 instance matters

Rooms live in the server instance's memory. If two players in the same room
landed on different instances, they would be in different rooms and never see
each other. On the Free and Personal plans Netlify already caps a server at
1 instance, and the config pins that, so a future plan change cannot split
rooms. Do not raise `max` unless room state moves out of instance memory
(for example into Netlify Database or Blobs).

## What the user needs to do (the only step that needs them)

There is no Netlify token or login saved here, so the deploy itself has to be
started by TMB in the Netlify dashboard. It takes about five minutes:

### 1. Check the team is credit-based

Netlify Server is in Early Access and is available on credit-based plans,
including the free credit-based plan. If the team is on a legacy
(non-credit-based) plan, the server will not run: create a new team or switch
the team to a credit-based plan first. Check at Team settings -> Billing. No
separate Early Access signup or toggle is documented; the server is detected
from `netlify/server/` during the build.

### 2. Import the GitHub repo

1. In the Netlify dashboard, click **Add new site -> Import an existing
   project**.
2. Choose GitHub and pick **toluwanibakare/holiday-kingdoms**.
3. Build settings (already in `netlify.toml`, confirm they show up this way):
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Node version: 24
4. No environment variables are needed. Click **Deploy**.

Netlify detects `netlify/server/` during the build, bundles the server, and
deploys it together with the site. A production deploy only goes live once its
server has started, so a server that cannot start never takes over.

### 3. Verify the live site

1. Open the site URL Netlify gives you (something like
   `https://holiday-kingdoms.netlify.app`).
2. Open `https://<your-site>/api/health` in a browser. It should answer
   `{"ok":true,"rooms":0}`.
3. Open the site in two browsers (or a phone and a desktop), create a room in
   one, join with the 4-letter code in the other, and play one round. Both
   screens should update live.
4. If the game ever shows a connection error on first load, wait a few seconds
   and let it retry: a server that has been idle scales to zero, and the first
   visitor waits for a fresh instance to start. The client retries the
   WebSocket connection every 2 seconds, so it recovers on its own.

## What you need for the hackathon submission

- **Live Netlify site URL**: the site URL from step 2 above.
- **Netlify team slug**: Team settings -> General -> Team slug.
- **Theme**: Games. **Primitive**: Netlify Server.
- **How the app uses it**: real-time multiplayer rooms, live duels and the
  leaderboard run over WebSocket connections held open by Netlify Server.

## Things not to do

- Do not add a single-page-app rewrite rule such as `/* /index.html 200`.
  Redirect rules run before the server, so that rule would swallow `/ws` and
  the game could never connect. The app is one page at `/` and needs no
  rewrite.
- Do not publish a new production deploy after the Track 1 deadline
  (Mon Dec 7, 11:59pm PT) until the winners are announced. The site is judged
  as at its last production deploy before the deadline.
- Do not raise `server.scale.max` above 1 (see above).

## Deploy previews

Every pull request gets a deploy preview with its own server, so backend
changes can be tested on a preview URL before they reach production.

## CLI alternative (optional)

If you prefer the command line, install Netlify CLI 27.17.0 or later, run
`netlify login`, then from the project root run `netlify deploy --build`.
The dashboard import above is the recommended route for this project.

## Troubleshooting

- **Build fails with a Node version error**: the build must use Node 24 or
  later. `NODE_VERSION = "24"` is set in `netlify.toml`; check the deploy log
  shows Node 24.
- **Site loads but the game never connects**: check `/api/health` first. If
  it answers, the server is up and the problem is the client. If it 404s,
  check the deploy log for a server bundling error.
- **Players in the same room cannot see each other**: check the server is
  running on one instance only. The Server page in the Netlify UI shows how
  many instances ran.
