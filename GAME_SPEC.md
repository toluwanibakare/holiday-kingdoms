# Holiday Kingdoms — Netlify Unwrapped Track 1 (Games)

## Hackathon facts
- Event: Netlify Unwrapped, Dec 1-14, 2026. Track 1 (Dec 1-7): theme "Gifting or games".
- This entry: Games theme. Featured primitive: **Netlify Server** (real-time multiplayer over WebSockets).
- Deadline: Mon Dec 7, 2026, 11:59pm PT = Tue Dec 8, 07:59 WAT.
- Rules: app must be new (created on or after Dec 1, 2026), use the primitive to power a core
  feature (not just appear in code), deployed on Netlify, publicly accessible and free to
  use through Dec 31, 2026. One app per theme. Judging: pass/fail on theme fit, meaningful
  primitive use, rule compliance; then creativity, primitive use and polish, equally weighted.
- Submission needs: app name, one-line description, live Netlify URL, Netlify team, theme,
  primitive used, one line on how the app uses it. Code link optional.
- One-line description (draft): "A real-time multiplayer game where your family raises a
  holiday kingdom, then battles, allies and steals their way to the crown."

## Concept
A competitive multiplayer family game for after dinner. Everyone joins from their phone.
Each player raises a holiday kingdom, earns resources by winning quick holiday rounds,
spends them on buildings, challenges rivals to duels, forms alliances, and climbs a live
leaderboard. The biggest kingdom at the end is crowned Holiday Monarch.

## Santa and gift bags
- Santa is the gift giver of the game. When a player joins, Santa brings their kingdom
  its first gift bag, which holds a starting power (see Powers), so everyone starts with
  something different.
- Every time a player wins an earn round, Santa delivers a gift bag with their coins and
  bricks. A gift bag sometimes holds a power item instead of extra resources.
- Gift bags are shown opening with a little animation and a line saying what Santa brought.

## Powers (armory)
- Each player can hold up to 2 powers at a time. Powers are used from the kingdom card.
- Shield: blocks the next steal against you.
- Double Coins: your next earn round pays double coins.
- Brick Bonus: +20 bricks immediately.
- Freeze: one rival cannot duel anyone for one round.
- Powers come from Santa's gift bags only. They are the kingdom's armory.

## Levels and the first village
- A new game starts with only the kingdom: every player begins with just their
  castle on the central plot. Cottage, bakery, market and tower must be earned
  and bought through play. A rematch starts fresh the same way.
- The castle can never be bought. It is the kingdom itself.
- Levels: every player has a level and XP, owned by the server. XP comes from
  round results (score plus coins and bricks earned, +25 for winning the round),
  buildings bought (+2 XP per building point) and duel wins (+25 XP).
- Level thresholds (cumulative XP): L1 0, L2 100, L3 250, L4 450, L5 700, L6 1000.
  A normal 5-round game lands most players at L3-L4, strong players at L5.
- Each new level unlocks something visible: L2 bakery and a second guard patrol,
  L3 market, L4 tower, L5 a golden castle glow and a third guard patrol, L6 the
  Holiday Monarch aura. Every level also adds +5 attack and +5 defense.
- Kingdom strength is shared everywhere (HUD, castle card, stats panel):
  attack = 10 + (level - 1) * 5 + duel wins * 2; defense = 10 + (level - 1) * 5
  + towers * 15 + trees * 1 + 20 if the military is set for war; strength is
  attack + defense. The level shows how strong a kingdom is.
- A level-up shows a celebration overlay listing the new benefits.

## Visuals
- Clash of Clans style game UI, not a plain form. The kingdom view is a village scene:
  snowy ground with building plots, and every building the player owns is visible on
  it (cottage, bakery, market, tower, castle), drawn as SVG/CSS art, tappable, with
  build states. Top resource bar shows coins, bricks and kingdom points. Bottom action
  bar has Build, Duel, Ally and Powers. Chunky gold-trimmed buttons, depth and shadows.
- Visual references from TMB, in references/: village-runefall.png and
  village-builder-3d.png show the village look to aim for: top bar with Menu and
  resources, a rich village scene with paths, houses and decorations, a bottom bar with
  build and upgrade buttons, and tapping a building opens a card with its description,
  Cost and Bonus, and Buy buttons. Study the layout, spacing and feel. Do NOT copy
  their artwork; draw original SVG/CSS art in the same spirit, snowy and holiday.
  LESSON (TMB, 2 Dec): the first village rework failed because buildings rendered as
  flat grey boxes with labels and the scene read as empty. A bought building must
  render as a real, colourful building illustration on its plot; an unbuilt plot shows
  a faint foundation outline, never a grey box. Screenshots must show the village
  WITH buildings bought, not empty plots.
