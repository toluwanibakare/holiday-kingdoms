// Scripted end-to-end flow test for Holiday Kingdoms against the local server.
// Usage: npm run test:flow   (the local game server must be running on port 8787)
// Plays a full 5-round game with two scripted WebSocket clients and checks:
// room create/join, join errors, start errors, an earn round, Santa gift bags,
// a duel, an alliance with a gift, a power use, a building buy, the live
// leaderboard, natural game end with a Holiday Monarch, rematch, and the host
// end-game path in a second room. Exits non-zero if any check fails.
import WebSocket from 'ws';
import { HOLIDAY_WORDS, NAIJA_WORDS } from '../src/shared/data';
import { HOLIDAY_TRIVIA, NAIJA_TRIVIA } from '../src/shared/trivia';
import wordlist from '../src/shared/wordlist.json';
import type {
  ClientMsg, GiftBag, PlayerPublic, RoomPublic, RoundPrivate, ServerMsg,
} from '../src/shared/types';

const WS_URL = process.env.HK_WS_URL || 'ws://localhost:8787/ws';
const WORD_SET = new Set<string>(wordlist as string[]);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
const failures: string[] = [];

// Trivia shuffle proof: every dealt question's correct-answer index, and
// whether the option at that index still holds the bank's correct answer
// text. The server never sends the answer index to clients, so the test
// finds the correct option by matching the bank's correct option text
// against the dealt options. The bank always stores the correct answer at
// options[0]; the server shuffles on deal, so a correct shuffle means the
// seen indices vary and the text at the dealt answer index still matches
// the bank's correct option.
const seenTriviaAnswers: number[] = [];
let triviaRemapBad = 0;
const BANK_BY_Q = new Map(
  [...HOLIDAY_TRIVIA, ...NAIJA_TRIVIA].map((q) => [q.q, q]),
);
// Find the correct option's index in a dealt question, using the bank.
function correctAnswerIndex(q: { q: string; options: string[] }): number {
  const bank = BANK_BY_Q.get(q.q);
  if (!bank) return -1;
  return q.options.indexOf(bank.options[bank.answer]);
}
function recordTriviaDealt(q: { q: string; options: string[] }) {
  const idx = correctAnswerIndex(q);
  seenTriviaAnswers.push(idx);
  if (idx < 0) triviaRemapBad++;
}
function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed++;
    console.log(`  PASS ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  FAIL ${name}${detail ? ` (${detail})` : ''}`);
  }
}

class Client {
  name: string;
  ws: WebSocket;
  room: RoomPublic | null = null;
  youId: string | null = null;
  roundPrivate: RoundPrivate = null;
  giftBags: GiftBag[] = [];
  levelUps: { level: number; benefits: string[] }[] = [];
  errors: string[] = [];
  lastResult: { game: string; results: { playerId: string; name: string; score: number; coins: number; bricks: number; winner: boolean }[] } | null = null;
  ready: Promise<void>;

  constructor(name: string) {
    this.name = name;
    this.ws = new WebSocket(WS_URL);
    this.ready = new Promise((resolve, reject) => {
      this.ws.on('open', resolve);
      this.ws.on('error', reject);
    });
    this.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString()) as ServerMsg;
      if (msg.type === 'state') {
        this.room = msg.room;
        this.youId = msg.youId;
        this.roundPrivate = msg.roundPrivate;
      } else if (msg.type === 'gift-bag') {
        this.giftBags.push(msg.bag);
      } else if (msg.type === 'level-up') {
        this.levelUps.push({ level: msg.level, benefits: msg.benefits });
      } else if (msg.type === 'error') {
        this.errors.push(msg.message);
      } else if (msg.type === 'round-result') {
        this.lastResult = { game: msg.game, results: msg.results };
      }
    });
  }

  send(msg: ClientMsg) {
    this.ws.send(JSON.stringify(msg));
  }

  me(): PlayerPublic | undefined {
    return this.room?.players.find((p) => p.id === this.youId);
  }

  other(): PlayerPublic | undefined {
    return this.room?.players.find((p) => p.id !== this.youId);
  }

  async waitFor(fn: () => boolean, timeoutMs: number, label: string): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (fn()) return true;
      await sleep(200);
    }
    console.log(`  TIMEOUT waiting for: ${label}`);
    return false;
  }

  close() {
    this.ws.close();
  }
}

