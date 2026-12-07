# Holiday Kingdoms

A real-time multiplayer family game for the **Netlify Unwrapped** hackathon,
Track 1 (Dec 1-7, 2026), theme **Games**. Built with **Netlify Server** as the
core primitive.

Everyone joins from their phone. Each player raises a snowy holiday kingdom,
earns coins and bricks in quick holiday rounds, spends them on buildings,
challenges rivals to duels, forms alliances, and climbs a live leaderboard.
The biggest kingdom at the end is crowned **Holiday Monarch**. The kingdom
is a village you can see, Clash of Clans style, with your buildings standing
on snowy ground, and Santa says ho ho ho when he brings a gift bag.

## How a game works

- **Lobby:** the host creates a room and shares a 4-letter code. 2 to 8
  players join, pick a kingdom colour and emblem. Santa brings every kingdom
  a first gift bag with a starting power.
- **Earn rounds (5 per game):** all players play at once. The round is drawn
  from a pool of nine games, no repeats in one game: Holiday Trivia, Naija
  Trivia, Word Scramble, Memory Match, Ball Pool, Naija Ludo, Naija Whot,
  Scrabble, Ayo. Winners get a Santa gift bag with coins, bricks, and
  sometimes a power.
- **Build phase (after each round):** spend coins and bricks on buildings.
  Cottage (+5 pts), Bakery (+10), Market (+15, earns 5 coins a round),
  Tower (+20, halves what a duel can steal), Castle (+40).
- **Duels:** challenge any rival to 3 quick trivia questions. The winner
  steals 15% of the loser's coins (7% if they have a Tower). A Shield power
  blocks one steal. Duels open after the first round, with a 60 second
  cooldown.
- **Alliances:** invite a rival to ally. Allies cannot duel each other and
  can gift up to 10% of their coins once a round.
- **Powers (from Santa's gift bags, max 2 held):** Shield, Double Coins,
  Brick Bonus (+20 bricks), Freeze (one rival cannot duel for a round).
- **End:** after the 5th round and a final build phase, or when the host ends
  the game early, the kingdom with the most points is crowned Holiday
  Monarch. Rematch starts a fresh game in the same room.

Kingdom points are building points + coins held + duel wins. The server is
the authority for all scoring; the client never trusts its own score.

## Controls

Everything is tap or click, built for phones first. No keyboard is needed
except where a game asks you to type: Word Scramble and Scrabble take typed
answers, trivia is four big answer buttons.

- **Join or host:** tap Create Room for a 4-letter code, or enter a code to
  join. Pick a name, a kingdom colour and an emblem.
- **Build:** tap a building card in the build phase, then Buy. Tap a
  building in your village to see what it does.
- **Duel:** tap Duel on a rival's card, then answer the 3 questions fast.
- **Ally:** tap Ally on a rival's card to send an invite. Tap Accept on an
  invite to ally. Allies can gift coins to each other once a round.
- **Powers:** tap a power on your kingdom card to use it.
- **Sound:** the mute toggle in the HUD silences Santa's ho ho ho, the
  jingles and all sound effects. Sounds are made in code with the Web Audio
  API and speech synthesis, so there are no audio files.

## Game content

- Holiday Trivia: 60 questions. Naija Trivia: 30 questions. Every answer
  was checked against known facts.
- Word Scramble: 40 holiday words and 30 Naija and Pidgin words.
- Naija Whot uses the standard 54-card Whot deck, with the usual special
  cards: 1 Hold On, 2 Pick Two, 5 Pick Three, 8 Suspension, 14 General
  Market, 20 Whot.
- Scrabble uses the standard English tile distribution and a bundled word
  list for validation.
- Ayo starts with the standard 12 pits of 4 seeds.

## Run it locally

Prerequisites: Node.js 24 or later, npm.

```sh
npm install
npm run dev:server   # game server on http://localhost:8787, WS at /ws
npm run dev          # Vite dev server on http://localhost:5173
```

Open http://localhost:5173 in two or more browser windows (or on your phone
on the same network, using your machine's address) and play.

The same server code runs locally and on Netlify: `server/engine.ts` holds
all game logic, `server/local.ts` runs it on plain Node + `ws` for local
development, and `netlify/server/index.ts` is the Netlify Server entry.

You can also run the whole thing the official way with the Netlify CLI
(version 27.17.0 or later), which serves the site and the server together:

```sh
npx netlify dev
```

## Deploy to Netlify

See [DEPLOY.md](DEPLOY.md) for the full deploy steps: checking the team is
on a credit-based plan, importing the GitHub repo, build settings
(`npm run build`, publish `dist`, Node 24), and verifying the live site.
No environment variables are needed. Netlify detects
`netlify/server/index.ts` during the build, bundles the server, and deploys
it together with the site, so the client connects to `/ws` on the same
origin with no extra config. Every deploy, including deploy previews, gets
its own server.

Game rooms live in the server instance's memory. On the free plan there is
exactly one instance, so every player in a room always reaches the same
room state. Rooms expire after 30 minutes without activity.

## Test the full game flow

`scripts/test-flow.ts` plays a complete 5-round game with two scripted
WebSocket clients against the local server and checks every step: room
create/join, join and start errors, an earn round, Santa gift bags, a
building buy, the live leaderboard, a duel, an alliance with a gift, a
power use, natural game end with a Holiday Monarch, rematch, and the host
end-game path.

```sh
npm run dev:server   # in one terminal
npm run test:flow    # in another; takes about 8 minutes for a full game
```

Screenshots of each screen (desktop and phone widths) live in
`screenshots/`. Capture them with:

```sh
~/workspace/dev3pack/video/venv/bin/python scripts/shots-flow.py
```

## Project layout

```text
netlify/server/index.ts   Netlify Server entry (exports the game server)
server/engine.ts          All game logic: rooms, rounds, duels, alliances
server/local.ts           Local dev entry (plain Node + ws, port 8787)
src/shared/               Types, message protocol, trivia and word banks
src/client/               React UI: screens, mini-games, kingdom card
src/App.tsx               App root, snowy day-and-night theme
scripts/test-flow.ts      Scripted end-to-end flow test
scripts/shot.py           Single-screen screenshot helper
scripts/shots-flow.py     Full-game screenshot driver (Playwright)
screenshots/               Screen captures, desktop and phone widths
```

## Known limits

- Rooms live only in server memory. Restarting the server ends every game
  in progress, and there is no persistence across games.
- One server instance holds all rooms. That fits the free plan (1 instance),
  but the game is not designed to share rooms across instances.
- The mini-games are simplified race and clock versions (Naija Ludo is a
  race, Whot and Scrabble are played against the clock). Full board play
  is out of scope for this version.