- Mini-games look like references/match3-board.png: big colourful tiles on a board,
  a big GO button, reward chips on top, character faces. Even the games that are not
  match-3 use the same language: chunky tiles, bright colours, big tap targets.
- Snowy holiday theme throughout. Day and night cycle: the scene starts in snowy
  daylight and shifts to snowy night as the rounds go on, with windows lighting up and
  stars coming out. The cycle changes the village lighting.
- The lobby is styled as a game screen too, with the room code, player cards and start
  button in the same game UI language.
- Cool graphics but light enough to run smoothly in the browser on phones. No install,
  everything runs in the browser.

## Sounds
- Santa's "ho ho ho" plays when a gift bag arrives and at game start, using the
  browser's speech synthesis with a deep slow voice.
- Jingle sounds synthesized with the Web Audio API, no audio files needed: jingle
  bells on round wins, coin chime on earnings, build sound when a building is placed,
  duel horn on a challenge, victory fanfare at the crowning, soft jingle loop on the
  end screen.
- A mute toggle sits in the HUD. All sounds are synthesized in code so the repo stays
  text-only.

## Players and rooms
- 2-8 players per room. One room per family.
- Host creates a room, gets a 4-letter room code. Others join with the code + a display name.
- Each player picks a kingdom colour and emblem on join.
- Mobile-first UI: most players join from phones, host screen optional.
- Rooms live in server memory. Room expires after 30 minutes of inactivity.

## Core loop
1. **Lobby**: players join, host starts when ready (min 2 players).
2. **Earn rounds** (5 rounds per game, each 60-90 seconds, all players play at once).
   Round types are drawn from a pool, no repeat inside one game: Holiday Trivia,
   Naija Trivia, Word Scramble, Memory Match, Ball Pool, Naija Ludo, Naija Whot,
   Scrabble, Ayo.
   - Holiday Trivia: 5 questions, 10 seconds each, points for correct + speed. Pays coins.
   - Naija Trivia: 5 questions about Nigerian food, music, Nollywood, cities and Pidgin
     slang, 10 seconds each. Pays coins.
   - Word Scramble: unscramble 5 words against the clock, holiday words and Naija/Pidgin
     words mixed. Pays bricks.
   - Memory Match: flip cards to match holiday pairs, 45 seconds. Pays bonus coins.
   - Ball Pool: simple 8-ball style pocket game on a small canvas, aim and shoot, points
     per ball pocketed, 60 seconds. Pays coins.
   - Naija Ludo: simplified Ludo race, roll the die and race your token home, fastest
     finish wins the round, landing on a star gives a boost. Pays bricks.
   - Naija Whot: simplified Whot race. Each player gets a hand and plays their own pile
     against the clock, matching the top card by number or shape, first to shed the hand
     wins. Special cards: 1 Hold On, 2 Pick Two, 5 Pick Three, 8 Suspension,
     14 General Market, 20 Whot (call a shape). Pays coins.
   - Scrabble: each player gets 7 letter tiles, form as many valid words as you can in
     60 seconds, points by word length, words checked against the bundled word list.
     Pays bricks.
   - Ayo: simplified Ayo (mancala) race, each player sows seeds on their own board,
     most seeds captured in 60 seconds wins. Pays coins.
   - Earnings arrive as a Santa gift bag after each round.
3. **Build phase** (after each earn round, 45 seconds):
   - Spend coins and bricks on buildings. Each building has a cost and kingdom points.
   - Buildings: Cottage (cheap, +5 pts), Bakery (+10 pts), Market (+15 pts, +5 coins per
     round), Tower (+20 pts, defence: halves what a duel can steal from you), Castle
     (+40 pts, expensive). A player's kingdom card shows their buildings.
   - Kingdom points = sum of building points + duel wins. Coins are currency, not points, so buying a building always raises the total by its advertised points.
