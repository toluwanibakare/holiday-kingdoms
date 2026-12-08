<p align="center">
  <img src="public/logo.svg" alt="Holiday Kingdoms logo" width="96" height="96" />
</p>

<h1 align="center">Holiday Kingdoms</h1>

<p align="center">
  A real-time 3D multiplayer family strategy and mini-game showdown built for the <strong>Netlify Unwrapped</strong> hackathon (Track 1: Games), powered by <strong>Netlify Server</strong> WebSockets.
</p>

---

## Overview

**Holiday Kingdoms** is a browser-first, no-install multiplayer game designed for family game night on phones, tablets, and laptops.

You open directly onto a live, rotating **3D snowy island village** where every player begins on a fresh slate with a starter Castle, wooden courtyard fences, standing pine trees, a sculpted **Kingdom Emblem Statue**, animated villagers, patrolling guards, and **Santa Claus with his 4-reindeer chariot**. Across five fast rounds, everyone plays holiday and Naija mini-games at the same time to earn **Coins**, **Bricks**, and **Santa Gift Bags**, then spends resources to build and rearrange their 3D kingdom, chop pine trees for **Wood** (balancing harvest against tree defense), arm their military, scout and duel rivals, ally with family, and race to be crowned **Holiday Monarch**.

---

## Key Features

### 1. Live 3D Snowy Village (Three.js + Blender GLB)
- **Immediate 3D Entry:** Launching the app opens straight onto a full-viewport (`100dvh`) rotating 3D snowy island rather than a static form.
- **Blender GLB Assets + Procedural Fallbacks:** Custom Blender models in `public/models/` (`castle`, `cottage`, `bakery`, `market`, `tower`, plus `santa`, `pip`, `villager`, `guard`, and `monarch` characters) load automatically via `GltfModels.tsx` with built-in procedural Three.js fallbacks so the scene never breaks.
- **Painterly PBR Textures & GLSL Water:** Procedural canvas textures for snow, cobble, chiseled stone masonry, timber planks, roof shingles, and frosted turf, paired with a custom GLSL animated ice-water shader, ACES Filmic tone mapping, and soft round snow particles with ground touchdown puffs.
- **Autonomous Day/Night & Sun/Moon Cycle:** Smooth 4-minute day-to-night cycle alternating **Full Moon** and **Half Moon** nights. At night, villagers wind down while guards continue patrolling, windows glow warm gold, and Watch Towers / Shore Lighthouses push back the dark.
- **Interactive World Mechanics:**
  - **Kingdom Emblem Statue:** Displays a 3D sculpted monument on the central plaza matching your chosen emblem and kingdom color.
  - **Choppable Pine Trees & Defense Trade-off:** Tap standing pine trees to chop them for **+15 Wood** (usable alongside Bricks for building), or keep them standing for **+3% steal protection** per tree.
  - **Rearrange Kingdom Plots:** Toggle **Move** in the upgrade dock to swap building positions anywhere across the five island plots.
  - **Santa's 4-Reindeer Chariot:** Parked in the open southern meadow with animated idle motions and interactive reindeer snort + sleigh-bell audio.
  - **Neighboring Kingdoms & Ally Visiting:** In multiplayer rooms, other players appear as distant snowy islands across the sea with floating username badges. Allies can be visited directly in 3D.
- **Device-Specific Framing:** Portrait mode on phones frames the island vertically with compact bottom sheets; landscape mode on tablets and laptops opens a wide panoramic vista with side-docked panels.

### 2. Storybook Onboarding Flow
- **Story Mode (`StoryOverlay.tsx`):** Three-beat storybook parchment dialogue featuring **Elder Claus**, **Pip the Builder**, and **Captain Frost** with sculpted cloud speech bubbles, typewriter cadence, clickable progress pips, and keyboard shortcuts (`ArrowLeft`, `ArrowRight`, `Enter`, `Escape`).
- **Scroll-Free First-Run Guide (`FirstRunGuide.tsx`):** Compact 2x2 visual overview shown once to new players and replayable anytime.
- **2-Step Kingdom Setup:** Clean zero-scroll card (`1. Ruler & Room` and `2. Crest & Hero`) where colour, emblem, and character changes update the 3D plaza statue and hero live.

### 3. 20 Preset Computer (AI) Kingdoms
- Includes **20 distinct AI kingdoms** in `src/shared/bots.ts` (*Frostspire*, *Tinselholm*, *Jollof Keep*, *Suya Bastion*, *Northstar*, *Kano Citadel*, *Lagos Frost*, *Wintercrown*, and more) with four personalities: `aggressive`, `friendly`, `builder`, and `balanced`.
- Hosts can add 1 or 3 AI kingdoms at a time (up to 8 total players per room) directly in the lobby, making solo play or small-group family games immediately lively.
- AI kingdoms autonomously score in earn rounds, chop wood, construct buildings, arm for war, accept and answer duels, challenge rivals, send/accept alliance invites, and gift coins to allies.