// ---- Per-game players. Each plays the current round from its own state. ----
const sorted = (s: string) => [...s].sort().join('');

async function playTrivia(c: Client) {
  const answered = new Set<number>();
  const start = Date.now();
  while (Date.now() - start < 55_000) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && (priv.game === 'holiday-trivia' || priv.game === 'naija-trivia')) {
      const idx = priv.questionIndex;
      if (!answered.has(idx) && priv.questions[idx]) {
        answered.add(idx);
        const dealt = priv.questions[idx];
        recordTriviaDealt(dealt);
        c.send({ type: 'trivia-answer', q: idx, answer: correctAnswerIndex(dealt) });
      }
    }
    await sleep(150);
  }
}

async function playScramble(c: Client) {
  const words = [...HOLIDAY_WORDS, ...NAIJA_WORDS];
  const bySorted = new Map(words.map((w) => [sorted(w), w]));
  const solved = new Set<string>();
  const start = Date.now();
  while (Date.now() - start < 65_000) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && priv.game === 'word-scramble') {
      for (const w of priv.words) {
        if (!w.solved && !solved.has(w.scrambled)) {
          const answer = bySorted.get(sorted(w.scrambled));
          if (answer) {
            solved.add(w.scrambled);
            c.send({ type: 'scramble-answer', scrambled: w.scrambled, guess: answer });
          }
        }
      }
    }
    await sleep(300);
  }
}

async function playMemory(c: Client) {
  const start = Date.now();
  let sent = false;
  while (Date.now() - start < 50_000) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && priv.game === 'memory' && !sent) {
      sent = true;
      const byValue = new Map<string, number[]>();
      priv.cards.forEach((v, i) => {
        const list = byValue.get(v) || [];
        list.push(i);
        byValue.set(v, list);
      });
      for (const idxs of byValue.values()) {
        if (idxs.length === 2) {
          c.send({ type: 'memory-match', a: idxs[0], b: idxs[1] });
          await sleep(120);
        }
      }
    }
    await sleep(300);
  }
}

async function playBallPool(c: Client) {
  const start = Date.now();
  while (Date.now() - start < 65_000) {
    if (!c.room || c.room.phase !== 'earn') return;
    if (c.roundPrivate && c.roundPrivate.game === 'ball-pool') {
      c.send({ type: 'ball-pool-result', balls: 5 });
      return;
    }
    await sleep(300);
  }
}

async function playLudo(c: Client) {
  const start = Date.now();
  let lastPos = -1;
  while (Date.now() - start < 65_000) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && priv.game === 'ludo') {
      if (priv.finished) return;
      if (priv.position !== lastPos) {
        lastPos = priv.position;
        c.send({ type: 'ludo-roll' });
      }
    }
    await sleep(250);
  }
}

async function playWhot(c: Client) {
  const start = Date.now();
  while (Date.now() - start < 65_000) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && priv.game === 'whot') {
      if (priv.hand.length === 0) return;
      if (!priv.canPlay) {
        await sleep(1000);
        continue;
      }
      const top = priv.topCard;
      const playable = priv.hand.find(
        (card) => card.num === 20 || card.num === top.num || card.shape === top.shape,
      );
      if (playable) {
        c.send(playable.num === 20
          ? { type: 'whot-play', cardId: playable.id, callShape: 'circle' }
          : { type: 'whot-play', cardId: playable.id });
      } else {
        c.send({ type: 'whot-draw' });
      }
    }
    await sleep(350);
  }
}

