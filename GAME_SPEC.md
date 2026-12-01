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

## Visuals
- Snowy holiday theme throughout. Day and night cycle: the scene starts in snowy
  daylight and shifts to snowy night as the rounds go on, with windows lighting up and
  stars coming out.
- Cool graphics but light enough to run smoothly in the browser on phones. No install,
  everything runs in the browser.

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
   - Kingdom points = sum of building points + coins held + duel wins.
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
- Build in progress. Netlify account confirmed Dec 1 (TMB signs in with GitHub).
  Not yet deployed, not yet submitted.
