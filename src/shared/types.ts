// Shared types and message protocol between the Holiday Kingdoms client and server.
// The server is the authority for all scoring. The client never trusts its own score.

export type GameKind =
  | 'holiday-trivia'
  | 'naija-trivia'
  | 'word-scramble'
  | 'memory'
  | 'ball-pool'
  | 'ludo'
  | 'whot'
  | 'scrabble'
  | 'ayo';

export const GAME_KINDS: GameKind[] = [
  'holiday-trivia',
  'naija-trivia',
  'word-scramble',
  'memory',
  'ball-pool',
  'ludo',
  'whot',
  'scrabble',
  'ayo',
];

export const GAME_NAMES: Record<GameKind, string> = {
  'holiday-trivia': 'Holiday Trivia',
  'naija-trivia': 'Naija Trivia',
  'word-scramble': 'Word Scramble',
  memory: 'Memory Match',
  'ball-pool': 'Ball Pool',
  ludo: 'Naija Ludo',
  whot: 'Naija Whot',
  scrabble: 'Scrabble',
  ayo: 'Ayo',
};

export const GAME_PAYS: Record<GameKind, 'coins' | 'bricks'> = {
  'holiday-trivia': 'coins',
  'naija-trivia': 'coins',
  'word-scramble': 'bricks',
  memory: 'coins',
  'ball-pool': 'coins',
  ludo: 'bricks',
  whot: 'coins',
  scrabble: 'bricks',
  ayo: 'coins',
};

export type PowerKind = 'shield' | 'double-coins' | 'brick-bonus' | 'freeze';

export const POWER_NAMES: Record<PowerKind, string> = {
  shield: 'Shield',
  'double-coins': 'Double Coins',
  'brick-bonus': 'Brick Bonus',
  freeze: 'Freeze',
};

export const POWER_DESCS: Record<PowerKind, string> = {
  shield: 'Blocks the next steal against your kingdom.',
  'double-coins': 'Your next earn round pays double coins.',
  'brick-bonus': 'Adds 20 bricks to your kingdom right away.',
  freeze: 'Pick a rival. They cannot duel anyone for one round.',
};

export const POWER_ICONS: Record<PowerKind, string> = {
  shield: '🛡️',
  'double-coins': '🪙',
  'brick-bonus': '🧱',
  freeze: '❄️',
};

export interface BuildingDef {
  id: string;
  name: string;
  icon: string;
  coins: number;
  bricks: number;
  points: number;
  desc: string;
}

export const BUILDINGS: BuildingDef[] = [
  { id: 'cottage', name: 'Cottage', icon: '🏠', coins: 10, bricks: 0, points: 5, desc: 'A cosy little home.' },
  { id: 'bakery', name: 'Bakery', icon: '🥖', coins: 25, bricks: 10, points: 10, desc: 'Fresh bread for the kingdom.' },
  { id: 'market', name: 'Market', icon: '🏪', coins: 40, bricks: 20, points: 15, desc: 'Earns 5 extra coins every round.' },
  { id: 'tower', name: 'Tower', icon: '🗼', coins: 50, bricks: 30, points: 20, desc: 'Halves what a duel can steal from you.' },
  { id: 'castle', name: 'Castle', icon: '🏰', coins: 100, bricks: 60, points: 40, desc: 'The crown jewel of your kingdom.' },
];

export const KINGDOM_COLORS = [
  { id: 'red', name: 'Crimson', hex: '#c0392b' },
  { id: 'green', name: 'Pine', hex: '#1e7d46' },
  { id: 'gold', name: 'Gold', hex: '#d4a017' },
  { id: 'blue', name: 'Frost', hex: '#2e6fb0' },
  { id: 'purple', name: 'Plum', hex: '#7d3c98' },
  { id: 'teal', name: 'Teal', hex: '#148f77' },
  { id: 'orange', name: 'Ember', hex: '#ca6f1e' },
  { id: 'pink', name: 'Rose', hex: '#c0507a' },
];

export const KINGDOM_EMBLEMS = ['🎄', '🎅', '⛄', '🦌', '⭐', '🔔', '🎁', '🕯️'];

export type CharacterId = 'santa' | 'pip' | 'villager' | 'guard' | 'monarch';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  face: string;
  blurb: string;
}

