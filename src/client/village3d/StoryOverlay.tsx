// Storybook intro overlay with expressive winter portraits, sculpted cloud speech bubbles,
// brisk typewriter cadence, and keyboard + touch navigation over the live 3D village.
import { useEffect, useState } from 'react';
import { playSfx } from '../audio';
import type { ViewMode } from './orientation';

type SpeakerId = 'elder' | 'builder' | 'guard';

interface StoryBeat {
  speaker: SpeakerId;
  name: string;
  role: string;
  accentBg: string;
  accentText: string;
  bubble: string;
  tip: string;
}

const STORY_BEATS: StoryBeat[] = [
  {
    speaker: 'elder',
    name: 'Elder Claus',
    role: 'Keeper of the North',
    accentBg: 'bg-[#b92b27]/12',
    accentText: 'text-[#8c1d18]',
    bubble:
      'Welcome to Holiday Kingdoms. Your snowy island starts on a fresh slate with a small keep, ready for your family to raise a winter realm together.',
    tip: 'Drag to orbit the village, or tap a pine tree to harvest wood.',
  },
  {
    speaker: 'builder',
    name: 'Pip the Builder',
    role: 'Master Architect',
    accentBg: 'bg-[#1e7d46]/12',
    accentText: 'text-[#145831]',
    bubble:
      'Win fast family rounds of Trivia, Word Scramble, 8-Ball Pool, Ludo, Whot, and Ayo to earn Gold and Bricks for cottages, markets, watch towers, and your grand Castle.',
    tip: 'Keep standing pine trees around your border for extra defense.',
  },
  {
    speaker: 'guard',
    name: 'Captain Frost',
    role: 'Royal Watch',
    accentBg: 'bg-[#1f568d]/12',
    accentText: 'text-[#153e68]',
    bubble:
      'As night settles in, watch towers push back the dark while guards patrol the walls. Duel rivals for their gold, or ally with family to visit their kingdom and trade gifts.',
    tip: 'The strongest kingdom after five rounds claims the Holiday Crown.',
  },
];