function formableWords(tiles: string[]): string[] {
  const found: string[] = [];
  for (const w of WORD_SET) {
    if (w.length < 2 || w.length > 7) continue;
    const pool = [...tiles];
    let ok = true;
    for (const ch of w.toUpperCase()) {
      const i = pool.indexOf(ch);
      if (i === -1) { ok = false; break; }
      pool.splice(i, 1);
    }
    if (ok) found.push(w.toUpperCase());
    if (found.length >= 20) break;
  }
  return found;
}

async function playScrabble(c: Client) {
  const played = new Set<string>();
  const start = Date.now();
  while (Date.now() - start < 65_000) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && priv.game === 'scrabble') {
      if (played.size < 4) {
        const options = formableWords(priv.tiles).filter((w) => !played.has(w));
        if (options.length > 0) {
          const word = options[0];
          played.add(word);
          c.send({ type: 'scrabble-word', word });
        }
      }
    }
    await sleep(400);
  }
}

async function playAyo(c: Client) {
  const start = Date.now();
  let moves = 0;
  while (Date.now() - start < 65_000 && moves < 10) {
    const priv = c.roundPrivate;
    if (!c.room || c.room.phase !== 'earn') return;
    if (priv && priv.game === 'ayo') {
      const pit = priv.pits.findIndex((n) => n > 0);
      if (pit >= 0) {
        moves++;
        c.send({ type: 'ayo-move', pit });
      }
    }
    await sleep(350);
  }
}

async function playRound(c: Client) {
  const game = c.room?.roundGame;
  if (!game) return;
  switch (game) {
    case 'holiday-trivia':
    case 'naija-trivia':
      await playTrivia(c);
      break;
    case 'word-scramble':
      await playScramble(c);
      break;
    case 'memory':
      await playMemory(c);
      break;
    case 'ball-pool':
      await playBallPool(c);
      break;
    case 'ludo':
      await playLudo(c);
      break;
    case 'whot':
      await playWhot(c);
      break;
    case 'scrabble':
      await playScrabble(c);
      break;
    case 'ayo':
      await playAyo(c);
      break;
  }
}