### 4. Core Game Loop & Progression
- **Lobby (2 to 8 Players):** Host gets a 4-letter pairing code. Every player picks a name, kingdom color, emblem, and 3D character, and receives a starting Santa Gift Bag.
- **5 Earn Rounds (9 Mini-Games, No Repeats):**

| Mini-Game | Pays | Gameplay |
| :--- | :--- | :--- |
| **Holiday Trivia** | Coins | 5 questions (from a 60-question bank), 10 seconds each, speed bonus |
| **Naija Trivia** | Coins | 5 questions (30-question Nigerian culture, food, music & slang bank) |
| **Word Scramble** | Bricks | Unscramble 5 holiday and Naija/Pidgin words against the clock |
| **Memory Match** | Coins | Flip cards to match 8 holiday pairs in 45 seconds |
| **Ball Pool** | Coins | 8-ball style pocket game on canvas with live server score reporting |
| **Naija Ludo** | Bricks | Fast Ludo race with star-tile boosts |
| **Naija Whot** | Coins | 54-card Whot race with special cards (1 Hold On, 2 Pick Two, 5 Pick Three, 8 Suspension, 14 General Market, 20 Whot) |
| **Scrabble** | Bricks | 7 English letter tiles, form valid words checked against bundled dictionary |
| **Ayo** | Coins | 12-pit mancala seed-sowing race |

- **Build Phase (45 Seconds per Round):**

| Building | Cost | Points | Special Effect |
| :--- | :--- | :--- | :--- |
| **Castle** | Starter | +40 | Starting keep for every player (grows visually with kingdom level) |
| **Cottage** | 10 Coins | +5 | Fast early points and village growth |
| **Bakery** | 25 Coins, 10 Bricks/Wood | +10 | Cozy village expansion |
| **Market** | 40 Coins, 20 Bricks/Wood | +15 | Earns +5 bonus coins every round |
| **Watch Tower** | 50 Coins, 30 Bricks/Wood | +20 | Halves duel coin steals, raises the Shore Lighthouse, and reduces night darkness |

- **Kingdom Levels, XP & Military War Footing:** Building and winning rounds awards XP to level up your kingdom (unlocking stronger guards and higher attack/defense). Toggle **Military Ready** to fight at full defensive strength when scouted or challenged.
- **Duels, Alliances & Santa Powers:**
  - **Duels:** Head-to-head 3-question speed showdown (opens after Round 1, 60s cooldown). Winner steals 15% of the loser's coins (reduced by Tower and standing pine trees, or blocked by a Shield).
  - **Alliances:** Pair with one ally to prevent duels against each other, visit their 3D village, and gift up to 10% of your coins once per round.
  - **Santa Powers (max 2 held):** `Shield`, `Double Coins`, `Brick Bonus (+20)`, and `Freeze` (blocks a rival from dueling for one round).

### 5. Synthesised Web Audio & Spatial Ambience
- Zero downloaded audio files: everything is synthesised in `src/client/audio.ts` via the Web Audio API and browser speech synthesis.
- **Theme Track:** Upbeat **Winter Kingdom Medley** (*Deck the Halls* + *We Wish You a Merry Christmas*) with layered metallic sleigh bells jingling on every eighth-note pulse.
- **Spatial Village Ambience:** Camera position and zoom crossfade wind, plaza murmur, icy cove water, and market bustle.
- **SFX & Voice:** Santa's `Ho ho ho!`, reindeer snorts, hammer build thuds, coin chimes, duel horn, and crowning fanfare (all controlled by the HUD mute toggle).

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser Client (React 18 + Vite + Three.js / R3F)"]
    UI["Screens, Story Mode, First-Run Guide, Mini-Games, Effects"]
    Scene["3D Snowy Village (GLB + Procedural, Shaders, Collision, Ambience)"]
    Audio["Web Audio Engine (Medley, Sleigh Bells, Spatial Ambience, SFX)"]
    WSClient["WebSocket Client (src/client/ws.ts)"]
  end

  subgraph Server["Netlify Server / Local Node (ws)"]
    Entry["netlify/server/index.ts | server/local.ts"]
    Engine["Authoritative Engine (server/engine.ts)"]
    Bots["20 AI Kingdoms Loop (src/shared/bots.ts)"]
  end

  UI <--> Scene
  UI <--> Audio
  UI <--> WSClient
  WSClient <-->|"/ws (JSON Protocol)"| Entry
  Entry <--> Engine
  Engine <--> Bots
```

### Server Authority
All scoring, trivia answer keys, word validation, resource deductions, XP/levels, duel resolution, and AI bot actions live strictly in `server/engine.ts`. Trivia answers are stripped (`PublicTriviaQuestion`) before broadcasting to clients.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5.6, Vite 6, Tailwind CSS 4 |
| **3D Engine** | Three.js, `@react-three/fiber`, `@react-three/drei`, Blender `.glb` assets |
| **Real-Time Backend** | **Netlify Server** (`@netlify/server`), Node.js 24, `ws` WebSockets |
| **Audio** | Native Web Audio API + Web Speech API |
| **Testing** | Scripted WebSocket E2E flow (`tsx`), 3D collision verifier, Playwright screenshot driver |

---

## Project Structure

```text
netlify/server/index.ts         Netlify Server entry (exports createGameServer())
netlify.toml                    Build config, Node 24, region fra, scale.max = 1
server/
  engine.ts                     Authoritative multiplayer engine + AI kingdom loop
  local.ts                      Local Node + ws dev server (port 8787)
