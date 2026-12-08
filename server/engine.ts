// Holiday Kingdoms game server.
// Runs on Netlify Server (long-lived process, WebSockets) and locally (plain Node + ws).
// The server is the authority: it validates answers, awards resources, resolves duels
// and broadcasts state. The client never trusts its own score.
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import type {
  BuildingDef, CharacterId, ClientMsg, DuelState, GameKind, GiftBag, Phase, PlayerPublic,
  PowerKind, PublicTriviaQuestion, RoomPublic, RoundPrivate, ServerMsg, TriviaQuestion, WhotCard,
} from '../src/shared/types';
import { BUILDINGS, characterDef, duelBonusFor, GAME_KINDS, LEVEL_BENEFITS, BUILDING_LEVEL, attackFor, defenseFor, levelForXp, strengthFor, xpToNextLevel } from '../src/shared/types';
import { HOLIDAY_TRIVIA, NAIJA_TRIVIA } from '../src/shared/trivia';
import { COMPUTER_KINGDOMS } from '../src/shared/bots';
import type { BotPersonality } from '../src/shared/bots';
import {
  HOLIDAY_WORDS, NAIJA_WORDS, MEMORY_PAIRS, WHOT_SHAPE_ICONS, buildWhotDeck,
  canFormWord, drawTiles, pickRandom, scrambleWord, shuffle, ayoInitialPits,
} from '../src/shared/data';
import wordlist from '../src/shared/wordlist.json';

const WORD_SET = new Set<string>(wordlist as string[]);
const ROUND_TOTAL = 5;
const BUILD_SECONDS = 45;
const TRIVIA_SECONDS = 10;
const ROOM_TTL_MS = 30 * 60 * 1000;
const DUEL_COOLDOWN_MS = 60 * 1000;

const now = () => Date.now();
const uid = () => Math.random().toString(36).slice(2, 10);
const ROOM_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)];
  return code;
}
function randomPower(): PowerKind {
  const powers: PowerKind[] = ['shield', 'double-coins', 'brick-bonus', 'freeze'];
  return powers[Math.floor(Math.random() * powers.length)];
}

// Strip the answer index from a question before it leaves the server.
// A player inspecting WebSocket traffic must never be able to read the
// correct answers. Scoring reads the full question from server-side state.
export function publicQuestion(q: TriviaQuestion): PublicTriviaQuestion {
  return { q: q.q, options: [...q.options] };
}

