// Shared animation pieces: the game coin, the coin counter that pops and
// counts up when coins arrive, and sparkle / coin bursts for rewards.
// Everything here is CSS transforms and opacity, so it stays cheap on phones.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

// Gold coin with a star mark, matching the chunky gold game style.
export function Coin({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`coin ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.62) }}>
      ★
    </span>
  );
}

// Fixed burst directions so a burst looks the same every time it plays.
const BURST_OFFSETS = [
  { dx: -36, dy: -48, rot: -40 },
  { dx: -13, dy: -60, rot: -15 },
  { dx: 11, dy: -56, rot: 12 },
  { dx: 32, dy: -42, rot: 35 },
  { dx: -26, dy: -26, rot: -25 },
  { dx: 24, dy: -22, rot: 20 },
];

const SPARKLE_OFFSETS = [
  { dx: -52, dy: -58 }, { dx: 0, dy: -68 }, { dx: 52, dy: -58 },
  { dx: -64, dy: -8 }, { dx: 64, dy: -8 },
  { dx: -46, dy: 38 }, { dx: 0, dy: 52 }, { dx: 46, dy: 38 },
  { dx: -28, dy: -84 }, { dx: 28, dy: -84 },
];

// Coin counter: the number counts up, the coin pops, and a burst of small
// coins flies out whenever the value goes up. Spending dips the number.
export function CoinCounter({ value, size = 18, className = '' }:
  { value: number; size?: number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const [burstKey, setBurstKey] = useState(0);
  const [spendKey, setSpendKey] = useState(0);
  const prev = useRef(value);

  useEffect(() => {
    const old = prev.current;
    prev.current = value;
    if (value === old) return;
    if (value > old) {
      setBurstKey((k) => k + 1);
      const start = performance.now();
      const dur = 600;
      let raf = 0;
      const step = (t: number) => {
        const p = Math.min(1, (t - start) / dur);
        setDisplay(Math.round(old + (value - old) * p));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    }
    setDisplay(value);
    setSpendKey((k) => k + 1);
  }, [value]);

  return (
    <span className={`relative inline-flex items-center gap-1 ${className}`}>
      <span key={burstKey} className={burstKey > 0 ? 'animate-coin-pop inline-flex' : 'inline-flex'}>
        <Coin size={size} />
      </span>
      <span key={`n-${spendKey}`} className={spendKey > 0 ? 'animate-coin-spend inline-block' : undefined}>
        {display}
      </span>
      {burstKey > 0 && (
        <span key={`burst-${burstKey}`} className="pointer-events-none absolute left-0 top-0" aria-hidden="true">
          {BURST_OFFSETS.map((o, i) => (
            <span key={i} className="coin-fly absolute left-0 top-0"
              style={{
                '--dx': `${o.dx}px`, '--dy': `${o.dy}px`, '--rot': `${o.rot}deg`,
                animationDelay: `${i * 40}ms`,
              } as CSSProperties}>
              <Coin size={Math.max(10, size - 6)} />
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

// Gold sparkles bursting out from the centre of the parent (parent must be relative).
export function SparkleBurst({ count = 8, color = '#ffd147', className = '' }:
  { count?: number; color?: string; className?: string }) {
  return (
    <span className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {SPARKLE_OFFSETS.slice(0, count).map((o, i) => (
        <span key={i} className="sparkle-fly absolute left-1/2 top-1/2 text-xl"
          style={{
            '--dx': `${o.dx}px`, '--dy': `${o.dy}px`, color,
            animationDelay: `${i * 50}ms`,
          } as CSSProperties}>
          ✦
        </span>
      ))}
    </span>
  );
}

// Coins and bricks flying out of the gift bag when it opens.
export function CoinFlyBurst({ coins, bricks }: { coins: number; bricks: number }) {
  const coinPieces = coins > 0 ? Math.min(5, Math.ceil(coins / 10) + 1) : 0;
  const brickPieces = bricks > 0 ? Math.min(3, Math.ceil(bricks / 10)) : 0;
  return (
    <span className="pointer-events-none relative block h-0 w-0" aria-hidden="true">
      {Array.from({ length: coinPieces }, (_, i) => {
        const o = BURST_OFFSETS[i % BURST_OFFSETS.length];
        return (
          <span key={`c-${i}`} className="coin-fly absolute left-0 top-0"
            style={{
              '--dx': `${o.dx}px`, '--dy': `${o.dy}px`, '--rot': `${o.rot}deg`,
              animationDelay: `${i * 60}ms`,
            } as CSSProperties}>
            <Coin size={16} />
          </span>
        );
      })}
      {Array.from({ length: brickPieces }, (_, i) => {
        const o = BURST_OFFSETS[(i + 2) % BURST_OFFSETS.length];
        return (
          <span key={`b-${i}`} className="coin-fly absolute left-0 top-0 text-lg"
            style={{
              '--dx': `${-o.dx}px`, '--dy': `${o.dy}px`, '--rot': `${-o.rot}deg`,
              animationDelay: `${(i + 2) * 60}ms`,
            } as CSSProperties}>
            🧱
          </span>
        );
      })}
    </span>
  );
}