public/
  favicon.svg                   Royal winter shield favicon
  logo.svg                      Holiday Kingdoms crest logo
  models/                       Blender GLB buildings & characters
src/
  App.tsx                       App root, theme transitions, audio hooks, modals
  index.css                     Tailwind v4, typography, animations & bursts
  shared/
    types.ts                    Shared protocol, buildings, levels, scouting formulas
    bots.ts                     20 preset Computer (AI) Kingdoms
    data.ts                     Word lists, Whot deck, Scrabble tiles, Ayo helpers
    trivia.ts                   60 Holiday + 30 Naija verified trivia questions
    wordlist.json               Bundled English Scrabble dictionary
  client/
    screens.tsx                 Home (3D village + 2-step setup), Lobby, Earn, Build, End
    games.tsx                   All 9 earn-round mini-games
    ui.tsx                      HUD components, KingdomCard, Leaderboard, Rivals, DuelOverlay
    effects.tsx                 Animated CoinCounter, sparkle/coin bursts
    audio.ts                    Festive medley, jingling bells, spatial ambience, SFX
    ws.ts                       Reconnecting WebSocket hook
    village3d/
      VillageScene.tsx          R3F Canvas, ACES lighting, responsive camera, HUD & Move mode
      Terrain.tsx               PBR snowy island, GLSL water, choppable trees, Sun/Moon, Lighthouse
      Buildings3D.tsx           GLB + procedural buildings, build-pop animations, tower beacons
      Villagers.tsx             Patrolling villagers/guards, activities, Santa & 4-reindeer chariot
      EmblemStatue.tsx          Central 3D monument for the chosen kingdom emblem
      NeighborKingdoms.tsx      Distant player islands with hovering username tags
      StoryOverlay.tsx          Storybook parchment dialogue & portraits
      FirstRunGuide.tsx         Scroll-free 2x2 onboarding guide
      GltfModels.tsx            GLB loader with caching & procedural fallback
      collision.ts              2D obstacle & walker separation solver
      textures.ts               Procedural PBR CanvasTextures & GLSL ice-water shader
      orientation.ts            Portrait (mobile) vs landscape (tablet/laptop) camera presets
      layout.ts                 Plot coordinates and dynamic plot-swap resolver
scripts/
  test-flow.ts                  Full 5-round scripted multiplayer E2E test
  check-collision.ts            3D village obstacle & character collision verifier
  smoke.ts                      Quick server health & WebSocket smoke test
  shot.py / shots-flow.py       Playwright screenshot capture utilities
```

---

## Getting Started Locally

### Prerequisites
- **Node.js 24+** and **npm**

### Install & Run

```bash
npm install

# Terminal 1: Authoritative WebSocket game server (http://localhost:8787, WS at /ws)
npm run dev:server

# Terminal 2: Vite frontend dev server (http://localhost:5173)
npm run dev
```

Open `http://localhost:5173` in your browser. Create a room and either join from a second tab/phone using the 4-letter room code, or click **`+ Add AI Kingdom`** in the lobby to play immediately against computer kingdoms.

### Run via Netlify CLI

```bash
npx netlify dev
```

---

## Scripts & Verification

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite frontend dev server (proxies `/ws` to `localhost:8787`) |
| `npm run dev:server` | Start local Node + WebSocket server with live reload |
| `npm run build` | Type-check (`tsc -b`) and build production bundle into `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |
| `npm run test:flow` | Run scripted 2-client end-to-end 5-round multiplayer test (requires `dev:server`) |
| `npx tsx scripts/check-collision.ts` | Verify 3D walker paths against village obstacles |

---

## Deploying to Netlify

Full step-by-step instructions live in [DEPLOY.md](DEPLOY.md). Summary:

1. Ensure your Netlify team is on a **credit-based plan** (required for Netlify Server).
2. Import this GitHub repository (`main` branch) in the Netlify dashboard.
3. Netlify automatically reads [netlify.toml](netlify.toml):
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Node version: `24`
   - Server entry: `netlify/server/index.ts`
   - Region: `fra`, `scale.max = 1` (keeps all in-memory rooms on a single instance)
4. No environment variables or secrets are required.

---

## Known Limitations

- **In-Memory Rooms:** Active rooms live in server instance memory (`scale.max = 1`) and expire after 30 minutes of inactivity. Restarting the server clears in-progress games.
- **Clock/Race Mini-Games:** Naija Ludo, Whot, Scrabble, and Ayo are streamlined race/clock editions built for 60-second family rounds rather than full board sessions.

---

## License

MIT License. See [LICENSE](LICENSE) for details.
