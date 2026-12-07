// Story Mode overlay with expressive illustrated characters and cloud speech bubbles over the 3D village.
import { useState } from 'react';
import { playSfx } from '../audio';
import type { ViewMode } from './orientation';

interface StoryBeat {
  speaker: 'elder' | 'builder';
  name: string;
  title: string;
  bubble: string;
}

const STORY_BEATS: StoryBeat[] = [
  {
    speaker: 'elder',
    name: 'Elder Claus',
    title: 'Keeper of the North',
    bubble: 'The snow is falling and the crown is waiting. Welcome to Holiday Kingdoms, ruler.',
  },
  {
    speaker: 'builder',
    name: 'Pip the Builder',
    title: 'Master Architect',
    bubble: 'This is your village. Win quick rounds, trivia, word games, ball pool and more, to earn coins and bricks.',
  },
  {
    speaker: 'elder',
    name: 'Elder Claus',
    title: 'Keeper of the North',
    bubble: 'Spend them on cottages, bakeries, markets, towers, and one day a grand castle. The biggest kingdom wins.',
  },
  {
    speaker: 'builder',
    name: 'Pip the Builder',
    title: 'Master Architect',
    bubble: 'Rivals will come for your coins. Duel them to steal, or ally with family to share gifts and shields.',
  },
  {
    speaker: 'elder',
    name: 'Elder Claus',
    title: 'Keeper of the North',
    bubble: 'Santa brings a gift bag with every win, and sometimes a power hides inside. Ready? The crown is yours to take.',
  },
];

export function CharacterPortrait({ speaker, small }: { speaker: 'elder' | 'builder'; small?: boolean }) {
  const size = small ? 'h-11 w-11' : 'h-20 w-20 sm:h-24 sm:w-24';
  if (speaker === 'elder') {
    return (
      <svg viewBox="0 0 96 96" className={`${size} shrink-0 drop-shadow-lg`} aria-hidden="true">
        <circle cx="48" cy="52" r="36" fill="#c0392b" stroke="#f7d774" strokeWidth="3" />
        {/* Beard */}
        <path d="M24 54 C24 82, 72 82, 72 54 Z" fill="#ffffff" />
        {/* Face */}
        <circle cx="48" cy="44" r="18" fill="#fbd7bd" />
        {/* Eyes */}
        <circle cx="41" cy="42" r="2.6" fill="#1e293b" />
        <circle cx="55" cy="42" r="2.6" fill="#1e293b" />
        <circle cx="48" cy="47" r="3" fill="#e67e73" />
        {/* Hat */}
        <path d="M26 34 L48 10 L70 34 Z" fill="#c0392b" />
        <rect x="24" y="30" width="48" height="8" rx="4" fill="#ffffff" />
        <circle cx="48" cy="10" r="5" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 96 96" className={`${size} shrink-0 drop-shadow-lg`} aria-hidden="true">
      <circle cx="48" cy="52" r="36" fill="#1e7d46" stroke="#f7d774" strokeWidth="3" />
      {/* Face */}
      <circle cx="48" cy="48" r="18" fill="#f6caa8" />
      {/* Goggles & helmet */}
      <path d="M26 42 C26 20, 70 20, 70 42 Z" fill="#d4a017" />
      <rect x="24" y="36" width="48" height="8" rx="4" fill="#8d5524" />
      <circle cx="40" cy="39" r="5" fill="#7dd3fc" stroke="#334155" strokeWidth="2" />
      <circle cx="56" cy="39" r="5" fill="#7dd3fc" stroke="#334155" strokeWidth="2" />
      {/* Eyes & smile */}
      <circle cx="41" cy="49" r="2.5" fill="#1e293b" />
      <circle cx="55" cy="49" r="2.5" fill="#1e293b" />
      <path d="M42 56 Q48 61 54 56" fill="none" stroke="#8d4a2b" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function StoryOverlay({
  viewMode,
  onEnterGame,
}: {
  viewMode: ViewMode;
  onEnterGame: () => void;
}) {
  const [step, setStep] = useState(0);
  const beat = STORY_BEATS[step];
  const isLast = step === STORY_BEATS.length - 1;

  return (
    <div
      className={`pointer-events-none fixed z-20 flex flex-col gap-2 ${
        viewMode === 'portrait'
          ? 'inset-x-3 bottom-3 items-stretch'
          : 'bottom-5 left-5 max-w-md items-start'
      }`}
    >
      {/* Cloud speech bubble above character */}
      <div className="pointer-events-auto relative animate-fade-in-up rounded-[28px] border-2 border-sky-200 bg-white/95 px-4 py-3.5 text-[#12263a] shadow-[0_14px_35px_rgba(8,20,40,0.45)] backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-amber-400/25 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#7a4b00]">
            {beat.name} · {beat.title}
          </span>
          <span className="text-[11px] font-bold text-slate-400">
            {step + 1} / {STORY_BEATS.length}
          </span>
        </div>
        <p className="mt-1.5 text-sm font-bold leading-snug text-slate-800">{beat.bubble}</p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            onClick={() => {
              playSfx('click');
              onEnterGame();
            }}
            className="text-xs font-extrabold text-slate-500 underline-offset-2 hover:underline"
          >
            Skip story
          </button>
          {/* Progress dots so first timers can see how short the story is. */}
          <div className="flex items-center gap-1.5" aria-label={`Story step ${step + 1} of ${STORY_BEATS.length}`}>
            {STORY_BEATS.map((b, i) => (
              <button
                key={b.bubble.slice(0, 12) + i}
                onClick={() => {
                  playSfx('click');
                  setStep(i);
                }}
                aria-label={`Go to story step ${i + 1}`}
                className={`h-2.5 rounded-full transition-all ${i === step ? 'w-6 bg-[#c0392b]' : i < step ? 'w-2.5 bg-[#1e7d46]' : 'w-2.5 bg-slate-300'}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {!isLast ? (
              <button
                onClick={() => {
                  playSfx('click');
                  setStep((s) => s + 1);
                }}
                className="rounded-xl bg-[#1e7d46] px-4 py-1.5 text-xs font-black text-white shadow active:scale-95"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={() => {
                  playSfx('join');
                  onEnterGame();
                }}
                className="rounded-xl bg-[#c0392b] px-4 py-1.5 text-xs font-black text-white shadow active:scale-95"
              >
                Enter Kingdom →
              </button>
            )}
          </div>
        </div>

        {/* Cloud bubble pointer tail */}
        <div className="absolute -bottom-2.5 left-9 h-5 w-5 rotate-45 border-b-2 border-r-2 border-sky-200 bg-white" />
      </div>

      {/* Speaking character stepping into foreground; re-pops on every beat. */}
      <div className="pointer-events-auto flex items-center gap-3 pl-2">
        <div key={step} className="animate-bag-pop">
          <CharacterPortrait speaker={beat.speaker} />
        </div>
        {viewMode === 'portrait' && (
          <button
            onClick={() => {
              playSfx('join');
              onEnterGame();
            }}
            className="ml-auto rounded-2xl border-2 border-amber-300 bg-[#c0392b] px-4 py-2.5 text-sm font-black text-white shadow-xl active:scale-95"
          >
            Play Now
          </button>
        )}
      </div>
    </div>
  );
}
