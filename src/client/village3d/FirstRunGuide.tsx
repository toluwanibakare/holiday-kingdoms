// Compact, scroll-free first-run guide shown once right after the story.
// Four scannable cards in a 2x2 grid so everything fits on screen without scrolling.
import { playSfx } from '../audio';
import { CharacterPortrait } from './StoryOverlay';
import type { ViewMode } from './orientation';

const GUIDE_CARDS = [
  {
    icon: '🎮',
    title: 'Earn coins & bricks',
    body: 'Win quick rounds of Trivia, Scramble, Pool, Ludo, Whot, and Ayo. Santa drops your rewards in a gift bag.',
  },
  {
    icon: '🔨',
    title: 'Build your kingdom',
    body: 'Raise cottages, bakeries, markets, watch towers, and your Castle. Every upgrade grows your 3D island.',
  },
  {
    icon: '⚔️',
    title: 'Duel or ally',
    body: 'Challenge rivals to steal gold, or ally with family to visit their kingdom and trade gifts.',
  },
  {
    icon: '👑',
    title: 'Claim the crown',
    body: 'After 5 rounds, the strongest kingdom is crowned Holiday Monarch.',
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
      className={`pointer-events-auto fixed z-20 animate-story-enter ${
        viewMode === 'portrait'
          ? 'inset-x-3 bottom-3'
          : 'bottom-6 left-6 w-[500px] max-w-[calc(100vw-3rem)]'
      }`}
    >
      <div className="rounded-[26px] border-2 border-[#cfa049]/75 bg-[#0e1728]/94 p-3.5 text-white shadow-[0_22px_54px_rgba(3,9,22,0.68)] backdrop-blur-md sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex -space-x-2">
              <CharacterPortrait speaker="elder" small />
              <CharacterPortrait speaker="builder" small />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold leading-tight text-[#fce4a6] sm:text-lg">
                How to rule your kingdom
              </h2>
              <p className="text-[11px] font-bold text-sky-100/75">
                Four quick rules before you enter the snowy realm.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onDone();
            }}
            className="shrink-0 text-xs font-extrabold text-sky-100/60 underline-offset-4 transition hover:text-white hover:underline"
          >
            Skip
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {GUIDE_CARDS.map((card, i) => (
            <div
              key={card.title}
              className="rounded-2xl border border-white/12 bg-black/30 p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-base">
                  {card.icon}
                </span>
                <div className="min-w-0 text-xs font-black leading-tight text-[#fce4a6]">
                  <span className="mr-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#f6ca56] text-[10px] font-black text-[#332100]">
                    {i + 1}
                  </span>
                  {card.title}
                </div>
              </div>
              <p className="mt-1.5 text-[11px] font-semibold leading-snug text-sky-50/85">
                {card.body}
              </p>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            playSfx('join');
            onDone();
          }}
          className="mt-3 w-full rounded-2xl bg-gradient-to-b from-[#d13b30] to-[#a9221a] py-2.5 text-sm font-black tracking-wide text-white shadow-[0_8px_22px_rgba(169,34,26,0.45)] transition hover:brightness-105 active:scale-[0.98]"
        >
          🎄 Got it, build my kingdom
        </button>
      </div>
    </div>
  );
}