function CharacterMedallion({ speaker, talking, small = false }: { speaker: SpeakerId; talking: boolean; small?: boolean }) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full border-[3px] border-[#e8b954] bg-gradient-to-b from-[#233554] to-[#0f1a2e] p-1 shadow-[0_10px_26px_rgba(4,12,28,0.65)] ${
        small ? 'h-12 w-12' : 'h-[76px] w-[76px] sm:h-[88px] sm:w-[88px]'
      } ${talking ? 'animate-talk-bob' : ''}`}
    >
      <div className="pointer-events-none absolute inset-[3px] rounded-full border border-[#fff2c2]/45" />
      {speaker === 'elder' && (
        <svg viewBox="0 0 96 96" className="h-full w-full" aria-hidden="true">
          <defs>
            <radialGradient id="elderBg" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#d9483b" />
              <stop offset="100%" stopColor="#7c1914" />
            </radialGradient>
          </defs>
          <circle cx="48" cy="48" r="44" fill="url(#elderBg)" />
          <path d="M16 86 C20 66, 76 66, 80 86 Z" fill="#a8231d" />
          <path d="M38 68 L58 68 L54 88 L42 88 Z" fill="#f7f1e3" />
          <path d="M23 48 C22 76, 74 76, 73 48 C65 56, 31 56, 23 48 Z" fill="#ffffff" />
          <path d="M29 56 C34 72, 62 72, 67 56" fill="#e6eff8" />
          <circle cx="48" cy="44" r="18" fill="#fbd7bc" />
          <circle cx="36" cy="47" r="4.2" fill="#f29b8f" opacity="0.55" />
          <circle cx="60" cy="47" r="4.2" fill="#f29b8f" opacity="0.55" />
          <path d="M36 37 Q41 34 45 37" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M51 37 Q55 34 60 37" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="41" cy="43" r="2.6" fill="#1b2638" />
          <circle cx="55" cy="43" r="2.6" fill="#1b2638" />
          <circle cx="42" cy="42" r="0.9" fill="#ffffff" />
          <circle cx="56" cy="42" r="0.9" fill="#ffffff" />
          <ellipse cx="48" cy="48" rx="3.8" ry="2.8" fill="#e47a6e" />
          <path d="M48 51 C42 49, 34 52, 32 56 C38 57, 45 55, 48 53 C51 55, 58 57, 64 56 C62 52, 54 49, 48 51 Z" fill="#ffffff" />
          <path d="M25 32 C31 12, 58 10, 72 30 Z" fill="#c0392b" />
          <rect x="23" y="28" width="50" height="9" rx="4.5" fill="#fffaf0" />
          <circle cx="72" cy="24" r="6" fill="#ffffff" />
        </svg>
      )}
      {speaker === 'builder' && (
        <svg viewBox="0 0 96 96" className="h-full w-full" aria-hidden="true">
          <defs>
            <radialGradient id="pipBg" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#289456" />
              <stop offset="100%" stopColor="#124728" />
            </radialGradient>
          </defs>
          <circle cx="48" cy="48" r="44" fill="url(#pipBg)" />
          <path d="M18 86 C22 66, 74 66, 78 86 Z" fill="#8b5a2b" />
          <path d="M36 66 L60 66 L56 86 L40 86 Z" fill="#d9c6a3" />
          <circle cx="48" cy="48" r="18" fill="#f6caa8" />
          <circle cx="36" cy="52" r="3.6" fill="#ef9a8a" opacity="0.5" />
          <circle cx="60" cy="52" r="3.6" fill="#ef9a8a" opacity="0.5" />
          <path d="M25 41 C26 19, 70 19, 71 41 Z" fill="#e0ab24" />
          <path d="M48 21 L48 37" stroke="#b38212" strokeWidth="3" />
          <rect x="23" y="35" width="50" height="8" rx="4" fill="#6f4320" />
          <circle cx="39" cy="39" r="6.2" fill="#8be0ff" stroke="#334155" strokeWidth="2.4" />
          <circle cx="57" cy="39" r="6.2" fill="#8be0ff" stroke="#334155" strokeWidth="2.4" />
          <path d="M36 37 L40 35" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M54 37 L58 35" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="41" cy="50" r="2.5" fill="#1b2638" />
          <circle cx="55" cy="50" r="2.5" fill="#1b2638" />
          <path d="M41 57 Q48 63 55 57" fill="none" stroke="#804324" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      )}
      {speaker === 'guard' && (
        <svg viewBox="0 0 96 96" className="h-full w-full" aria-hidden="true">
          <defs>
            <radialGradient id="guardBg" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#3572ad" />
              <stop offset="100%" stopColor="#143252" />
            </radialGradient>
          </defs>
          <circle cx="48" cy="48" r="44" fill="url(#guardBg)" />
          <path d="M16 86 C20 65, 76 65, 80 86 Z" fill="#526071" />
          <path d="M32 68 L64 68 L58 86 L38 86 Z" fill="#1f4d7a" />
          <circle cx="48" cy="75" r="4.5" fill="#e8b954" />
          <circle cx="48" cy="48" r="17" fill="#f2c4a2" />
          <path d="M26 42 C26 18, 70 18, 70 42 L66 47 L61 39 L35 39 L30 47 Z" fill="#9fb0c2" />
          <path d="M45 14 L51 14 L52 38 L44 38 Z" fill="#e8b954" />
          <path d="M36 44 L44 45" stroke="#2c3a4f" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M60 44 L52 45" stroke="#2c3a4f" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="41" cy="49" r="2.4" fill="#1b2638" />
          <circle cx="55" cy="49" r="2.4" fill="#1b2638" />
          <path d="M43 57 Q48 60 53 57" fill="none" stroke="#7c472d" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

export function CharacterPortrait({ speaker, small = false }: { speaker: SpeakerId; small?: boolean }) {
  return <CharacterMedallion speaker={speaker} talking={false} small={small} />;
}

export function StoryOverlay({
  viewMode,
  onEnterGame,
}: {
  viewMode: ViewMode;
  onEnterGame: () => void;
}) {
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState(0);
  const beat = STORY_BEATS[step];
  const isFirst = step === 0;
  const isLast = step === STORY_BEATS.length - 1;
  const isTyping = revealed < beat.bubble.length;

  useEffect(() => {
    setRevealed(0);
    const id = window.setInterval(() => {
      setRevealed((n) => {
        if (n >= beat.bubble.length) {
          window.clearInterval(id);
          return n;
        }
        return n + 2;
      });
    }, 20);
    return () => window.clearInterval(id);
  }, [step, beat.bubble]);

  const advance = () => {
    if (isTyping) {
      setRevealed(beat.bubble.length);
      return;
    }
    if (!isLast) {
      playSfx('click');
      setStep((s) => s + 1);
    } else {
      playSfx('join');
      onEnterGame();
    }
  };

  const goBack = () => {
    if (isFirst) return;
    playSfx('click');
    setStep((s) => Math.max(0, s - 1));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advance();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
      } else if (e.key === 'Escape') {
        playSfx('click');
        onEnterGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      className={`pointer-events-none fixed z-20 flex flex-col gap-3 ${
        viewMode === 'portrait'
          ? 'inset-x-3 bottom-3 items-stretch'
          : 'bottom-6 left-6 w-[440px] max-w-[calc(100vw-3rem)] items-start'
      }`}
    >
      <div
        key={step}
        onClick={() => {
          if (isTyping) setRevealed(beat.bubble.length);
        }}
        className="pointer-events-auto relative animate-story-enter rounded-[26px] border-2 border-[#cfa049] bg-gradient-to-b from-[#fffaf0] to-[#f4e6c7] px-5 py-4 text-[#1c2635] shadow-[0_20px_50px_rgba(4,12,28,0.58),inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-lg font-extrabold leading-none tracking-tight text-[#162338]">
              {beat.name}
            </h2>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${beat.accentBg} ${beat.accentText}`}>
              {beat.role}
            </span>
          </div>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Story progress">
            {STORY_BEATS.map((b, idx) => (
              <button
                key={b.name}
                type="button"
                role="tab"
                aria-selected={idx === step}
                aria-label={`Story step ${idx + 1} of ${STORY_BEATS.length}`}
                onClick={(e) => {
                  e.stopPropagation();
                  playSfx('click');
                  setStep(idx);
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === step
                    ? 'w-6 bg-[#b92b27]'
                    : idx < step
                      ? 'w-2 bg-[#c9973b]'
                      : 'w-2 bg-[#1c2635]/20 hover:bg-[#1c2635]/40'
                }`}
              />
            ))}
          </div>
        </div>

        <p className="mt-2.5 min-h-[3.75rem] text-[15px] font-bold leading-relaxed text-[#243247]">
          {beat.bubble.slice(0, revealed)}
          {isTyping && <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#b92b27] align-middle" />}
        </p>

        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#cfa049]/35 bg-[#e9d7b0]/45 px-3 py-1.5 text-xs font-extrabold text-[#5a4218]">
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 fill-[#b8821d]" aria-hidden="true">
            <path d="M8 1l2 4.5L15 6l-3.7 3.2L12.5 14 8 11.4 3.5 14l1.2-4.8L1 6l5-.5L8 1z" />
          </svg>
          <span>{beat.tip}</span>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {!isFirst && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goBack();
                }}
                className="rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-[#475569] transition hover:bg-black/5 active:scale-95"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSfx('click');
                onEnterGame();
              }}
              className="text-xs font-extrabold text-[#64748b] underline-offset-4 transition hover:text-[#1c2635] hover:underline"
            >
              Skip intro
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              advance();
            }}
            className={`rounded-xl px-4 py-2 text-xs font-black tracking-wide text-white shadow-[0_6px_16px_rgba(12,24,44,0.28)] transition active:scale-95 ${
              isLast
                ? 'bg-gradient-to-b from-[#d13b30] to-[#a9221a] hover:brightness-105'
                : 'bg-gradient-to-b from-[#258f51] to-[#176838] hover:brightness-105'
            }`}
          >
            {isTyping ? 'Reveal' : isLast ? 'Claim Your Kingdom' : 'Continue'}
          </button>
        </div>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 left-11 h-5 w-5 rounded-full border-b-2 border-r-2 border-[#cfa049] bg-[#f4e6c7] shadow-sm"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-6 left-8 h-3 w-3 rounded-full border border-[#cfa049] bg-[#f4e6c7] shadow-sm"
        />
      </div>

      <div className="pointer-events-auto flex items-center gap-3 pl-2 pt-1">
        <CharacterMedallion speaker={beat.speaker} talking={isTyping} />
        <div className="flex flex-col">
          <span className="rounded-full border border-white/20 bg-[#0d1729]/80 px-3 py-1 text-xs font-extrabold text-amber-200 shadow backdrop-blur-md">
            {beat.name}
          </span>
        </div>
        {viewMode === 'portrait' && (
          <button
            type="button"
            onClick={() => {
              playSfx('join');
              onEnterGame();
            }}
            className="ml-auto rounded-2xl border-2 border-[#e8b954] bg-gradient-to-b from-[#d13b30] to-[#a9221a] px-4 py-2.5 text-xs font-black tracking-wide text-white shadow-xl active:scale-95"
          >
            Play Now
          </button>
        )}
      </div>
    </div>
  );
}