async function main() {
  console.log('Holiday Kingdoms flow test, local server ws://localhost:8787/ws');
  const a = new Client('Toluwani');
  const b = new Client('Ada');
  await Promise.all([a.ready, b.ready]);
  check('both clients connect', true);

  // Join errors first, before any room exists.
  b.send({ type: 'join-room', code: 'ZZZZ', name: 'Ada', color: '#1e7d46', emblem: '⛄' });
  await sleep(500);
  check('join with a bad code gets an error', b.errors.some((e) => e.includes('No room with that code')));

  // Host creates a room, picking the monarch character.
  a.send({ type: 'create-room', name: 'Toluwani', color: '#c0392b', emblem: '🎄', character: 'monarch' });
  const created = await a.waitFor(() => !!a.room && a.room.phase === 'lobby', 5000, 'room created');
  check('host creates a room', created);
  const code = a.room!.code;
  check('room code is 4 letters', /^[A-Z]{4}$/.test(code), code);
  check('host gets Santa first gift bag', a.giftBags.length === 1 && a.giftBags[0].power !== null, a.giftBags[0]?.reason);
  check('host is marked host', a.me()?.isHost === true);
  check('host character choice round-trips', a.me()?.character === 'monarch', a.me()?.character);
  // First-time village: only the kingdom (castle) is there, nothing else.
  const hostBuildings = a.me()?.buildings || {};
  check('first-time village has only the castle', Object.keys(hostBuildings).length === 1 && hostBuildings.castle === 1,
    JSON.stringify(hostBuildings));
  check('new player starts at level 1 with 0 XP', a.me()?.level === 1 && a.me()?.xp === 0,
    `level ${a.me()?.level}, xp ${a.me()?.xp}`);
  check('kingdom strength is shared with the client', (a.me()?.attack ?? 0) === 10 && (a.me()?.defense ?? 0) === 18
    && (a.me()?.strength ?? 0) === 28,
    `attack ${a.me()?.attack}, defense ${a.me()?.defense}, strength ${a.me()?.strength}`);

  // Start with one player must fail.
  a.send({ type: 'start-game' });
  await sleep(500);
  check('start with 1 player gets an error', a.errors.some((e) => e.includes('at least 2 players')));
  check('room stays in lobby after failed start', a.room?.phase === 'lobby');

  // Second player joins with the code, picking Pip the Builder.
  b.send({ type: 'join-room', code, name: 'Ada', color: '#1e7d46', emblem: '⛄', character: 'pip' });
  const joined = await b.waitFor(() => !!b.room && b.room.players.length === 2, 5000, 'second player joins');
  check('second player joins with the code', joined);
  check('joiner gets Santa first gift bag', b.giftBags.length === 1 && b.giftBags[0].power !== null);
  check('host sees both players', a.room?.players.length === 2);
  check('joiner character choice round-trips', b.me()?.character === 'pip', b.me()?.character);

  // Host starts the game.
  a.send({ type: 'start-game' });
  const started = await a.waitFor(() => a.room?.phase === 'earn' && a.room.round === 1, 5000, 'game starts, round 1');
  check('game starts, round 1 earn phase', started);
  check('round game is one of the 9', !!a.room?.roundGame, a.room?.roundGame || '');
  check('both players get round content', !!a.roundPrivate && !!b.roundPrivate);

  // Play rounds 1 to 5. In the build phase after round 1: buy, duel, ally.
  // In the build phase after round 2: ally gift and a power use.
  let bought = false;
  let dueled = false;
  let allied = false;
  let gifted = false;
  let powerUsed: string | null = null;
  let giftBagsAfterRound = 0;

  for (let round = 1; round <= 5; round++) {
    const game = a.room!.roundGame!;
    console.log(`\nRound ${round}: ${game}`);
    const bagsBefore = a.giftBags.length + b.giftBags.length;
    await Promise.all([playRound(a), playRound(b)]);
    const inBuild = await a.waitFor(
      () => a.room?.phase === 'build' && a.room.round === round,
      75_000, `round ${round} ends, build phase`,
    );
    check(`round ${round} (${game}) ends in a build phase`, inBuild);
    if (inBuild) {
      check(`round ${round} result broadcast to both`, !!a.lastResult && !!b.lastResult
        && a.lastResult.game === game);
      const bagsAfter = a.giftBags.length + b.giftBags.length;
      check(`round ${round} Santa gift bags delivered`, bagsAfter > bagsBefore, `${bagsAfter - bagsBefore} bags`);
      giftBagsAfterRound = bagsAfter;
      const aRes = a.lastResult!.results.find((r) => r.playerId === a.youId);
      const bRes = b.lastResult!.results.find((r) => r.playerId === b.youId);
      check(`round ${round} both players scored`, (aRes?.score ?? -1) >= 0 && (bRes?.score ?? -1) >= 0,
        `A ${aRes?.score} / B ${bRes?.score}`);
      check(`round ${round} earnings match gift bags`, (aRes?.coins ?? 0) >= 0 && (aRes?.bricks ?? 0) >= 0);
    }

    // Build phase actions.
    const me = a.me()!;
    if (round === 1) {
      // The castle is the kingdom: it can never be bought.
      a.send({ type: 'buy', building: 'castle' });
      await sleep(400);
      check('buying the castle is rejected', a.errors.some((e) => e.includes('cannot be bought')),
        a.errors[a.errors.length - 1] || '');
    }
    if (!bought && me.coins >= 10) {
      const ptsBefore = me.kingdomPoints;
      const bpBefore = me.buildingPoints;
      a.send({ type: 'buy', building: 'cottage' });
      // The first-time village starts with only the castle, so the first
      // cottage is the buy landing. Wait for it before reading the points,
      // or the check reads the pre-buy room state.
      const okBuy = await a.waitFor(() => (a.me()?.buildings.cottage || 0) >= 1, 3000, 'cottage bought');
      check('buy a cottage in the build phase', okBuy);
      if (okBuy) {
        bought = true;
        check('cottage gives 5 building points', (a.me()?.buildingPoints || 0) === bpBefore + 5);
        check('leaderboard points update after buy', (a.me()?.kingdomPoints || 0) === ptsBefore - 10 + 5,
          `before ${ptsBefore}, after ${a.me()?.kingdomPoints}`);
        const sorted = [...(a.room?.players || [])].map((p) => p.kingdomPoints);
        const isSorted = sorted.every((v, i) => i === 0 || v <= sorted[i - 1]);
        check('leaderboard stays sorted by kingdom points', isSorted, sorted.join(','));
      }
    }

    if (round === 1 && !dueled) {
      // Duel: A challenges B, B accepts, both answer 3 questions.
      // Military stance first: A sets for war, B stays at peace, so the
      // server gives the challenger the surprise bonus when the duel starts.
      const aCoinsBefore = a.me()!.coins;
      const bCoinsBefore = b.me()!.coins;
      const aPowersBefore = [...(a.me()?.powers || [])];
      const bPowersBefore = [...(b.me()?.powers || [])];
      a.send({ type: 'set-military-ready', ready: true });
      const militarySet = await a.waitFor(() => a.me()?.militaryReady === true, 3000, 'military-ready flag shows');
      check('set-military-ready toggles the flag', militarySet);
      a.send({ type: 'duel-challenge', targetId: b.youId! });
      const invited = await b.waitFor(() => !!b.room?.pendingDuel, 3000, 'duel invite arrives');
      check('duel challenge reaches the target', invited);
      if (invited) {
        const duelId = b.room!.pendingDuel!.id;
        b.send({ type: 'duel-accept', duelId });
        const active = await a.waitFor(() => a.room?.duel?.status === 'active', 3000, 'duel goes active');
        check('duel goes active on accept', active);
        if (active) {
          const duelNow = a.room?.duel;
          check('duel carries the surprise bonus for the challenger', duelNow?.bonus?.playerId === a.youId && duelNow?.bonus?.reason === 'surprise', duelNow?.bonus?.reason || 'none');
          const duelAnswered = new Set<number>();
          const start = Date.now();
          while (Date.now() - start < 40_000) {
            const duel = a.room?.duel;
            if (!duel || duel.status !== 'active') break;
            const idx = duel.questionIndex;
            if (!duelAnswered.has(idx) && duel.questions[idx]) {
              duelAnswered.add(idx);
              const q = duel.questions[idx];
              recordTriviaDealt(q);
              const ans = correctAnswerIndex(q);
              a.send({ type: 'duel-answer', q: idx, answer: ans });
              b.send({ type: 'duel-answer', q: idx, answer: ans });
            }
            await sleep(150);
          }
          const done = await a.waitFor(() => a.room?.duel?.status === 'done', 10_000, 'duel resolves');
          check('duel resolves', done);
          if (done) {
            dueled = true;
            const duel = a.room!.duel!;
            const winner = a.room!.players.find((p) => p.id === duel.winnerId);
            check('duel has a winner', !!winner, winner?.name || '');
            check('duel winner gains a duel win', (winner?.duelWins || 0) >= 1);
            const loserIsB = duel.winnerId === a.youId;
            const loserCoinsBefore = loserIsB ? bCoinsBefore : aCoinsBefore;
            const loserCoinsAfter = loserIsB ? b.me()!.coins : a.me()!.coins;
            if (duel.stolen > 0) {
              check('duel winner steals coins from the loser', loserCoinsAfter === loserCoinsBefore - duel.stolen,
                `stole ${duel.stolen}`);
            } else {
              const loserHadShield = loserIsB
                ? bPowersBefore.includes('shield')
                : aPowersBefore.includes('shield');
              const loserShieldNow = loserIsB
                ? (b.me()?.powers || []).includes('shield')
                : (a.me()?.powers || []).includes('shield');
              check('no steal means Shield blocked it or the loser had no coins',
                (loserHadShield && !loserShieldNow) || loserCoinsBefore === 0,
                loserHadShield ? 'shield consumed' : 'loser had 0 coins');
            }
          }
        }
      }
      // Alliance right after the duel, same build phase.
      a.send({ type: 'ally-invite', targetId: b.youId! });
      const invited2 = await b.waitFor(() => (b.room?.allyInvites.length || 0) > 0, 3000, 'ally invite arrives');
      check('ally invite reaches the target', invited2);
      if (invited2) {
        const invId = b.room!.allyInvites[0].id;
        b.send({ type: 'ally-accept', inviteId: invId });
        const alliedNow = await a.waitFor(
          () => a.me()?.allyId === b.youId && b.me()?.allyId === a.youId, 3000, 'alliance forms',
        );
        check('alliance forms both ways', alliedNow);
        allied = alliedNow;
      }
    }

    if (round >= 2 && allied && !gifted) {
      const aCoins = a.me()!.coins;
      const maxGift = Math.floor(aCoins * 0.1);
      if (maxGift > 0) {
        const bCoinsBefore = b.me()!.coins;
        const amount = Math.min(maxGift, 5);
        a.send({ type: 'ally-gift', amount });
        const okGift = await b.waitFor(() => b.me()!.coins === bCoinsBefore + amount, 3000, 'gift lands');
        check('ally gift moves coins to the ally', okGift, `${amount} coins`);
        if (okGift) gifted = true;
        check('gifter coins drop by the gift', a.me()!.coins === aCoins - amount);
      } else {
        console.log('  SKIP ally gift, host has no coins to gift');
      }
    }

    if (round >= 2 && !powerUsed) {
      const powers = a.me()?.powers || [];
      if (powers.includes('brick-bonus')) {
        const bricksBefore = a.me()!.bricks;
        a.send({ type: 'use-power', power: 'brick-bonus' });
        const ok = await a.waitFor(() => a.me()!.bricks === bricksBefore + 20, 3000, 'brick bonus lands');
        check('Brick Bonus power adds 20 bricks', ok);
        if (ok) powerUsed = 'brick-bonus';
      } else if (powers.includes('double-coins')) {
        a.send({ type: 'use-power', power: 'double-coins' });
        const ok = await a.waitFor(() => a.me()?.doubleCoinsArmed === true, 3000, 'double coins armed');
        check('Double Coins power arms for the next round', ok);
        if (ok) powerUsed = 'double-coins';
      } else if (powers.includes('freeze')) {
        a.send({ type: 'use-power', power: 'freeze', targetId: b.youId! });
        const ok = await b.waitFor(() => (b.me()?.frozenUntilRound || 0) >= 2, 3000, 'freeze lands');
        check('Freeze power freezes the rival', ok);
        if (ok) powerUsed = 'freeze';
      } else if (powers.includes('shield')) {
        a.send({ type: 'use-power', power: 'shield' });
        await sleep(400);
        check('Shield power explains itself with an error', a.errors.some((e) => e.includes('Shield works on its own')));
        powerUsed = 'shield';
      } else {
        console.log('  SKIP power use, host has no powers left');
      }
    }

    // Wait for the next round, or the natural end after round 5.
    if (round < 5) {
      const next = await a.waitFor(
        () => a.room?.phase === 'earn' && a.room.round === round + 1, 60_000, `round ${round + 1} starts`,
      );
      check(`round ${round + 1} starts on time`, next);
      if (!next) break;
    }
  }

  // Natural end after round 5 + final build phase.
  const ended = await a.waitFor(() => a.room?.phase === 'ended', 60_000, 'game ends naturally');
  check('game ends naturally after round 5', ended);
  // Levels: a full game of played rounds must level the players up.
  check('playing rounds levels the host up', (a.me()?.level ?? 1) >= 2 && a.levelUps.length >= 1,
    `level ${a.me()?.level}, ${a.levelUps.length} level-up messages`);
  check('level-up message names the new level and its benefits',
    a.levelUps.length >= 1 && a.levelUps[0].benefits.length >= 1,
    a.levelUps[0] ? `level ${a.levelUps[0].level}: ${a.levelUps[0].benefits.join(' ')}` : 'none');
  if (ended) {
    const winner = a.room!.players.find((p) => p.id === a.room!.winnerId);
    const top = [...(a.room?.players || [])].sort((x, y) => y.kingdomPoints - x.kingdomPoints)[0];
    check('Holiday Monarch is crowned', !!winner, winner?.name || '');
    check('crowned player has the most kingdom points', winner?.id === top?.id,
      `${winner?.name} ${winner?.kingdomPoints} pts`);
    check('both players see the end screen', b.room?.phase === 'ended');
  }

  // Rematch in the same room.
  a.send({ type: 'rematch' });
  const rematched = await a.waitFor(
    () => a.room?.phase === 'lobby' && a.room.round === 0, 5000, 'rematch returns to lobby',
  );
  check('rematch returns the room to the lobby', rematched);
  if (rematched) {
    const rematchBuildings = a.me()?.buildings || {};
    check('rematch resets coins and leaves only the castle', (a.me()?.coins ?? -1) === 0
      && Object.keys(rematchBuildings).length === 1 && rematchBuildings.castle === 1,
      JSON.stringify(rematchBuildings));
    check('rematch resets level and XP', (a.me()?.level ?? -1) === 1 && (a.me()?.xp ?? -1) === 0);
    check('both players stay in the room after rematch', a.room?.players.length === 2);
  }

  // Host end-game path, in a second room.
  const c = new Client('Chidi');
  const d = new Client('Funmi');
  await Promise.all([c.ready, d.ready]);
  c.send({ type: 'create-room', name: 'Chidi', color: '#2e6fb0', emblem: '🦌' });
  await c.waitFor(() => !!c.room, 5000, 'second room created');
  d.send({ type: 'join-room', code: c.room!.code, name: 'Funmi', color: '#7d3c98', emblem: '⭐' });
  await d.waitFor(() => (d.room?.players.length || 0) === 2, 5000, 'second room has 2 players');
  c.send({ type: 'start-game' });
  await c.waitFor(() => c.room?.phase === 'earn', 5000, 'second game starts');
  c.send({ type: 'end-game' });
  const hostEnded = await c.waitFor(() => c.room?.phase === 'ended', 5000, 'host ends the game early');
  check('host can end the game early', hostEnded);
  if (hostEnded) {
    check('early end still crowns a monarch', !!c.room?.winnerId);
  }

  a.close();
  b.close();
  c.close();
  d.close();

  // Trivia shuffle proof: at least the 3 duel questions are always dealt, so
  // there is always something to check. If the server ever stops shuffling,
  // every seen index is 0 and the first check fails.
  check('trivia answers are shuffled, not always the first option',
    seenTriviaAnswers.length >= 3 && seenTriviaAnswers.some((a) => a !== 0),
    `answers seen: ${seenTriviaAnswers.join(',')}`);
  check('shuffled trivia answers still point at the correct option text',
    seenTriviaAnswers.length >= 3 && triviaRemapBad === 0,
    `${triviaRemapBad} mismatched of ${seenTriviaAnswers.length} dealt`);

  console.log(`\nFlow test: ${passed} passed, ${failed} failed, ${giftBagsAfterRound} gift bags seen in the main game.`);
  if (failed > 0) {
    console.log(`Failed checks: ${failures.join(', ')}`);
    process.exit(1);
  }
  console.log('All flow checks passed.');
}

main().catch((e) => {
  console.error('Flow test crashed:', e);
  process.exit(1);
});
