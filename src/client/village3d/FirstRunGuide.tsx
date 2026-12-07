// First-run guide shown once, right after the story, for players who have
// never played before. Four quick cards: earn, build, duel and ally, crown.
// Skippable, remembered in localStorage, replayable from the home screen.
import { playSfx } from '../audio';
import { CharacterPortrait } from './StoryOverlay';
import type { ViewMode } from './orientation';

const GUIDE_CARDS = [
  {
    icon: '🎮',
    title: 'Earn coins and bricks',
    body: 'Play a quick round. Trivia, word games, ball pool, Ludo, Whot, Scrabble and Ayo. Win, and Santa delivers your coins and bricks in a gift bag.',
  },
  {
    icon: '🔨',
    title: 'Build your kingdom',
    body: 'Spend coins and bricks on cottages, bakeries, markets, towers and the castle. Every building adds kingdom points, and it shows up in your village.',
  },
  {
    icon: '⚔️',
    title: 'Duel rivals, ally with family',
    body: 'Challenge a rival to a quick duel and steal their coins, or team up with family. Allies share gifts and cannot duel each other.',
  },
  {
    icon: '👑',
    title: 'Become Holiday Monarch',
    body: 'After 5 rounds the biggest kingdom is crowned. Bring your whole family, the more players, the merrier the fight.',
  },
];

export function FirstRunGuide({
  viewMode,
  onDone,
}: {
  viewMode: ViewMode;
  onDone: () => void;
}) {
  return (
    <div
      className={`pointer-events-auto fixed z-20 animate-fade-in-up ${
        viewMode === 'portrait'
          ? 'inset-x-3 bottom-3 max-h-[72dvh] overflow-y-auto'
          : 'bottom-5 left-5 w-[380px] max-h-[82dvh] overflow-y-auto'
      }`}
    >
      <div className="rounded-3xl border-2 border-amber-300/45 bg-[#101827]/92 p-4 text-white shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            <div className="animate-bag-pop"><CharacterPortrait speaker="elder" small /></div>
            <div className="animate-bag-pop"><CharacterPortrait speaker="builder" small /></div>
          </div>
          <div>
            <h2 className="text-lg font-black leading-tight text-amber-200">How to rule your kingdom</h2>
            <p className="text-xs font-bold text-white/75">Four things, then you play. Elder Claus and Pip show you the ropes.</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {GUIDE_CARDS.map((card, i) => (
            <div
              key={card.title}
              className="flex animate-fade-in-up items-start gap-3 rounded-2xl border border-white/15 bg-black/30 p-3"
              style={{ animationDelay: `${0.1 + i * 0.12}s` }}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-2xl">{card.icon}</span>
              <div>
                <div className="text-sm font-black text-amber-200">
                  <span className="mr-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#3a2b00]">{i + 1}</span>
                  {card.title}
                </div>
                <p className="mt-0.5 text-xs font-bold leading-snug text-white/85">{card.body}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => {
            playSfx('join');
            onDone();
          }}
          className="mt-4 w-full rounded-2xl border-2 border-[#d4a017] bg-[#c0392b] py-3 text-base font-black text-white shadow-lg active:scale-95"
        >
          🎄 Got it, build my kingdom
        </button>
        <button
          onClick={() => {
            playSfx('click');
            onDone();
          }}
          className="mt-2 w-full text-center text-xs font-extrabold text-white/60 underline-offset-2 hover:underline"
        >
          Skip the guide
        </button>
      </div>
    </div>
  );
}