// Shuffle a trivia question's options and remap the correct answer index.
// The stored banks always have the correct answer at options[0], so dealing
// them verbatim would make the right answer always the first button. The
// shuffled copy lives only on the server; the bank data is never mutated.
export function shuffleQuestion(q: TriviaQuestion): TriviaQuestion {
  const order = shuffle(q.options.map((_, i) => i));
  return {
    q: q.q,
    options: order.map((i) => q.options[i]),
    answer: order.indexOf(q.answer),
  };
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface Player {
  id: string;
  name: string;
  color: string;
  emblem: string;
  character: CharacterId;
  isHost: boolean;
  isBot: boolean;
  botPersonality?: BotPersonality;
  botSkill?: number;
  connected: boolean;
  socket: WebSocket | null;
  coins: number;
  bricks: number;
  wood: number;
  trees: number[];
  plotLayout: Record<string, number>;
  buildings: Record<string, number>;
  powers: PowerKind[];
  level: number;
  xp: number;
  militaryReady: boolean;
  duelWins: number;
  allyId: string | null;
  frozenUntilRound: number;
  duelCooldownUntil: number;
  doubleCoinsArmed: boolean;
  roundScore: number;
  roundDone: boolean;
  giftedThisRound: boolean;
  roundPrivate: RoundPrivate;
  gameState: Record<string, any>;
}

interface TriviaRun {
  questions: TriviaQuestion[];
  index: number;
  endsAt: number;
  startedAt: number;
  answers: Map<string, { answer: number; ms: number; correct: boolean }[]>;
}

interface Room {
  code: string;
  phase: Phase;
  round: number;
  roundGame: GameKind | null;
  roundEndsAt: number;
  buildEndsAt: number;
  players: Map<string, Player>;
  winnerId: string | null;
  duel: DuelState | null;
  pendingDuel: { id: string; challengerId: string; targetId: string; expiresAt: number } | null;
  allyInvites: { id: string; fromId: string; toId: string; expiresAt: number }[];
  log: string[];
  roundGames: GameKind[];
  roundTimer: ReturnType<typeof setTimeout> | null;
  questionTimer: ReturnType<typeof setTimeout> | null;
  pendingDuelTimer: ReturnType<typeof setTimeout> | null;
  duelTimer: ReturnType<typeof setTimeout> | null;
  botTimer: ReturnType<typeof setInterval> | null;
  lastActivity: number;
  trivia: TriviaRun | null;
}

const rooms = new Map<string, Room>();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function buildingPoints(p: Player): number {
  let pts = 0;
  for (const b of BUILDINGS) pts += (p.buildings[b.id] || 0) * b.points;
  return pts;
}
function kingdomPoints(p: Player): number {
  // Coins are currency, not points. Counting them here meant buying a
  // building cost more points in spent coins than it gained, so the
  // displayed total fell (or never ticked up) on a purchase. Buildings
  // and duel wins are the score, so a purchase now raises the displayed
  // total by exactly the building's advertised points, immediately.
  return buildingPoints(p) + p.duelWins;
}
function publicPlayer(p: Player): PlayerPublic {
  const level = p.level;
  return {
    id: p.id, name: p.name, color: p.color, emblem: p.emblem, character: p.character, isHost: p.isHost,
    isBot: p.isBot,
    connected: p.connected, coins: p.coins, bricks: p.bricks, wood: p.wood,
    trees: [...p.trees], plotLayout: { ...p.plotLayout },
    buildings: { ...p.buildings }, buildingPoints: buildingPoints(p),
    kingdomPoints: kingdomPoints(p), duelWins: p.duelWins,
    level, xp: p.xp, xpToNext: xpToNextLevel(level, p.xp),
    attack: attackFor(level, p.duelWins),
    defense: defenseFor(level, p.buildings.tower || 0, p.trees.length, p.militaryReady),
    strength: strengthFor(level, p.duelWins, p.buildings.tower || 0, p.trees.length, p.militaryReady),
    militaryReady: p.militaryReady,
    powers: [...p.powers],
    allyId: p.allyId, frozenUntilRound: p.frozenUntilRound,
    duelCooldownUntil: p.duelCooldownUntil, doubleCoinsArmed: p.doubleCoinsArmed,
    roundScore: p.roundScore, roundDone: p.roundDone, giftedThisRound: p.giftedThisRound,
  };
}
function publicRoom(room: Room): RoomPublic {
  return {
    code: room.code, phase: room.phase, round: room.round, roundTotal: ROUND_TOTAL,
    roundGame: room.roundGame, roundEndsAt: room.roundEndsAt, buildEndsAt: room.buildEndsAt,
    players: [...room.players.values()].map(publicPlayer).sort((a, b) => b.kingdomPoints - a.kingdomPoints),
    winnerId: room.winnerId,
    // The duel is broadcast to the whole room, so strip the answers from its
    // questions here. The full questions stay in room.duel for scoring.
    duel: room.duel ? { ...room.duel, questions: room.duel.questions.map(publicQuestion) } : null, pendingDuel: room.pendingDuel,
    allyInvites: room.allyInvites.map((i) => ({ ...i })), log: [...room.log],
  };
}
function sendTo(p: Player, msg: ServerMsg) {
  if (p.socket && p.socket.readyState === 1) {
    p.socket.send(JSON.stringify(msg));
  }
}
function broadcast(room: Room) {
  const pub = publicRoom(room);
  for (const p of room.players.values()) {
    sendTo(p, { type: 'state', room: pub, youId: p.id, roundPrivate: p.roundPrivate });
  }
}
function log(room: Room, text: string) {
  room.log.push(text);
  if (room.log.length > 20) room.log.shift();
}
function err(p: Player, message: string) {
  sendTo(p, { type: 'error', message });
}
function touch(room: Room) {
  room.lastActivity = now();
}
function clearTimers(room: Room) {
  if (room.roundTimer) clearTimeout(room.roundTimer);
  if (room.questionTimer) clearTimeout(room.questionTimer);
  if (room.pendingDuelTimer) clearTimeout(room.pendingDuelTimer);
  if (room.duelTimer) clearTimeout(room.duelTimer);
  if (room.botTimer) clearInterval(room.botTimer);
  room.roundTimer = null;
  room.questionTimer = null;
  room.pendingDuelTimer = null;
  room.duelTimer = null;
  room.botTimer = null;
}

function giveGiftBag(room: Room, p: Player, coins: number, bricks: number, reason: string, powerChance: number) {
  let power: PowerKind | null = null;
  if (p.powers.length < 2 && Math.random() < powerChance) {
    power = randomPower();
    p.powers.push(power);
  }
  p.coins += coins;
  p.bricks += bricks;
  const bag: GiftBag = { coins, bricks, power, reason };
  sendTo(p, { type: 'gift-bag', bag });
}

// XP and levels. The server is the only thing that grants XP, so a client
// can never level itself up. Crossing a threshold sends the level-up to
// that player only, with the benefits the new level unlocks.
function awardXp(room: Room, p: Player, amount: number) {
  if (amount <= 0) return;
  p.xp += amount;
  const newLevel = levelForXp(p.xp);
  if (newLevel > p.level) {
    p.level = newLevel;
    const benefits = LEVEL_BENEFITS[newLevel] || [];
    sendTo(p, { type: 'level-up', level: newLevel, benefits });
    log(room, `${p.name} reached level ${newLevel}.`);
  }
}

// ---------------------------------------------------------------------------
// Room lifecycle
// ---------------------------------------------------------------------------
function createRoom(host: Player): Room {
  let code = newRoomCode();
  while (rooms.has(code)) code = newRoomCode();
  const room: Room = {
    code, phase: 'lobby', round: 0, roundGame: null, roundEndsAt: 0, buildEndsAt: 0,
    players: new Map(), winnerId: null, duel: null, pendingDuel: null, allyInvites: [],
    log: [], roundGames: [], roundTimer: null, questionTimer: null, pendingDuelTimer: null,
    duelTimer: null, botTimer: null, lastActivity: now(), trivia: null,
  };
  room.players.set(host.id, host);
  rooms.set(code, room);
  return room;
}

function removePlayer(room: Room, p: Player) {
  room.players.delete(p.id);
  if (p.allyId) {
    const ally = room.players.get(p.allyId);
    if (ally) ally.allyId = null;
  }
  if (p.isHost && room.players.size > 0) {
    const next = [...room.players.values()].find((x) => x.connected) || [...room.players.values()][0];
    if (next) next.isHost = true;
  }
  if (room.players.size === 0) {
    clearTimers(room);
    rooms.delete(room.code);
  }
}

const DEFAULT_TREES = [0, 1, 2, 3, 4, 5, 6, 7];
const DEFAULT_PLOT_LAYOUT: Record<string, number> = {
  cottage: 0,
  bakery: 1,
  market: 2,
  tower: 3,
  castle: 4,
};

function newPlayer(name: string, color: string, emblem: string, isHost: boolean, character?: string): Player {
  const p: Player = {
    id: uid(), name: name.trim().slice(0, 16) || 'Player', color, emblem,
    character: characterDef(character).id, isHost, isBot: false,
    connected: true, socket: null, coins: 0, bricks: 0, wood: 0,
    trees: [...DEFAULT_TREES], plotLayout: { ...DEFAULT_PLOT_LAYOUT },
    buildings: { castle: 1 }, powers: [],
    level: 1, xp: 0, militaryReady: false,
    duelWins: 0, allyId: null, frozenUntilRound: 0, duelCooldownUntil: 0,
    doubleCoinsArmed: false, roundScore: 0, roundDone: false, giftedThisRound: false,
    roundPrivate: null, gameState: {},
  };
  return p;
}

// ---------------------------------------------------------------------------
// Rounds
// ---------------------------------------------------------------------------
function startGame(room: Room) {
  room.roundGames = shuffle(GAME_KINDS).slice(0, ROUND_TOTAL);
  room.round = 0;
  room.winnerId = null;
  for (const p of room.players.values()) {
    p.coins = 0; p.bricks = 0; p.wood = 0;
    p.trees = [...DEFAULT_TREES]; p.plotLayout = { ...DEFAULT_PLOT_LAYOUT };
    p.buildings = { castle: 1 }; p.powers = [];
    p.level = 1; p.xp = 0; p.militaryReady = false;
    p.duelWins = 0; p.allyId = null; p.frozenUntilRound = 0; p.duelCooldownUntil = 0;
    p.doubleCoinsArmed = false; p.roundScore = 0; p.roundDone = false;
    p.giftedThisRound = false; p.gameState = {};
    // Fresh first gift bag for the new game.
    const power = randomPower();
    p.powers.push(power);
    sendTo(p, { type: 'gift-bag', bag: { coins: 0, bricks: 0, power, reason: 'Santa\'s first gift for the new game' } });
  }
  log(room, 'Santa rang the bell. The game has begun!');
  startRound(room);
  if ([...room.players.values()].some((p) => p.isBot)) {
    room.botTimer = setInterval(() => runBotTick(room), 3500);
  }
}

// Autonomous AI loop for computer kingdoms: scores in earn rounds, builds in build phase,
// accepts/answers duels, and randomly attacks or allies with other kingdoms.
function runBotTick(room: Room) {
  if (!rooms.has(room.code) || room.phase === 'lobby' || room.phase === 'ended') return;
  const bots = [...room.players.values()].filter((p) => p.isBot);
  if (bots.length === 0) return;
  let dirty = false;

  // 1. Auto-accept pending duel if target is a bot
  if (room.pendingDuel) {
    const target = room.players.get(room.pendingDuel.targetId);
    const challenger = room.players.get(room.pendingDuel.challengerId);
    if (target?.isBot && challenger) {
      if (room.pendingDuelTimer) clearTimeout(room.pendingDuelTimer);
      startDuel(room, challenger, target);
      return;
    }
  }

  // 2. Answer active duel questions for any bot participant
  if (room.duel && room.duel.status === 'active') {
    const duel = room.duel;
    for (const pid of [duel.challengerId, duel.targetId]) {
      const bot = room.players.get(pid);
      if (!bot?.isBot) continue;
      const list = duel.answers[bot.id] || [];
      if (list.length <= duel.questionIndex) {
        const correct = Math.random() < (bot.botSkill ?? 0.72);
        const ms = 1800 + Math.floor(Math.random() * 4200);
        list.push({ correct, ms });
        duel.answers[bot.id] = list;
        const both = duel.answers[duel.challengerId]?.length > duel.questionIndex
          && duel.answers[duel.targetId]?.length > duel.questionIndex;
        if (both) {
          if (room.duelTimer) clearTimeout(room.duelTimer);
          advanceDuel(room);
          return;
        }
        dirty = true;
      }
    }
  }

  // 3. Respond to incoming alliance invites aimed at bots
  for (let i = room.allyInvites.length - 1; i >= 0; i--) {
    const inv = room.allyInvites[i];
    const bot = room.players.get(inv.toId);
    const from = room.players.get(inv.fromId);
    if (!bot?.isBot || !from) continue;
    room.allyInvites.splice(i, 1);
    const acceptChance = bot.botPersonality === 'aggressive' ? 0.45 : 0.82;
    if (!bot.allyId && !from.allyId && Math.random() < acceptChance) {
      bot.allyId = from.id;
      from.allyId = bot.id;
      log(room, `${bot.name} accepted ${from.name}'s alliance.`);
    } else {
      log(room, `${bot.name} turned down ${from.name}'s alliance.`);
    }
    dirty = true;
  }

  // 4. Earn phase scoring so AI kingdoms compete fairly
  if (room.phase === 'earn') {
    for (const bot of bots) {
      if (Math.random() < (bot.botSkill ?? 0.72)) {
        const gain = room.roundGame === 'ball-pool' ? 1 : 2 + Math.floor(Math.random() * 4);
        bot.roundScore = Math.min(35, bot.roundScore + gain);
        dirty = true;
      }
    }
  }

  // 5. Build phase: upgrade buildings, chop wood, arm military, and randomly duel or ally
  if (room.phase === 'build') {
    for (const bot of bots) {
      if (bot.botPersonality === 'aggressive' || bot.botPersonality === 'balanced') {
        if (!bot.militaryReady && Math.random() < 0.45) {
          bot.militaryReady = true;
          dirty = true;
        }
      }
      // Chop a tree if low on bricks & wood
      if (bot.trees.length > 3 && bot.bricks + bot.wood < 15 && Math.random() < 0.35) {
        bot.trees.pop();
        bot.wood += 15;
        dirty = true;
      }
      // Try to buy one affordable unlocked building
      const buyable = BUILDINGS.filter(
        (b) => b.id !== 'castle'
          && bot.level >= (BUILDING_LEVEL[b.id] || 1)
          && bot.coins >= b.coins
          && bot.bricks + bot.wood >= b.bricks
      );
      if (buyable.length > 0 && Math.random() < 0.55) {
        const pick = buyable[Math.floor(Math.random() * buyable.length)];
        bot.coins -= pick.coins;
        const bUsed = Math.min(bot.bricks, pick.bricks);
        bot.bricks -= bUsed;
        bot.wood -= pick.bricks - bUsed;
        bot.buildings[pick.id] = (bot.buildings[pick.id] || 0) + 1;
        awardXp(room, bot, pick.points * 2);
        log(room, `${bot.name} built a ${pick.name}.`);
        dirty = true;
      }

      // Gift ally occasionally
      if (bot.allyId && !bot.giftedThisRound && bot.coins >= 20 && Math.random() < 0.3) {
        const ally = room.players.get(bot.allyId);
        if (ally) {
          const gift = Math.max(1, Math.floor(bot.coins * 0.1));
          bot.coins -= gift;
          ally.coins += gift;
          bot.giftedThisRound = true;
          log(room, `${bot.name} gifted ${gift} coins to ally ${ally.name}.`);
          dirty = true;
        }
      }

      // Send random alliance invite
      if (!bot.allyId && Math.random() < (bot.botPersonality === 'friendly' ? 0.25 : 0.1)) {
        const candidates = [...room.players.values()].filter(
          (t) => t.id !== bot.id && t.connected && !t.allyId
            && !room.allyInvites.some((inv) => inv.fromId === bot.id && inv.toId === t.id)
        );
        if (candidates.length > 0) {
          const target = candidates[Math.floor(Math.random() * candidates.length)];
          room.allyInvites.push({ id: uid(), fromId: bot.id, toId: target.id, expiresAt: now() + 20000 });
          log(room, `${bot.name} invited ${target.name} to form an alliance.`);
          dirty = true;
        }
      }
    }

    // Random AI duel challenge if no duel is running or pending
    if (room.round >= 1 && !room.duel && !room.pendingDuel) {
      const attacker = bots.find(
        (b) => !isFrozen(room, b) && now() >= b.duelCooldownUntil
          && Math.random() < (b.botPersonality === 'aggressive' ? 0.32 : 0.12)
      );
      if (attacker) {
        const targets = [...room.players.values()].filter(
          (t) => t.id !== attacker.id && t.connected && t.id !== attacker.allyId
            && !isFrozen(room, t) && now() >= t.duelCooldownUntil
        );
        if (targets.length > 0) {
          const target = targets[Math.floor(Math.random() * targets.length)];
          const id = uid();
          room.pendingDuel = { id, challengerId: attacker.id, targetId: target.id, expiresAt: now() + 15000 };
          log(room, `${attacker.name} challenged ${target.name} to a duel.`);
          room.pendingDuelTimer = setTimeout(() => {
            if (room.pendingDuel && room.pendingDuel.id === id) {
              room.pendingDuel = null;
              broadcast(room);
            }
          }, 15000);
          dirty = true;
        }
      }
    }
  }

  if (dirty) broadcast(room);
}

function startRound(room: Room) {
  room.round += 1;
  room.phase = 'earn';
  room.roundGame = room.roundGames[room.round - 1];
  room.duel = null;
  room.pendingDuel = null;
  room.trivia = null;
  for (const p of room.players.values()) {
    p.roundScore = 0;
    p.roundDone = false;
    p.giftedThisRound = false;
    p.gameState = {};
    p.roundPrivate = null;
  }
  log(room, `Round ${room.round}: ${gameName(room.roundGame)}`);
  setupRoundGame(room);
  broadcast(room);
}

function gameName(g: GameKind | null): string {
  if (!g) return '';
  const names: Record<GameKind, string> = {
    'holiday-trivia': 'Holiday Trivia', 'naija-trivia': 'Naija Trivia',
    'word-scramble': 'Word Scramble', memory: 'Memory Match', 'ball-pool': 'Ball Pool',
    ludo: 'Naija Ludo', whot: 'Naija Whot', scrabble: 'Scrabble', ayo: 'Ayo',
  };
  return names[g];
}

function setupRoundGame(room: Room) {
  const game = room.roundGame!;
  const t = now();
  if (game === 'holiday-trivia' || game === 'naija-trivia') {
    const bank = game === 'holiday-trivia' ? HOLIDAY_TRIVIA : NAIJA_TRIVIA;
    room.trivia = {
      questions: pickRandom(bank, 5).map(shuffleQuestion), index: 0,
      startedAt: t, endsAt: t + TRIVIA_SECONDS * 1000,
      answers: new Map(),
    };
    room.roundEndsAt = t + 5 * TRIVIA_SECONDS * 1000 + 2000;
    for (const p of room.players.values()) {
      p.roundPrivate = { game, questions: room.trivia.questions.map(publicQuestion), questionIndex: 0, questionEndsAt: room.trivia.endsAt };
    }
    room.questionTimer = setTimeout(() => advanceTrivia(room), TRIVIA_SECONDS * 1000);
  } else if (game === 'word-scramble') {
    const words = pickRandom([...HOLIDAY_WORDS, ...NAIJA_WORDS], 5);
    room.roundEndsAt = t + 60 * 1000;
    for (const p of room.players.values()) {
      p.gameState.words = words.map((w) => ({ word: w, scrambled: scrambleWord(w), solved: false }));
      p.roundPrivate = { game, words: p.gameState.words.map((w: any) => ({ scrambled: w.scrambled, solved: false })) };
    }
    room.roundTimer = setTimeout(() => endRound(room), 60 * 1000);
  } else if (game === 'memory') {
    room.roundEndsAt = t + 45 * 1000;
    for (const p of room.players.values()) {
      const cards = shuffle([...MEMORY_PAIRS, ...MEMORY_PAIRS]);
      p.gameState.cards = cards;
      p.gameState.matched = new Set<number>();
      p.gameState.flipped = new Set<number>();
      p.roundPrivate = { game, cards };
    }
    room.roundTimer = setTimeout(() => endRound(room), 45 * 1000);
  } else if (game === 'ball-pool') {
    room.roundEndsAt = t + 60 * 1000;
    for (const p of room.players.values()) p.roundPrivate = { game };
    room.roundTimer = setTimeout(() => endRound(room), 60 * 1000);
  } else if (game === 'ludo') {
    room.roundEndsAt = t + 60 * 1000;
    for (const p of room.players.values()) {
      p.gameState.position = 0;
      p.gameState.finished = false;
      p.gameState.lastRoll = null;
      p.roundPrivate = { game, position: 0, finished: false, lastRoll: null };
    }
    room.roundTimer = setTimeout(() => endRound(room), 60 * 1000);
  } else if (game === 'whot') {
    room.roundEndsAt = t + 60 * 1000;
    for (const p of room.players.values()) {
      const deck = buildWhotDeck();
      const hand = deck.splice(0, 7);
      const topCard = deck.splice(0, 1)[0];
      p.gameState.deck = deck;
      p.gameState.hand = hand;
      p.gameState.topCard = topCard;
      p.gameState.played = 0;
      p.gameState.drawn = 0;
      p.gameState.suspendedUntil = 0;
      p.roundPrivate = { game, hand: hand.map((c) => ({ ...c })), topCard: { ...topCard }, marketCount: deck.length, canPlay: true };
    }
    room.roundTimer = setTimeout(() => endRound(room), 60 * 1000);
  } else if (game === 'scrabble') {
    room.roundEndsAt = t + 60 * 1000;
    for (const p of room.players.values()) {
      const tiles = drawTiles(7);
      p.gameState.tiles = tiles;
      p.gameState.words = [];
      p.gameState.points = 0;
      p.roundPrivate = { game, tiles: [...tiles], words: [] };
    }
    room.roundTimer = setTimeout(() => endRound(room), 60 * 1000);
  } else if (game === 'ayo') {
    room.roundEndsAt = t + 60 * 1000;
    for (const p of room.players.values()) {
      p.gameState.pits = ayoInitialPits();
      p.gameState.store = 0;
      p.roundPrivate = { game, pits: [...p.gameState.pits], store: 0 };
    }
    room.roundTimer = setTimeout(() => endRound(room), 60 * 1000);
  }
}

function advanceTrivia(room: Room) {
  const tr = room.trivia;
  if (!tr || room.phase !== 'earn') return;
  tr.index += 1;
  if (tr.index >= tr.questions.length) {
    endRound(room);
    return;
  }
  tr.startedAt = now();
  tr.endsAt = tr.startedAt + TRIVIA_SECONDS * 1000;
  for (const p of room.players.values()) {
    if (p.roundPrivate && (p.roundPrivate.game === 'holiday-trivia' || p.roundPrivate.game === 'naija-trivia')) {
      p.roundPrivate = { ...p.roundPrivate, questionIndex: tr.index, questionEndsAt: tr.endsAt };
    }
  }
  broadcast(room);
  room.questionTimer = setTimeout(() => advanceTrivia(room), TRIVIA_SECONDS * 1000);
}

function allAnsweredTrivia(room: Room): boolean {
  const tr = room.trivia;
  if (!tr) return false;
  for (const p of room.players.values()) {
    if (!p.connected) continue;
    const ans = tr.answers.get(p.id);
    if (!ans || ans.length <= tr.index) return false;
  }
  return true;
}

function endRound(room: Room) {
  if (room.phase !== 'earn') return;
  clearTimers(room);
  const game = room.roundGame!;
  const results: { playerId: string; name: string; score: number; coins: number; bricks: number; winner: boolean }[] = [];

  // Score each player for this game.
  for (const p of room.players.values()) {
    let score = 0;
    let coins = 0;
    let bricks = 0;
    if (game === 'holiday-trivia' || game === 'naija-trivia') {
      const answers = room.trivia?.answers.get(p.id) || [];
      for (const a of answers) {
        if (a.correct) score += 10 + Math.round(10 * Math.max(0, 10000 - a.ms) / 10000);
      }
      coins = 5 + score;
    } else if (game === 'word-scramble') {
      const correct = (p.gameState.words || []).filter((w: any) => w.solved).length;
      score = correct;
      bricks = correct * 8;
    } else if (game === 'memory') {
      const pairs = p.gameState.matched ? p.gameState.matched.size / 2 : 0;
      score = pairs;
      coins = 10 + pairs * 5 + (pairs >= 8 ? 8 : 0);
    } else if (game === 'ball-pool') {
      const balls = Math.min(8, p.gameState.balls || 0);
      score = balls;
      coins = 5 + balls * 8;
    } else if (game === 'ludo') {
      const pos = p.gameState.position || 0;
      score = pos;
      bricks = 5 + pos + (p.gameState.finished ? 10 : 0);
    } else if (game === 'whot') {
      const shed = Math.max(0, (p.gameState.played || 0) - (p.gameState.drawn || 0));
      score = shed;
      coins = 10 + shed * 5 + (p.gameState.hand && p.gameState.hand.length === 0 ? 10 : 0);
    } else if (game === 'scrabble') {
      score = p.gameState.points || 0;
      bricks = Math.min(60, score);
    } else if (game === 'ayo') {
      score = p.gameState.store || 0;
      coins = 5 + score * 3;
    }
    // Market income
    coins += (p.buildings.market || 0) * 5;
    // Double Coins power
    if (p.doubleCoinsArmed && coins > 0) {
      coins *= 2;
      p.doubleCoinsArmed = false;
      log(room, `${p.name}'s Double Coins power doubled the round pay.`);
    }
    p.roundScore = score;
    results.push({ playerId: p.id, name: p.name, score, coins, bricks, winner: false });
  }

  // Round winner: the single highest score. A tie, including 0-0, has no
  // winner: nobody is crowned round winner without outscoring everyone.
  let best = -1;
  let winnerId: string | null = null;
  for (const r of results) {
    if (r.score > best) { best = r.score; winnerId = r.playerId; }
  }
  if (best <= 0 || results.filter((r) => r.score === best).length > 1) winnerId = null;
  for (const r of results) r.winner = r.playerId === winnerId;
  if (winnerId) {
    const w = room.players.get(winnerId);
    if (w) log(room, `${w.name} won the ${gameName(game)} round.`);
  }

  // Santa delivers a gift bag to everyone with their earnings.
  for (const r of results) {
    const p = room.players.get(r.playerId)!;
    // XP for the round: what you scored plus what you earned. The round
    // winner earns a bonus, so a strong game moves you up the levels.
    awardXp(room, p, r.score + r.coins + r.bricks + (r.winner ? 25 : 0));
    giveGiftBag(room, p, r.coins, r.bricks, `Santa's gift bag for the ${gameName(game)} round`, r.winner ? 0.5 : 0.25);
  }

  for (const p of room.players.values()) {
    p.roundPrivate = null;
    p.gameState = {};
  }
  room.trivia = null;

  for (const p of room.players.values()) {
    sendTo(p, { type: 'round-result', game, results });
  }

  if (room.round >= ROUND_TOTAL) {
    startBuildPhase(room, true);
  } else {
    startBuildPhase(room, false);
  }
}

function startBuildPhase(room: Room, last: boolean) {
  room.phase = 'build';
  room.buildEndsAt = now() + BUILD_SECONDS * 1000;
  log(room, last ? 'Final build phase. Spend it all, the crown is next.' : 'Build phase. Spend your coins and bricks.');
  broadcast(room);
  room.roundTimer = setTimeout(() => {
    if (last) endGame(room);
    else startRound(room);
  }, BUILD_SECONDS * 1000);
}

function endGame(room: Room) {
  clearTimers(room);
  room.phase = 'ended';
  let best = -1;
  let winnerId: string | null = null;
  for (const p of room.players.values()) {
    const pts = kingdomPoints(p);
    if (pts > best) { best = pts; winnerId = p.id; }
  }
  room.winnerId = winnerId;
  const w = winnerId ? room.players.get(winnerId) : null;
  if (w) log(room, `${w.name} is crowned Holiday Monarch with ${best} kingdom points.`);
  broadcast(room);
}

// ---------------------------------------------------------------------------
// Duels
// ---------------------------------------------------------------------------
function isFrozen(room: Room, p: Player): boolean {
  return room.round <= p.frozenUntilRound && p.frozenUntilRound > 0;
}

function startDuel(room: Room, challenger: Player, target: Player) {
  const questions = pickRandom(HOLIDAY_TRIVIA, 3).map(shuffleQuestion);
  // The server decides the duel edge from the scouting stats, never the
  // client: surprise when the defender never set their military for war,
  // war footing when a war-ready defender's defense holds the attack.
  const bonus = duelBonusFor(
    { id: challenger.id, attack: attackFor(challenger.level, challenger.duelWins) },
    {
      id: target.id,
      defense: defenseFor(target.level, target.buildings.tower || 0, target.trees.length, target.militaryReady),
      militaryReady: target.militaryReady,
    },
  );
  const duel: DuelState = {
    id: uid(), challengerId: challenger.id, targetId: target.id, status: 'active',
    questions, questionIndex: 0, questionEndsAt: now() + TRIVIA_SECONDS * 1000,
    answers: {}, winnerId: null, stolen: 0, bonus,
  };
  room.duel = duel;
  room.pendingDuel = null;
  log(room, `${challenger.name} challenged ${target.name} to a duel.`);
  if (bonus?.reason === 'surprise') {
    log(room, `Surprise attack! ${target.name} had not set their military for war, so ${challenger.name} starts one point up.`);
  } else if (bonus?.reason === 'war-footing') {
    log(room, `${target.name} is war ready and their defense holds, so they start one point up.`);
  }
  broadcast(room);
  room.duelTimer = setTimeout(() => advanceDuel(room), TRIVIA_SECONDS * 1000);
}

function advanceDuel(room: Room) {
  const duel = room.duel;
  if (!duel || duel.status !== 'active') return;
  duel.questionIndex += 1;
  if (duel.questionIndex >= duel.questions.length) {
    resolveDuel(room);
    return;
  }
  duel.questionEndsAt = now() + TRIVIA_SECONDS * 1000;
  broadcast(room);
  room.duelTimer = setTimeout(() => advanceDuel(room), TRIVIA_SECONDS * 1000);
}

function duelScores(duel: DuelState): { challenger: number; target: number; cMs: number; tMs: number } {
  let c = 0, t = 0, cMs = 0, tMs = 0;
  for (const a of duel.answers[duel.challengerId] || []) { if (a.correct) c++; cMs += a.ms; }
  for (const a of duel.answers[duel.targetId] || []) { if (a.correct) t++; tMs += a.ms; }
  return { challenger: c, target: t, cMs, tMs };
}

function resolveDuel(room: Room) {
  const duel = room.duel;
  if (!duel) return;
  // Only clear the duel's own timer. The round/build timer must keep running,
  // or a duel in the middle of a phase would stall the game.
  if (room.duelTimer) { clearTimeout(room.duelTimer); room.duelTimer = null; }
  const s = duelScores(duel);
  // The duel edge is one bonus point for the named player, decided by the
  // server at duel start. Trivia still decides the fight: the bonus only
  // tips one point, so a stronger trivia player can still win.
  const cScore = s.challenger + (duel.bonus?.playerId === duel.challengerId ? 1 : 0);
  const tScore = s.target + (duel.bonus?.playerId === duel.targetId ? 1 : 0);
  let winnerId: string;
  if (cScore !== tScore) winnerId = cScore > tScore ? duel.challengerId : duel.targetId;
  else winnerId = s.cMs <= s.tMs ? duel.challengerId : duel.targetId;
  const loserId = winnerId === duel.challengerId ? duel.targetId : duel.challengerId;
  const winner = room.players.get(winnerId);
  const loser = room.players.get(loserId);
  let stolen = 0;
  if (winner && loser) {
    const hasTower = (loser.buildings.tower || 0) > 0;
    const baseRate = hasTower ? 0.07 : 0.15;
    const treeProtection = Math.min(0.3, loser.trees.length * 0.03);
    const rate = baseRate * (1 - treeProtection);
    stolen = Math.floor(loser.coins * rate);
    const shieldIdx = loser.powers.indexOf('shield');
    if (shieldIdx >= 0 && stolen > 0) {
      loser.powers.splice(shieldIdx, 1);
      stolen = 0;
      log(room, `${loser.name}'s Shield blocked the steal.`);
    } else if (stolen > 0) {
      loser.coins -= stolen;
      winner.coins += stolen;
    }
    winner.duelWins += 1;
    awardXp(room, winner, 25);
    winner.duelCooldownUntil = now() + DUEL_COOLDOWN_MS;
    loser.duelCooldownUntil = now() + DUEL_COOLDOWN_MS;
    log(room, `${winner.name} won the duel and stole ${stolen} coins from ${loser.name}.`);
  }
  duel.status = 'done';
  duel.winnerId = winnerId;
  duel.stolen = stolen;
  broadcast(room);
  // Clear the finished duel from the state after a short beat so clients can show it.
  setTimeout(() => {
    if (room.duel === duel) {
      room.duel = null;
      broadcast(room);
    }
  }, 5000);
}

// ---------------------------------------------------------------------------
// Message handling
// ---------------------------------------------------------------------------
function findPlayerBySocket(room: Room, ws: WebSocket): Player | undefined {
  for (const p of room.players.values()) if (p.socket === ws) return p;
  return undefined;
}

function handleMessage(room: Room | null, ws: WebSocket, msg: ClientMsg) {
  const player = room ? findPlayerBySocket(room, ws) : undefined;

  switch (msg.type) {
    case 'create-room': {
      const p = newPlayer(msg.name, msg.color, msg.emblem, true, msg.character);
      p.socket = ws;
      const r = createRoom(p);
      const power = randomPower();
      p.powers.push(power);
      sendTo(p, { type: 'gift-bag', bag: { coins: 0, bricks: 0, power, reason: 'Santa\'s first gift for your kingdom' } });
      log(r, `${p.name} created the kingdom. Room code ${r.code}.`);
      broadcast(r);
      break;
    }
    case 'join-room': {
      const code = msg.code.trim().toUpperCase();
      const r = rooms.get(code);
      if (!r) { sendTo({ socket: ws } as Player, { type: 'error', message: 'No room with that code. Check the code and try again.' }); break; }
      if (r.phase !== 'lobby') { sendTo({ socket: ws } as Player, { type: 'error', message: 'That game has already started. Ask the host for a new room.' }); break; }
      if (r.players.size >= 8) { sendTo({ socket: ws } as Player, { type: 'error', message: 'That room is full.' }); break; }
      // Rejoin by name if a disconnected player with this name exists.
      const existing = [...r.players.values()].find((x) => x.name.toLowerCase() === msg.name.trim().toLowerCase() && !x.connected);
      if (existing) {
        existing.socket = ws;
        existing.connected = true;
        if (msg.character) existing.character = characterDef(msg.character).id;
        log(r, `${existing.name} is back in the game.`);
        broadcast(r);
        break;
      }
      const p = newPlayer(msg.name, msg.color, msg.emblem, false, msg.character);
      p.socket = ws;
      r.players.set(p.id, p);
      const power = randomPower();
      p.powers.push(power);
      sendTo(p, { type: 'gift-bag', bag: { coins: 0, bricks: 0, power, reason: 'Santa\'s first gift for your kingdom' } });
      log(r, `${p.name} joined the kingdom.`);
      broadcast(r);
      break;
    }
    case 'leave-room': {
      if (!room || !player) break;
      removePlayer(room, player);
      if (rooms.has(room.code)) broadcast(room);
      break;
    }
    case 'add-bot': {
      if (!room || !player) break;
      if (!player.isHost) { err(player, 'Only the host can add AI kingdoms.'); break; }
      if (room.phase !== 'lobby') break;
      const wanted = Math.max(1, Math.min(7, msg.count ?? 1));
      const usedNames = new Set([...room.players.values()].map((x) => x.name.toLowerCase()));
      const pool = shuffle(COMPUTER_KINGDOMS).filter((k) => !usedNames.has(k.name.toLowerCase()));
      let added = 0;
      for (const spec of pool) {
        if (room.players.size >= 8 || added >= wanted) break;
        const bot = newPlayer(spec.name, spec.color, spec.emblem, false, spec.character);
        bot.isBot = true;
        bot.botPersonality = spec.personality;
        bot.botSkill = spec.skill;
        bot.powers.push(randomPower());
        room.players.set(bot.id, bot);
        log(room, `${bot.name} (AI) joined the realm.`);
        added++;
      }
      if (added > 0) broadcast(room);
      break;
    }
    case 'remove-bot': {
      if (!room || !player) break;
      if (!player.isHost || room.phase !== 'lobby') break;
      const bot = room.players.get(msg.botId);
      if (bot?.isBot) {
        removePlayer(room, bot);
        broadcast(room);
      }
      break;
    }
    case 'start-game': {
      if (!room || !player) break;
      if (!player.isHost) { err(player, 'Only the host can start the game.'); break; }
      if (room.phase !== 'lobby') break;
      if (room.players.size < 2) { err(player, 'You need at least 2 players to start.'); break; }
      startGame(room);
      break;
    }
    case 'end-game': {
      if (!room || !player) break;
      if (!player.isHost) { err(player, 'Only the host can end the game.'); break; }
      if (room.phase === 'ended' || room.phase === 'lobby') break;
      endGame(room);
      break;
    }
    case 'rematch': {
      if (!room || !player) break;
      if (!player.isHost) { err(player, 'Only the host can start a rematch.'); break; }
      if (room.phase !== 'ended') break;
      clearTimers(room);
      room.phase = 'lobby';
      room.round = 0;
      room.roundGame = null;
      room.winnerId = null;
      room.duel = null;
      room.pendingDuel = null;
      room.allyInvites = [];
      for (const p of room.players.values()) {
        p.coins = 0; p.bricks = 0; p.buildings = { castle: 1 }; p.powers = [];
        p.level = 1; p.xp = 0; p.militaryReady = false;
        p.duelWins = 0; p.allyId = null; p.frozenUntilRound = 0; p.duelCooldownUntil = 0;
        p.doubleCoinsArmed = false; p.roundScore = 0; p.roundDone = false; p.giftedThisRound = false;
        p.roundPrivate = null; p.gameState = {};
      }
      log(room, 'A new game is ready. Santa is already wrapping gifts.');
      broadcast(room);
      break;
    }
    case 'trivia-answer': {
      if (!room || !player || !room.trivia) break;
      const tr = room.trivia;
      if (msg.q !== tr.index) break;
      const ans = tr.answers.get(player.id) || [];
      if (ans.length > tr.index) break; // already answered this question
      const q = tr.questions[tr.index];
      const ms = Math.max(0, now() - tr.startedAt);
      ans.push({ answer: msg.answer, ms, correct: msg.answer === q.answer });
      tr.answers.set(player.id, ans);
      if (allAnsweredTrivia(room)) {
        if (room.questionTimer) clearTimeout(room.questionTimer);
        advanceTrivia(room);
      }
      break;
    }
    case 'scramble-answer': {
      if (!room || !player || room.roundGame !== 'word-scramble') break;
      const entry = (player.gameState.words || []).find((w: any) => w.scrambled === msg.scrambled);
      if (!entry || entry.solved) break;
      if (msg.guess.trim().toUpperCase() === entry.word) {
        entry.solved = true;
        player.roundScore = (player.gameState.words || []).filter((w: any) => w.solved).length;
        player.roundPrivate = { game: 'word-scramble', words: player.gameState.words.map((w: any) => ({ scrambled: w.scrambled, solved: w.solved })) };
        broadcast(room);
      }
      break;
    }
    case 'memory-match': {
      if (!room || !player || room.roundGame !== 'memory') break;
      const cards: string[] = player.gameState.cards || [];
      const matched: Set<number> = player.gameState.matched;
      if (!matched || msg.a === msg.b) break;
      if (matched.has(msg.a) || matched.has(msg.b)) break;
      if (cards[msg.a] && cards[msg.a] === cards[msg.b]) {
        matched.add(msg.a);
        matched.add(msg.b);
        player.roundScore = matched.size / 2;
        if (matched.size === cards.length) {
          player.roundDone = true;
        }
        broadcast(room);
      }
      break;
    }
    case 'ball-pool-result': {
      if (!room || !player || room.roundGame !== 'ball-pool') break;
      // The client reports its pocketed count live as balls drop, and once
      // more when it finishes. Keep the best count seen so far. The round
      // timer scores whatever is on record, so a report that only arrives
      // after the timer has fired can no longer count, and an early report
      // must not freeze the count: the first report used to end the
      // player's scoring for the round, so balls pocketed after it were
      // lost.
      const balls = Math.max(0, Math.min(8, Math.floor(msg.balls)));
      player.gameState.balls = Math.max(player.gameState.balls || 0, balls);
      player.roundScore = player.gameState.balls;
      broadcast(room);
      break;
    }
    case 'ludo-roll': {
      if (!room || !player || room.roundGame !== 'ludo') break;
      if (player.gameState.finished) break;
      const roll = 1 + Math.floor(Math.random() * 6);
      let pos = (player.gameState.position || 0) + roll;
      if ([7, 14, 21].includes(pos)) pos += 2; // star square boost
      if (pos >= 30) { pos = 30; player.gameState.finished = true; player.roundDone = true; }
      player.gameState.position = pos;
      player.gameState.lastRoll = roll;
      player.roundScore = pos;
      player.roundPrivate = { game: 'ludo', position: pos, finished: player.gameState.finished, lastRoll: roll };
      broadcast(room);
      break;
    }
    case 'whot-play': {
      if (!room || !player || room.roundGame !== 'whot') break;
      if (now() < (player.gameState.suspendedUntil || 0)) break;
      const hand: WhotCard[] = player.gameState.hand || [];
      const idx = hand.findIndex((c) => c.id === msg.cardId);
      if (idx === -1) break;
      const card = hand[idx];
      const top: WhotCard = player.gameState.topCard;
      const matches = card.num === 20 || card.num === top.num || card.shape === top.shape;
      if (!matches) { err(player, 'That card does not match the top card.'); break; }
      hand.splice(idx, 1);
      player.gameState.played = (player.gameState.played || 0) + 1;
      if (card.num === 20) {
        const shape = msg.callShape || 'circle';
        player.gameState.topCard = { id: `called-${shape}`, shape, num: 20 };
      } else {
        player.gameState.topCard = card;
      }
      // Special card effects (solo race: penalties hit the player).
      if (card.num === 2) drawWhot(player, 2);
      else if (card.num === 5) drawWhot(player, 3);
      else if (card.num === 8) {
        player.gameState.suspendedUntil = now() + 3000;
        // The suspension ends after 3 seconds, but the client only learns
        // that from a fresh round private state. Send it once the
        // suspension lifts, or the hand stays disabled all round.
        setTimeout(() => refreshWhotPrivate(room, player), 3100);
      }
      else if (card.num === 14) drawWhot(player, 1);
      player.roundScore = Math.max(0, (player.gameState.played || 0) - (player.gameState.drawn || 0));
      if (hand.length === 0) player.roundDone = true;
      player.roundPrivate = {
        game: 'whot',
        hand: hand.map((c) => ({ ...c })),
        topCard: { ...player.gameState.topCard },
        marketCount: (player.gameState.deck || []).length,
        canPlay: now() >= (player.gameState.suspendedUntil || 0),
      };
      broadcast(room);
      break;
    }
    case 'whot-draw': {
      if (!room || !player || room.roundGame !== 'whot') break;
      drawWhot(player, 1);
      player.roundScore = Math.max(0, (player.gameState.played || 0) - (player.gameState.drawn || 0));
      player.roundPrivate = {
        game: 'whot',
        hand: (player.gameState.hand || []).map((c: WhotCard) => ({ ...c })),
        topCard: { ...player.gameState.topCard },
        marketCount: (player.gameState.deck || []).length,
        canPlay: now() >= (player.gameState.suspendedUntil || 0),
      };
      broadcast(room);
      break;
    }
    case 'scrabble-word': {
      if (!room || !player || room.roundGame !== 'scrabble') break;
      const word = msg.word.trim().toUpperCase();
      if (word.length < 2 || word.length > 7) { err(player, 'Words must be 2 to 7 letters.'); break; }
      if (!WORD_SET.has(word.toLowerCase())) { err(player, `"${word}" is not in the word list.`); break; }
      if (!canFormWord(word, player.gameState.tiles || [])) { err(player, 'Those tiles cannot make that word.'); break; }
      if ((player.gameState.words || []).some((w: any) => w.word === word)) { err(player, 'You already played that word.'); break; }
      const points = word.length;
      player.gameState.words.push({ word, points });
      player.gameState.points = (player.gameState.points || 0) + points;
      player.roundScore = player.gameState.points;
      player.roundPrivate = { game: 'scrabble', tiles: [...(player.gameState.tiles || [])], words: [...player.gameState.words] };
      broadcast(room);
      break;
    }
    case 'ayo-move': {
      if (!room || !player || room.roundGame !== 'ayo') break;
      const pits: number[] = player.gameState.pits || [];
      const pit = msg.pit;
      if (pit < 0 || pit > 11 || pits[pit] === 0) break;
      let seeds = pits[pit];
      pits[pit] = 0;
      let pos = pit;
      while (seeds > 0) {
        pos = (pos + 1) % 13;
        if (pos === 12) {
          player.gameState.store = (player.gameState.store || 0) + 1;
        } else {
          pits[pos] += 1;
        }
        seeds--;
      }
      // Capture: last seed in an empty pit on your side captures the opposite pit.
      if (pos < 6 && pits[pos] === 1) {
        const opposite = 11 - pos;
        const captured = pits[opposite];
        if (captured > 0) {
          pits[opposite] = 0;
          pits[pos] = 0;
          player.gameState.store = (player.gameState.store || 0) + captured + 1;
        }
      }
      player.roundScore = player.gameState.store;
      player.roundPrivate = { game: 'ayo', pits: [...pits], store: player.gameState.store };
      broadcast(room);
      break;
    }
    case 'buy': {
      if (!room || !player) break;
      if (room.phase !== 'build') { err(player, 'You can only buy during the build phase.'); break; }
      const def = BUILDINGS.find((b) => b.id === msg.building);
      if (!def) break;
      // The castle is the kingdom itself. Every player starts with it and
      // it can never be bought again.
      if (def.id === 'castle') { err(player, 'Your castle is your kingdom. It cannot be bought.'); break; }
      const needLevel = BUILDING_LEVEL[def.id] || 1;
      if (player.level < needLevel) { err(player, `Reach level ${needLevel} to build a ${def.name}.`); break; }
      if (player.coins < def.coins || player.bricks + player.wood < def.bricks) {
        err(player, 'Not enough coins, bricks, or wood for that building.');
        break;
      }
      player.coins -= def.coins;
      const bricksUsed = Math.min(player.bricks, def.bricks);
      const woodUsed = def.bricks - bricksUsed;
      player.bricks -= bricksUsed;
      player.wood -= woodUsed;
      player.buildings[def.id] = (player.buildings[def.id] || 0) + 1;
      awardXp(room, player, def.points * 2);
      log(room, `${player.name} built a ${def.name}.`);
      broadcast(room);
      break;
    }
    case 'chop-tree': {
      if (!room || !player) break;
      const idx = player.trees.indexOf(msg.treeIndex);
      if (idx === -1) break;
      player.trees.splice(idx, 1);
      player.wood += 15;
      log(room, `${player.name} chopped a pine tree for 15 wood.`);
      broadcast(room);
      break;
    }
    case 'swap-plots': {
      if (!room || !player) break;
      if (!(msg.a in player.plotLayout) || !(msg.b in player.plotLayout)) break;
      const tmp = player.plotLayout[msg.a];
      player.plotLayout[msg.a] = player.plotLayout[msg.b];
      player.plotLayout[msg.b] = tmp;
      broadcast(room);
      break;
    }
    case 'duel-challenge': {
      if (!room || !player) break;
      const target = room.players.get(msg.targetId);
      if (!target || target.id === player.id) break;
      if (room.phase === 'lobby' || room.phase === 'ended') { err(player, 'Duels are not open right now.'); break; }
      if (room.round <= 1 && room.phase === 'earn') { err(player, 'Duels open after the first round.'); break; }
      if (room.duel && room.duel.status === 'active') { err(player, 'A duel is already running.'); break; }
      if (room.pendingDuel) { err(player, 'A duel invite is already waiting.'); break; }
      if (player.allyId === target.id) { err(player, 'You cannot duel your ally.'); break; }
      if (isFrozen(room, player) || isFrozen(room, target)) { err(player, 'A frozen player cannot duel.'); break; }
      if (now() < player.duelCooldownUntil || now() < target.duelCooldownUntil) { err(player, 'Duel cooldown. Wait a little before challenging again.'); break; }
      if (!target.connected) { err(player, 'That player is offline.'); break; }
      const id = uid();
      room.pendingDuel = { id, challengerId: player.id, targetId: target.id, expiresAt: now() + 15000 };
      log(room, `${player.name} challenged ${target.name} to a duel.`);
      broadcast(room);
      room.pendingDuelTimer = setTimeout(() => {
        if (room.pendingDuel && room.pendingDuel.id === id) {
          room.pendingDuel = null;
          broadcast(room);
        }
      }, 15000);
      break;
    }
    case 'duel-accept': {
      if (!room || !player) break;
      const pd = room.pendingDuel;
      if (!pd || pd.id !== msg.duelId || pd.targetId !== player.id) break;
      if (room.pendingDuelTimer) clearTimeout(room.pendingDuelTimer);
      const challenger = room.players.get(pd.challengerId);
      if (!challenger) { room.pendingDuel = null; broadcast(room); break; }
      startDuel(room, challenger, player);
      break;
    }
    case 'duel-decline': {
      if (!room || !player) break;
      const pd = room.pendingDuel;
      if (!pd || pd.id !== msg.duelId || pd.targetId !== player.id) break;
      if (room.pendingDuelTimer) clearTimeout(room.pendingDuelTimer);
      room.pendingDuel = null;
      log(room, `${player.name} turned down the duel.`);
      broadcast(room);
      break;
    }
    case 'duel-answer': {
      if (!room || !player || !room.duel || room.duel.status !== 'active') break;
      const duel = room.duel;
      if (msg.q !== duel.questionIndex) break;
      const list = duel.answers[player.id] || [];
      if (list.length > duel.questionIndex) break;
      const q = duel.questions[duel.questionIndex];
      const ms = Math.max(0, now() - (duel.questionEndsAt - TRIVIA_SECONDS * 1000));
      list.push({ correct: msg.answer === q.answer, ms });
      duel.answers[player.id] = list;
      const both = duel.answers[duel.challengerId]?.length > duel.questionIndex
        && duel.answers[duel.targetId]?.length > duel.questionIndex;
      if (both) {
        if (room.duelTimer) clearTimeout(room.duelTimer);
        advanceDuel(room);
      }
      break;
    }
    case 'set-military-ready': {
      if (!room || !player) break;
      player.militaryReady = msg.ready;
      log(room, msg.ready
        ? `${player.name} set their military for war. Their kingdom now fights at full strength.`
        : `${player.name} stood their military down. Their kingdom is at peace.`);
      broadcast(room);
      break;
    }
    case 'ally-invite': {
      if (!room || !player) break;
      const target = room.players.get(msg.targetId);
      if (!target || target.id === player.id) break;
      if (player.allyId || target.allyId) { err(player, 'One of you already has an ally.'); break; }
      if (room.allyInvites.some((i) => i.fromId === player.id && i.toId === target.id)) break;
      const id = uid();
      room.allyInvites.push({ id, fromId: player.id, toId: target.id, expiresAt: now() + 30000 });
      log(room, `${player.name} invited ${target.name} to ally.`);
      broadcast(room);
      setTimeout(() => {
        room.allyInvites = room.allyInvites.filter((i) => i.id !== id);
        broadcast(room);
      }, 30000);
      break;
    }
    case 'ally-accept': {
      if (!room || !player) break;
      const inv = room.allyInvites.find((i) => i.id === msg.inviteId && i.toId === player.id);
      if (!inv) break;
      const from = room.players.get(inv.fromId);
      if (!from || from.allyId || player.allyId) { room.allyInvites = room.allyInvites.filter((i) => i.id !== inv.id); broadcast(room); break; }
      from.allyId = player.id;
      player.allyId = from.id;
      room.allyInvites = room.allyInvites.filter((i) => i.id !== inv.id);
      log(room, `${from.name} and ${player.name} are now allies.`);
      broadcast(room);
      break;
    }
    case 'ally-decline': {
      if (!room || !player) break;
      room.allyInvites = room.allyInvites.filter((i) => !(i.id === msg.inviteId && i.toId === player.id));
      broadcast(room);
      break;
    }
    case 'ally-break': {
      if (!room || !player || !player.allyId) break;
      const ally = room.players.get(player.allyId);
      if (ally) ally.allyId = null;
      log(room, `${player.name} broke the alliance.`);
      player.allyId = null;
      broadcast(room);
      break;
    }
    case 'ally-gift': {
      if (!room || !player || !player.allyId) break;
      const ally = room.players.get(player.allyId);
      if (!ally) break;
      if (player.giftedThisRound) { err(player, 'You already gifted your ally this round.'); break; }
      const max = Math.floor(player.coins * 0.1);
      const amount = Math.floor(msg.amount);
      if (amount <= 0 || amount > max) { err(player, `You can gift up to ${max} coins to your ally this round.`); break; }
      player.coins -= amount;
      ally.coins += amount;
      player.giftedThisRound = true;
      log(room, `${player.name} gifted ${amount} coins to ${ally.name}.`);
      broadcast(room);
      break;
    }
    case 'use-power': {
      if (!room || !player) break;
      const idx = player.powers.indexOf(msg.power);
      if (idx === -1) { err(player, 'You do not have that power.'); break; }
      if (msg.power === 'brick-bonus') {
        player.powers.splice(idx, 1);
        player.bricks += 20;
        log(room, `${player.name} used Brick Bonus and gained 20 bricks.`);
      } else if (msg.power === 'double-coins') {
        player.powers.splice(idx, 1);
        player.doubleCoinsArmed = true;
        log(room, `${player.name} armed Double Coins for the next earn round.`);
      } else if (msg.power === 'freeze') {
        const target = msg.targetId ? room.players.get(msg.targetId) : undefined;
        if (!target || target.id === player.id) { err(player, 'Pick a rival to freeze.'); break; }
        player.powers.splice(idx, 1);
        target.frozenUntilRound = Math.max(target.frozenUntilRound, room.round + 1);
        log(room, `${player.name} froze ${target.name} for a round.`);
      } else if (msg.power === 'shield') {
        err(player, 'Shield works on its own. It blocks the next steal against you.');
        break;
      }
      broadcast(room);
      break;
    }
    default:
      break;
  }
  if (room) touch(room);
}

function drawWhot(p: Player, n: number) {
  const deck: WhotCard[] = p.gameState.deck || [];
  const hand: WhotCard[] = p.gameState.hand || [];
  for (let i = 0; i < n; i++) {
    if (deck.length === 0) break;
    hand.push(deck.pop()!);
  }
  p.gameState.drawn = (p.gameState.drawn || 0) + n;
}

// Rebuild one player's Whot hand state and send it to them.
// Used after a Suspension (8): the suspension sets canPlay false in the
// round private state, and nothing else refreshes that state, so without
// this the player's hand would stay disabled for the rest of the round
// even though the suspension only lasts 3 seconds.
function refreshWhotPrivate(room: Room, p: Player) {
  if (!rooms.has(room.code)) return;
  if (room.phase !== 'earn' || room.roundGame !== 'whot') return;
  if (!room.players.has(p.id) || !p.gameState.hand) return;
  p.roundPrivate = {
    game: 'whot',
    hand: (p.gameState.hand || []).map((c: WhotCard) => ({ ...c })),
    topCard: { ...p.gameState.topCard },
    marketCount: (p.gameState.deck || []).length,
    canPlay: now() >= (p.gameState.suspendedUntil || 0),
  };
  sendTo(p, { type: 'state', room: publicRoom(room), youId: p.id, roundPrivate: p.roundPrivate });
}

// ---------------------------------------------------------------------------
// Server factory: same code runs on Netlify Server and locally.
// ---------------------------------------------------------------------------
export function createGameServer() {
  const wss = new WebSocketServer({ noServer: true });
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (req.url === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket) => {
    let currentRoom: Room | null = null;
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as ClientMsg;
        // create-room and join-room carry no room context yet.
        if (msg.type === 'create-room' || msg.type === 'join-room') {
          handleMessage(null, ws, msg);
          // Find the room this socket now belongs to.
          for (const r of rooms.values()) {
            if (findPlayerBySocket(r, ws)) currentRoom = r;
          }
          return;
        }
        if (currentRoom) handleMessage(currentRoom, ws, msg);
      } catch {
        // Ignore malformed messages.
      }
    });
    ws.on('close', () => {
      if (!currentRoom) return;
      const p = findPlayerBySocket(currentRoom, ws);
      if (!p) return;
      p.connected = false;
      p.socket = null;
      // If the game has not started, drop the player right away.
      if (currentRoom.phase === 'lobby') {
        removePlayer(currentRoom, p);
      }
      if (rooms.has(currentRoom.code)) broadcast(currentRoom);
    });
  });

  // Sweep stale rooms every minute.
  setInterval(() => {
    const t = now();
    for (const [code, room] of rooms) {
      if (t - room.lastActivity > ROOM_TTL_MS) {
        clearTimers(room);
        rooms.delete(code);
      }
    }
  }, 60 * 1000).unref();

  return server;
}