export const CHARACTERS: CharacterDef[] = [
  { id: 'santa', name: 'Santa', face: '🎅', blurb: 'Elder Claus, keeper of the gifts' },
  { id: 'pip', name: 'Pip the Builder', face: '🔨', blurb: 'Builds faster than the snow falls' },
  { id: 'villager', name: 'Villager', face: '🧑', blurb: 'A friendly face in every kingdom' },
  { id: 'guard', name: 'Guard', face: '🛡️', blurb: 'Stands watch over the kingdom' },
  { id: 'monarch', name: 'Holiday Monarch', face: '👑', blurb: 'Born to wear the crown' },
];

export function characterDef(id: string | undefined): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[2];
}

export interface PlayerPublic {
  id: string;
  name: string;
  color: string;
  emblem: string;
  character: CharacterId;
  isHost: boolean;
  connected: boolean;
  coins: number;
  bricks: number;
  wood: number;
  trees: number[];
  plotLayout: Record<string, number>;
  buildings: Record<string, number>;
  buildingPoints: number;
  kingdomPoints: number;
  duelWins: number;
  powers: PowerKind[];
  allyId: string | null;
  frozenUntilRound: number;
  duelCooldownUntil: number;
  doubleCoinsArmed: boolean;
  roundScore: number;
  roundDone: boolean;
  giftedThisRound: boolean;
  // Military stance: true when the player set their military for war.
  // A kingdom at peace fights with its defense halved.
  warReady: boolean;
  // Kingdom level, placeholder for the levels system: every kingdom starts
  // at 1 and the levels agent wires real progression in. Attack and defense
  // are still computed from buildings only until then.
  level: number;
}

// ---- Kingdom scouting: attack, defense and the duel edge ----
// The formulas are shared by the server and the client, and the scouting
// panel shows them, so the attacker always sees the same numbers the server
// will use. Nothing is hidden.
export function attackStrength(buildings: Record<string, number>): number {
  return 5 + 3 * (buildings.tower || 0) + 4 * (buildings.castle || 0) + (buildings.market || 0);
}

export function defenseStrength(buildings: Record<string, number>): number {
  return (
    5 +
    2 * (buildings.cottage || 0) +
    2 * (buildings.bakery || 0) +
    (buildings.market || 0) +
    3 * (buildings.tower || 0) +
    5 * (buildings.castle || 0)
  );
}

// Defense at full strength on a war footing, halved when the kingdom is at
// peace and its guard is down.
export function effectiveDefense(buildings: Record<string, number>, warReady: boolean): number {
  const full = defenseStrength(buildings);
  return warReady ? full : Math.floor(full / 2);
}

export type DuelBonusReason = 'surprise' | 'war-footing';

export interface DuelBonus {
  playerId: string;
  reason: DuelBonusReason;
}

// The duel edge, decided by the server at duel start from the two kingdoms'
// visible stats. A defender who never set their military for war is caught
// unaware, so the attacker starts one point up and can win even against a
// stronger kingdom. A war-ready defender whose defense holds the attacker's
// attack starts one point up instead. Strength alone never decides the
// fight: the trivia answers still decide it, the bonus only tips one point.
export function duelBonusFor(
  challenger: { id: string; buildings: Record<string, number> },
  target: { id: string; buildings: Record<string, number>; warReady: boolean },
): DuelBonus | null {
  if (!target.warReady) return { playerId: challenger.id, reason: 'surprise' };
  if (defenseStrength(target.buildings) >= attackStrength(challenger.buildings)) {
    return { playerId: target.id, reason: 'war-footing' };
  }
  return null;
}

export interface GiftBag {
  coins: number;
  bricks: number;
  power: PowerKind | null;
  reason: string;
}

export interface TriviaQuestion {
  q: string;
  options: string[];
  answer: number;
}

// Client-safe trivia question: the correct answer index never leaves the
// server. Clients get the question text and the shuffled options only; the
// server scores their picked index against the answer it kept.
export interface PublicTriviaQuestion {
  q: string;
  options: string[];
}

export type Phase = 'lobby' | 'earn' | 'build' | 'ended';

