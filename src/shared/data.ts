// Word lists, memory pairs, Whot deck, Scrabble tile bag and small helpers.
import type { WhotCard } from './types';

export const HOLIDAY_WORDS = [
  'CHRISTMAS', 'SANTA', 'REINDEER', 'SNOWFLAKE', 'MISTLETOE', 'GINGERBREAD',
  'FIREPLACE', 'STOCKING', 'ORNAMENT', 'SLEIGH', 'CANDYCANE', 'HOLIDAY',
  'WINTER', 'FROSTY', 'CAROLS', 'PRESENTS', 'JINGLE', 'BLIZZARD', 'CHIMNEY',
  'TINSEL', 'WREATH', 'NATIVITY', 'NOEL', 'STAR', 'ANGEL', 'BELLS', 'COCOA',
  'MITTENS', 'SCARF', 'SLEDDING', 'SNOWMAN', 'ICICLE', 'GARLAND',
  'NUTCRACKER', 'CRANBERRY', 'PUDDING', 'TURKEY', 'FEAST', 'LANTERN',
];

export const NAIJA_WORDS = [
  'JOLLOF', 'SUYA', 'NOLLYWOOD', 'LAGOS', 'ABUJA', 'WAHALA', 'HOWFAR',
  'OGA', 'AMALA', 'EGUSI', 'MOIMOI', 'GARRI', 'ZOBO', 'AKARA', 'PEPPER',
  'PLANTAIN', 'BUKA', 'DANFO', 'AGBADA', 'ASOEBI', 'OWAMBE', 'GIST',
  'CHOP', 'SABI', 'GBEDU', 'AFROBEATS', 'KANO', 'IBADAN', 'ENUGU', 'CALABAR',
];

export const MEMORY_PAIRS = ['🎄', '🎅', '🎁', '⛄', '🦌', '🔔', '🕯️', '🍪'];

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickRandom<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

export function scrambleWord(word: string): string {
  let s = shuffle(word.split('')).join('');
  let guard = 0;
  while (s === word && guard < 10) {
    s = shuffle(word.split('')).join('');
    guard++;
  }
  return s;
}

// ---- Whot deck (simplified standard Whot) ----
const WHOT_SHAPES = ['circle', 'triangle', 'cross', 'square', 'star'];
const WHOT_NUMS: Record<string, number[]> = {
  circle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  triangle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  cross: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  square: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  star: [1, 2, 3, 4, 5, 7, 8],
};

export const WHOT_SHAPE_ICONS: Record<string, string> = {
  circle: '●',
  triangle: '▲',
  cross: '✚',
  square: '■',
  star: '★',
  whot: '👑',
};

export function buildWhotDeck(): WhotCard[] {
  const deck: WhotCard[] = [];
  for (const shape of WHOT_SHAPES) {
    for (const num of WHOT_NUMS[shape]) {
      deck.push({ id: `${shape}-${num}`, shape, num });
    }
  }
  for (let i = 0; i < 5; i++) {
    deck.push({ id: `whot-20-${i}`, shape: 'whot', num: 20 });
  }
  return shuffle(deck);
}

// ---- Scrabble tile bag (standard English distribution) ----
const TILE_BAG: [string, number][] = [
  ['A', 9], ['B', 2], ['C', 2], ['D', 4], ['E', 12], ['F', 2], ['G', 3],
  ['H', 2], ['I', 9], ['J', 1], ['K', 1], ['L', 4], ['M', 2], ['N', 6],
  ['O', 8], ['P', 2], ['Q', 1], ['R', 6], ['S', 4], ['T', 6], ['U', 4],
  ['V', 2], ['W', 2], ['X', 1], ['Y', 2], ['Z', 1],
];

export function drawTiles(n: number): string[] {
  const bag: string[] = [];
  for (const [letter, count] of TILE_BAG) {
    for (let i = 0; i < count; i++) bag.push(letter);
  }
  return shuffle(bag).slice(0, n);
}

export function canFormWord(word: string, tiles: string[]): boolean {
  const pool = [...tiles];
  for (const ch of word) {
    const i = pool.indexOf(ch);
    if (i === -1) return false;
    pool.splice(i, 1);
  }
  return true;
}

// ---- Ayo (simplified mancala race) ----
// One board per player: 12 pits in a circle plus a store. Sow clockwise.
// Last seed in the store scores. Last seed in an empty pit on your side
// captures the opposite pit into the store.
export function ayoInitialPits(): number[] {
  return [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
}