4. **Duels** (any time after round 1):
   - Challenge any rival to a head-to-head quick round: 3 trivia questions, fastest
     correct answers win. Winner steals 15% of the loser's coins (halved to ~7% if the
     loser has a Tower). Loser loses nothing else.
   - Cooldown: a player cannot be challenged again for 60 seconds after a duel.
   - Cannot duel your own alliance partner. A frozen player cannot duel or be dueled.
5. **Alliances**:
   - Invite any player to ally. Both must accept.
   - Allies cannot duel each other. Allies can gift up to 10% of their coins to each
     other once per round. Alliance shown on the leaderboard.
   - One alliance per player at a time. Either side can break it.
6. **Leaderboard**: live, ranked by kingdom points. Updates in real time for everyone.
7. **End**: host ends the game, or it ends after the 5th earn round + final build phase.
   Biggest kingdom is crowned Holiday Monarch with confetti and final standings.
   Rematch button starts a fresh game in the same room.

## Real-time (Netlify Server)
- Netlify Server holds the room state in memory and keeps WebSocket connections open.
- Server is the authority: it validates answers, awards resources, resolves duels,
  broadcasts leaderboard and kingdom updates to the whole room.
- Client never trusts its own score; every state change comes from the server.
- Local dev fallback: the same server code must run locally (plain Node + ws) so the
  game can be tested without a Netlify deploy.

## Tech stack
- Frontend: React + Vite + TypeScript, Tailwind CSS, mobile-first.
- Server: Netlify Server (long-lived process, WebSockets). Read the docs first:
  https://docs.netlify.com/build/server/
- Festive design: snowy, day and night cycle, deep green, warm red, gold.
- Copy: plain natural English, no em dashes anywhere in user-facing copy.
- Question banks: 60 holiday trivia questions with verified answers (Christmas, New Year,
  winter traditions worldwide) + 30 Naija trivia questions with verified answers.
  Word list: 40 holiday words + 30 Naija/Pidgin words for scramble. Memory: 8 pairs.

## Files
- Project root: ~/workspace/netlify-unwrapped/holiday-kingdoms/
- Spec: this file. App code, README with how to run locally and deploy, and the
  submission text (name, description, theme, primitive, how-it-uses-it line) in
  ~/workspace/netlify-unwrapped/holiday-kingdoms/SUBMISSION.md.

## Out of scope for v1
- 2v2 alliance duels. Voice chat. Accounts or login. Persistent stats across games.
  Payments or prizes. Single-player mode. Full Ludo board with captures (v1 is a race),
  full Whot table play and full Scrabble board (v1 uses race and clock versions).

## Status
- Spec written Dec 1, 2026, revised same day with Santa gift bags, powers, snowy
  day/night visuals, Ball Pool and Naija games (Naija trivia, Naija words, Naija Ludo).
- Build in progress. UI direction revised 2 Dec: Clash of Clans-style village UI and
  sounds (Santa ho ho ho, jingles); visual references saved in references/ (village
  builder and match-3 board). Logo built 2 Dec: golden castle with crown in a navy
  badge, files in public/ (holiday-kingdoms-mark.svg, holiday-kingdoms-logo.svg,
  holiday-kingdoms-logo-horizontal.svg) plus 1024px PNGs in logo/. Blender 3D buildings
  built 2 Dec (blender/buildings.py): Cottage, Bakery, Market, Tower, Castle as .glb in
  public/models/ with preview renders in blender/renders/; Blender 4.5.9 LTS at
  ~/workspace/tools/blender/, headless Cycles CPU renders (EEVEE needs a GPU, none here).
  Characters built 2 Dec (blender/characters.py, realistic proportions, Clash of Clans
  feel, less cartoony): Santa/Elder Claus, Pip the Builder, Villager, Guard, Holiday
  Monarch as .glb in public/models/characters/ with previews in blender/renders/characters/.
  Detail pass 2 Dec (smoother coats, fabric weave, buttons, rivets, crest, gifts, tools).
  Wired into the 3D village 2 Dec (GltfModels.tsx loads GLBs with procedural fallback;
  Buildings3D.tsx and Villagers.tsx updated; verified in the landing village).
  Repo: https://github.com/toluwanibakare/holiday-kingdoms (public).
  First push 1 Dec (initial commit 7dadab76). Work goes up at intervals on branches
  with pull requests into main, merged after creation. Netlify account confirmed
  Dec 1 (TMB signs in with GitHub). Not yet deployed, not yet submitted.
