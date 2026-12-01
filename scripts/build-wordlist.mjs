// Builds src/shared/wordlist.json from the `word-list` npm package.
// Only words of 2-7 letters are kept (Scrabble hands are 7 tiles).
// Run: npm run build:wordlist
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import wordListPath from 'word-list';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(wordListPath, 'utf8');
const words = new Set();
for (const line of raw.split('\n')) {
  const w = line.trim().toLowerCase();
  if (w.length >= 2 && w.length <= 7 && /^[a-z]+$/.test(w)) words.add(w);
}
const sorted = [...words].sort();
const out = path.join(__dirname, '..', 'src', 'shared', 'wordlist.json');
writeFileSync(out, JSON.stringify(sorted));
console.log(`Wrote ${sorted.length} words to ${out}`);