export interface DuelState {
  id: string;
  challengerId: string;
  targetId: string;
  status: 'pending' | 'active' | 'done';
  questions: TriviaQuestion[];
  questionIndex: number;
  questionEndsAt: number;
  answers: Record<string, { correct: boolean; ms: number }[]>;
  winnerId: string | null;
  stolen: number;
  // Server-decided duel edge from the scouting stats. One bonus point in
  // the trivia score for the named player, or null for an even fight.
  bonus: DuelBonus | null;
}

// Duel state as clients see it: same as DuelState but the questions carry no
// answer index. The server keeps the full DuelState internally and strips
// the answers when it broadcasts the room.
export interface PublicDuelState {
  id: string;
  challengerId: string;
  targetId: string;
  status: 'pending' | 'active' | 'done';
  questions: PublicTriviaQuestion[];
  questionIndex: number;
  questionEndsAt: number;
  answers: Record<string, { correct: boolean; ms: number }[]>;
  winnerId: string | null;
  stolen: number;
  bonus: DuelBonus | null;
}

export interface RoomPublic {
  code: string;
  phase: Phase;
  round: number;
  roundTotal: number;
  roundGame: GameKind | null;
  roundEndsAt: number;
  buildEndsAt: number;
  players: PlayerPublic[];
  winnerId: string | null;
  duel: PublicDuelState | null;
  pendingDuel: { id: string; challengerId: string; targetId: string; expiresAt: number } | null;
  allyInvites: { id: string; fromId: string; toId: string; expiresAt: number }[];
  log: string[];
}

// Per-player private round payloads, sent only to that player.
export type RoundPrivate =
  | { game: 'holiday-trivia' | 'naija-trivia'; questions: PublicTriviaQuestion[]; questionIndex: number; questionEndsAt: number }
  | { game: 'word-scramble'; words: { scrambled: string; solved: boolean }[] }
  | { game: 'memory'; cards: string[] }
  | { game: 'ball-pool' }
  | { game: 'ludo'; position: number; finished: boolean; lastRoll: number | null }
  | { game: 'whot'; hand: WhotCard[]; topCard: WhotCard; marketCount: number; canPlay: boolean }
  | { game: 'scrabble'; tiles: string[]; words: { word: string; points: number }[] }
  | { game: 'ayo'; pits: number[]; store: number }
  | null;

export interface WhotCard {
  id: string;
  shape: string;
  num: number;
}

// ---- Client to server ----
export type ClientMsg =
  | { type: 'create-room'; name: string; color: string; emblem: string; character?: CharacterId }
  | { type: 'join-room'; code: string; name: string; color: string; emblem: string; character?: CharacterId }
  | { type: 'leave-room' }
  | { type: 'start-game' }
  | { type: 'end-game' }
  | { type: 'rematch' }
  | { type: 'trivia-answer'; q: number; answer: number }
  | { type: 'scramble-answer'; scrambled: string; guess: string }
  | { type: 'memory-match'; a: number; b: number }
  | { type: 'ball-pool-result'; balls: number }
  | { type: 'ludo-roll' }
  | { type: 'whot-play'; cardId: string; callShape?: string }
  | { type: 'whot-draw' }
  | { type: 'scrabble-word'; word: string }
  | { type: 'ayo-move'; pit: number }
  | { type: 'buy'; building: string }
  | { type: 'chop-tree'; treeIndex: number }
  | { type: 'swap-plots'; a: string; b: string }
  | { type: 'duel-challenge'; targetId: string }
  | { type: 'duel-accept'; duelId: string }
  | { type: 'duel-decline'; duelId: string }
  | { type: 'duel-answer'; q: number; answer: number }
  | { type: 'set-war-ready'; ready: boolean }
  | { type: 'ally-invite'; targetId: string }
  | { type: 'ally-accept'; inviteId: string }
  | { type: 'ally-decline'; inviteId: string }
  | { type: 'ally-break' }
  | { type: 'ally-gift'; amount: number }
  | { type: 'use-power'; power: PowerKind; targetId?: string };

// ---- Server to client ----
export type ServerMsg =
  | { type: 'state'; room: RoomPublic | null; youId: string | null; roundPrivate: RoundPrivate }
  | { type: 'gift-bag'; bag: GiftBag }
  | { type: 'error'; message: string }
  | { type: 'round-result'; game: GameKind; results: { playerId: string; name: string; score: number; coins: number; bricks: number; winner: boolean }[] };
