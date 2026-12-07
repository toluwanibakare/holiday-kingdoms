// The nine earn-round mini-games. Each one reports to the server, and the server
// is the authority for scoring. The client never trusts its own score.
import { useEffect, useRef, useState } from 'react';
import type { ClientMsg, PlayerPublic, RoundPrivate } from '../shared/types';
import { GAME_NAMES, GAME_PAYS } from '../shared/types';
import { WHOT_SHAPE_ICONS } from '../shared/data';
import { Countdown } from './ui';
import { useNow } from './ws';

export interface GameProps {
  priv: RoundPrivate;
  send: (m: ClientMsg) => void;
  endsAt: number;
  you: PlayerPublic;
}

export function EarnGame(props: GameProps) {
  const { priv } = props;
  if (!priv) return <div className="py-10 text-center text-white">Waiting for the round to start...</div>;
  switch (priv.game) {
    case 'holiday-trivia':
    case 'naija-trivia':
      return <TriviaGame {...props} priv={priv} />;
    case 'word-scramble':
      return <WordScrambleGame {...props} priv={priv} />;
    case 'memory':
      return <MemoryGame {...props} priv={priv} />;
    case 'ball-pool':
      return <BallPoolGame {...props} priv={priv} />;
    case 'ludo':
      return <LudoGame {...props} priv={priv} />;
    case 'whot':
      return <WhotGame {...props} priv={priv} />;
    case 'scrabble':
      return <ScrabbleGame {...props} priv={priv} />;
    case 'ayo':
      return <AyoGame {...props} priv={priv} />;
    default:
      return null;
  }
}

function GameShell({ title, pays, endsAt, children }: { title: string; pays: 'coins' | 'bricks'; endsAt: number; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-[#d4a017]/60 bg-white/10 p-4 text-white shadow-[0_6px_0_rgba(0,0,0,0.3)] backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-black [text-shadow:0_2px_0_rgba(0,0,0,0.4)]">{title}</h2>
        <Countdown endsAt={endsAt} />
      </div>
      {/* Reward chips, like the match-3 board's chips on top. */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <span className="rounded-full border-2 border-[#d4a017] bg-amber-400 px-3 py-1 text-xs font-black text-[#3a2b00] shadow-[0_2px_0_rgba(0,0,0,0.35)]">
          {pays === 'coins' ? '🪙 Pays coins' : '🧱 Pays bricks'}
        </span>
        <span className="rounded-full border-2 border-white/30 bg-black/30 px-3 py-1 text-xs font-black text-white shadow-[0_2px_0_rgba(0,0,0,0.35)]">
          🎁 Santa brings a gift bag
        </span>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

// Big colourful tile colours for trivia answers, one per option.
const OPTION_TILE = ['bg-amber-400', 'bg-sky-400', 'bg-emerald-400', 'bg-rose-400'];

// ---- Trivia (holiday and Naija share one component) ----
function TriviaGame({ priv, send, endsAt }: GameProps) {
  if (!priv || (priv.game !== 'holiday-trivia' && priv.game !== 'naija-trivia')) return null;
  const [answered, setAnswered] = useState<number | null>(null);
  const q = priv.questions[priv.questionIndex];
  const t = useNow(250);
  const left = Math.max(0, Math.ceil((priv.questionEndsAt - t) / 1000));
  useEffect(() => { setAnswered(null); }, [priv.questionIndex]);
  if (!q) return null;
  return (
    <GameShell title={GAME_NAMES[priv.game]} pays="coins" endsAt={endsAt}>
      <div className="flex items-center justify-between text-sm font-bold">
        <span>Question {priv.questionIndex + 1} of {priv.questions.length}</span>
        <span className="rounded-full bg-black/30 px-2 py-0.5">{left}s</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/20">
        <div className="h-full bg-amber-400 transition-all duration-200" style={{ width: `${(left / 10) * 100}%` }} />
      </div>
      <p className="mt-4 text-lg font-bold leading-snug">{q.q}</p>
      <div className="mt-4 space-y-2">
        {q.options.map((opt, i) => (
          <button key={i} disabled={answered !== null}
            onClick={() => { setAnswered(i); send({ type: 'trivia-answer', q: priv.questionIndex, answer: i }); }}
            className={`w-full rounded-2xl border-2 px-4 py-3.5 text-left text-base font-black shadow-[0_4px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none ${
              answered === i ? 'border-amber-300 bg-amber-300 text-[#3a2b00] ring-2 ring-white/70' : `${OPTION_TILE[i % OPTION_TILE.length]} border-black/20 text-[#1a2b1a]`
            }`}>
            {opt}
          </button>
        ))}
      </div>
      {answered !== null && <p className="mt-3 text-center text-sm font-bold text-amber-200">Answer locked in. Next question coming up.</p>}
    </GameShell>
  );
}

// ---- Word Scramble ----
function WordScrambleGame({ priv, send, endsAt }: GameProps) {
  if (!priv || priv.game !== 'word-scramble') return null;
  const [guesses, setGuesses] = useState<Record<number, string>>({});
  return (
    <GameShell title="Word Scramble" pays="bricks" endsAt={endsAt}>
      <p className="text-sm text-white/80">Unscramble the words. Holiday words and Naija words are mixed in.</p>
      <div className="mt-3 space-y-3">
        {priv.words.map((w, i) => (
          <div key={i} className={`rounded-3xl border-2 p-3 shadow-[0_4px_0_rgba(0,0,0,0.3)] ${w.solved ? 'border-emerald-300 bg-emerald-500/30' : 'border-white/20 bg-black/20'}`}>
            {/* Scrambled letters as big chunky tiles, like the match-3 board. */}
            <div className="flex flex-wrap justify-center gap-1.5">
              {w.scrambled.split('').map((ch, j) => (
                <span key={j} className="flex h-11 w-9 items-center justify-center rounded-xl border-2 border-black/20 bg-[#fdf8ec] text-xl font-black text-[#0b3d2e] shadow-[0_3px_0_rgba(0,0,0,0.35)]">
                  {ch}
                </span>
              ))}
            </div>
            {w.solved ? (
              <p className="mt-1 text-center text-sm font-bold text-emerald-200">Solved! Nice one.</p>
            ) : (
              <div className="mt-2 flex gap-2">
                <input value={guesses[i] || ''} maxLength={12}
                  onChange={(e) => setGuesses({ ...guesses, [i]: e.target.value.toUpperCase() })}
                  placeholder="Your answer"
                  className="min-w-0 flex-1 rounded-xl bg-white/90 px-3 py-2 font-bold uppercase text-black" />
                <button onClick={() => send({ type: 'scramble-answer', scrambled: w.scrambled, guess: guesses[i] || '' })}
                  className="rounded-xl bg-amber-400 px-4 py-2 font-black text-[#3a2b00] active:scale-95">
                  Check
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </GameShell>
  );
}

// ---- Memory Match ----
function MemoryGame({ priv, send, endsAt }: GameProps) {
  if (!priv || priv.game !== 'memory') return null;
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [lock, setLock] = useState(false);

  const flip = (i: number) => {
    if (lock || flipped.includes(i) || matched.has(i)) return;
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length === 2) {
      const [a, b] = next;
      if (priv.cards[a] === priv.cards[b]) {
        const m = new Set(matched);
        m.add(a); m.add(b);
        setMatched(m);
        send({ type: 'memory-match', a, b });
        setFlipped([]);
      } else {
        setLock(true);
        setTimeout(() => { setFlipped([]); setLock(false); }, 750);
      }
    }
  };

  return (
    <GameShell title="Memory Match" pays="coins" endsAt={endsAt}>
      <p className="text-sm text-white/80">Flip two cards. Match the holiday pairs. {matched.size / 2} of 8 pairs found.</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {priv.cards.map((emoji, i) => {
          const faceUp = flipped.includes(i) || matched.has(i);
          return (
            <button key={i} onClick={() => flip(i)} disabled={faceUp}
              className={`flex aspect-square items-center justify-center rounded-3xl border-2 text-4xl font-black shadow-[0_4px_0_rgba(0,0,0,0.35)] active:scale-95 ${
                faceUp ? 'border-amber-300 bg-[#fdf8ec] text-black' : 'border-white/25 bg-[#0b3d2e] text-white shadow-inner'
              }`}>
              {faceUp ? emoji : '❄️'}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}

// ---- Ball Pool: simple 8-ball style pocket game on canvas ----
const POOL_COLORS = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#e67e22', '#1abc9c'];
const POOL_W = 340;
const POOL_H = 210;
const BALL_R = 7;
const POCKETS = [
  { x: 6, y: 6 }, { x: POOL_W / 2, y: 4 }, { x: POOL_W - 6, y: 6 },
  { x: 6, y: POOL_H - 6 }, { x: POOL_W / 2, y: POOL_H - 4 }, { x: POOL_W - 6, y: POOL_H - 6 },
];

interface PoolBall { x: number; y: number; vx: number; vy: number; color: string; pocketed: boolean; cue?: boolean }

function BallPoolGame({ send, endsAt }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ballsRef = useRef<PoolBall[]>([]);
  const aimRef = useRef<{ angle: number; power: number } | null>(null);
  const [pocketed, setPocketed] = useState(0);
  const [sent, setSent] = useState(false);
  const [shooting, setShooting] = useState(false);
  const t = useNow(500);

  useEffect(() => {
    const balls: PoolBall[] = [{ x: 70, y: POOL_H / 2, vx: 0, vy: 0, color: '#ffffff', pocketed: false, cue: true }];
    const startX = 230;
    const rows = [[0], [1, 2], [3, 4, 5], [6]];
    let colorIdx = 0;
    rows.forEach((row, r) => {
      row.forEach((_, c) => {
        balls.push({
          x: startX + r * 16,
          y: POOL_H / 2 + (c - (row.length - 1) / 2) * 16,
          vx: 0, vy: 0, color: POOL_COLORS[colorIdx % POOL_COLORS.length], pocketed: false,
        });
        colorIdx++;
      });
    });
    ballsRef.current = balls;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const step = () => {
      const balls = ballsRef.current;
      let moving = false;
      for (const b of balls) {
        if (b.pocketed) continue;
        b.x += b.vx; b.y += b.vy;
        b.vx *= 0.985; b.vy *= 0.985;
        if (Math.abs(b.vx) < 0.05) b.vx = 0;
        if (Math.abs(b.vy) < 0.05) b.vy = 0;
        if (b.vx !== 0 || b.vy !== 0) moving = true;
        // Walls
        if (b.x < BALL_R + 4) { b.x = BALL_R + 4; b.vx = -b.vx * 0.8; }
        if (b.x > POOL_W - BALL_R - 4) { b.x = POOL_W - BALL_R - 4; b.vx = -b.vx * 0.8; }
        if (b.y < BALL_R + 4) { b.y = BALL_R + 4; b.vy = -b.vy * 0.8; }
        if (b.y > POOL_H - BALL_R - 4) { b.y = POOL_H - BALL_R - 4; b.vy = -b.vy * 0.8; }
        // Pockets
        for (const p of POCKETS) {
          const dx = b.x - p.x, dy = b.y - p.y;
          if (Math.hypot(dx, dy) < 12) {
            b.pocketed = true;
            if (b.cue) {
              b.pocketed = false;
              b.x = 70; b.y = POOL_H / 2; b.vx = 0; b.vy = 0;
            } else {
              setPocketed((n) => n + 1);
            }
            break;
          }
        }
      }
      // Ball collisions (equal mass, simple impulse)
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], b = balls[j];
          if (a.pocketed || b.pocketed) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < BALL_R * 2) {
            const nx = dx / dist, ny = dy / dist;
            const overlap = BALL_R * 2 - dist;
            a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
            b.x += nx * overlap / 2; b.y += ny * overlap / 2;
            const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (p > 0) {
              a.vx -= p * nx; a.vy -= p * ny;
              b.vx += p * nx; b.vy += p * ny;
            }
          }
        }
      }
      setShooting(moving);
      // Draw
      ctx.clearRect(0, 0, POOL_W, POOL_H);
      ctx.fillStyle = '#1e7d46';
      ctx.fillRect(0, 0, POOL_W, POOL_H);
      ctx.fillStyle = '#0b3d2e';
      for (const p of POCKETS) { ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill(); }
      // Aim line
      const cue = balls.find((b) => b.cue && !b.pocketed);
      if (cue && aimRef.current && !moving) {
        const { angle, power } = aimRef.current;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(cue.x + Math.cos(angle) * (30 + power * 4), cue.y + Math.sin(angle) * (30 + power * 4));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const b of balls) {
        if (b.pocketed) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.arc(b.x - 2, b.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Report the pocketed count live as balls drop. The server keeps the
  // best count it has seen and scores it when the round timer fires, so
  // the score must already be on the server before the clock runs out:
  // a single report sent at time-up arrives after the round is scored.
  useEffect(() => {
    if (pocketed > 0) send({ type: 'ball-pool-result', balls: pocketed });
  }, [pocketed, send]);

  // Submit when time runs out or all balls are pocketed.
  useEffect(() => {
    if (!sent && (t >= endsAt || pocketed >= 7)) {
      setSent(true);
      send({ type: 'ball-pool-result', balls: pocketed });
    }
  }, [t, endsAt, pocketed, sent, send]);

  const canvasPos = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * POOL_W,
      y: ((e.clientY - rect.top) / rect.height) * POOL_H,
    };
  };
  const onDown = (e: React.PointerEvent) => {
    if (shooting || sent) return;
    const cue = ballsRef.current.find((b) => b.cue && !b.pocketed);
    if (!cue) return;
    const p = canvasPos(e);
    aimRef.current = { angle: Math.atan2(p.y - cue.y, p.x - cue.x), power: 4 };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!aimRef.current || shooting) return;
    const cue = ballsRef.current.find((b) => b.cue && !b.pocketed);
    if (!cue) return;
    const p = canvasPos(e);
    const dist = Math.hypot(p.x - cue.x, p.y - cue.y);
    aimRef.current = { angle: Math.atan2(p.y - cue.y, p.x - cue.x), power: Math.min(14, 2 + dist / 12) };
  };
  const onUp = () => {
    if (!aimRef.current || shooting) return;
    const cue = ballsRef.current.find((b) => b.cue && !b.pocketed);
    if (!cue) return;
    cue.vx = Math.cos(aimRef.current.angle) * aimRef.current.power;
    cue.vy = Math.sin(aimRef.current.angle) * aimRef.current.power;
    aimRef.current = null;
  };

  return (
    <GameShell title="Ball Pool" pays="coins" endsAt={endsAt}>
      <p className="text-sm text-white/80">Drag on the table to aim, release to shoot. Pocket the coloured balls. {pocketed} of 7 pocketed.</p>
      <canvas ref={canvasRef} width={POOL_W} height={POOL_H}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
        className="mt-3 w-full touch-none rounded-3xl border-4 border-[#d4a017] shadow-[0_6px_0_rgba(0,0,0,0.35)]" />
      <button disabled={sent} onClick={() => { setSent(true); send({ type: 'ball-pool-result', balls: pocketed }); }}
        className="mt-3 w-full rounded-2xl bg-amber-400 py-2.5 font-black text-[#3a2b00] disabled:opacity-50 active:scale-95">
        {sent ? 'Score sent. Well played.' : 'Finish and send my score'}
      </button>
    </GameShell>
  );
}

// ---- Naija Ludo (simplified race) ----
function LudoGame({ priv, send, endsAt }: GameProps) {
  if (!priv || priv.game !== 'ludo') return null;
  const stars = [7, 14, 21];
  const squares = Array.from({ length: 30 }, (_, i) => i + 1);
  return (
    <GameShell title="Naija Ludo" pays="bricks" endsAt={endsAt}>
      <p className="text-sm text-white/80">Roll the die and race your token home. Land on a star for a boost. First home wins the round.</p>
      <div className="mt-3 flex items-center justify-between">
        <div className="text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-black/20 bg-white text-4xl font-black text-black shadow-[0_4px_0_rgba(0,0,0,0.35)]">
            {priv.lastRoll ?? '🎲'}
          </div>
          <p className="mt-1 text-xs font-bold">Last roll</p>
        </div>
        <button disabled={priv.finished}
          onClick={() => send({ type: 'ludo-roll' })}
          className="rounded-2xl border-2 border-[#8a6d1b] bg-amber-400 px-6 py-3.5 text-lg font-black text-[#3a2b00] shadow-[0_4px_0_rgba(0,0,0,0.4)] disabled:opacity-50 active:translate-y-0.5 active:shadow-none">
          🎲 Roll the die
        </button>
        <div className="text-center">
          <div className="text-2xl font-black">{priv.position} / 30</div>
          <p className="text-xs font-bold">{priv.finished ? 'Finished!' : 'squares'}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-6 gap-1.5">
        {squares.map((n) => (
          <div key={n} className={`flex aspect-square items-center justify-center rounded-lg text-sm font-black ${
            n === priv.position ? 'bg-amber-400 text-[#3a2b00] scale-110' :
            n < priv.position ? 'bg-emerald-500/60 text-white' :
            stars.includes(n) ? 'bg-white/25 text-amber-300' : 'bg-white/10 text-white/80'
          }`}>
            {stars.includes(n) && n !== priv.position ? '★' : n}
          </div>
        ))}
      </div>
      {priv.finished && <p className="mt-3 text-center font-bold text-amber-200">You finished the race! The others are still rolling.</p>}
    </GameShell>
  );
}

// ---- Naija Whot ----
function WhotGame({ priv, send, endsAt }: GameProps) {
  if (!priv || priv.game !== 'whot') return null;
  const [callFor, setCallFor] = useState<string | null>(null);
  const play = (cardId: string, callShape?: string) => {
    send({ type: 'whot-play', cardId, callShape });
    setCallFor(null);
  };
  return (
    <GameShell title="Naija Whot" pays="coins" endsAt={endsAt}>
      <p className="text-sm text-white/80">Match the top card by number or shape. Shed your whole hand first to win. 1 Hold On, 2 Pick Two, 5 Pick Three, 8 Suspension, 14 General Market, 20 Whot.</p>
      <div className="mt-3 flex items-center justify-center gap-3">
        <div className="text-center">
          <div className="flex h-24 w-16 items-center justify-center rounded-2xl border-2 border-black/20 bg-white text-3xl font-black text-black shadow-[0_4px_0_rgba(0,0,0,0.35)]">
            <span>{WHOT_SHAPE_ICONS[priv.topCard.shape]} {priv.topCard.num}</span>
          </div>
          <p className="mt-1 text-xs font-bold">Top card</p>
        </div>
        <div className="text-center">
          <div className="flex h-24 w-16 items-center justify-center rounded-2xl border-2 border-black/20 bg-[#7a4a21] text-3xl font-black text-white shadow-[0_4px_0_rgba(0,0,0,0.35)]">
            🂠
          </div>
          <p className="mt-1 text-xs font-bold">{priv.marketCount} in market</p>
        </div>
        <button disabled={!priv.canPlay} onClick={() => send({ type: 'whot-draw' })}
          className="rounded-2xl border-2 border-[#8a6d1b] bg-amber-400 px-4 py-3 font-black text-[#3a2b00] shadow-[0_4px_0_rgba(0,0,0,0.4)] disabled:opacity-50 active:translate-y-0.5 active:shadow-none">
          Draw a card
        </button>
      </div>
      {!priv.canPlay && <p className="mt-2 text-center text-sm font-bold text-amber-200">Suspended. Wait a moment.</p>}
      {callFor && (
        <div className="mt-3 rounded-2xl bg-black/30 p-3 text-center">
          <p className="text-sm font-bold">Call a shape for your Whot card:</p>
          <div className="mt-2 flex justify-center gap-2">
            {['circle', 'triangle', 'cross', 'square', 'star'].map((s) => (
              <button key={s} onClick={() => play(callFor, s)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-2xl text-black active:scale-95">
                {WHOT_SHAPE_ICONS[s]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {priv.hand.map((c) => (
          <button key={c.id} disabled={!priv.canPlay}
            onClick={() => (c.num === 20 ? setCallFor(c.id) : play(c.id))}
            className="flex h-24 w-16 flex-col items-center justify-center rounded-2xl border-2 border-black/20 bg-white font-black text-black shadow-[0_4px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none disabled:opacity-60">
            <span className="text-3xl">{WHOT_SHAPE_ICONS[c.shape]}</span>
            <span className="text-lg">{c.num}</span>
          </button>
        ))}
        {priv.hand.length === 0 && <p className="w-full text-center font-bold text-amber-200">Hand empty. You shed them all!</p>}
      </div>
    </GameShell>
  );
}

// ---- Scrabble ----
function ScrabbleGame({ priv, send, endsAt }: GameProps) {
  if (!priv || priv.game !== 'scrabble') return null;
  const [word, setWord] = useState('');
  const total = priv.words.reduce((s, w) => s + w.points, 0);
  return (
    <GameShell title="Scrabble" pays="bricks" endsAt={endsAt}>
      <p className="text-sm text-white/80">Make as many valid words as you can from your 7 tiles. Points by word length.</p>
      <div className="mt-3 flex justify-center gap-1.5">
        {priv.tiles.map((t, i) => (
          <span key={i} className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-black/20 bg-[#fdf8ec] text-2xl font-black text-[#0b3d2e] shadow-[0_4px_0_rgba(0,0,0,0.35)]">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input value={word} maxLength={7}
          onChange={(e) => setWord(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
          placeholder="Type a word"
          className="min-w-0 flex-1 rounded-xl bg-white/90 px-3 py-2.5 font-bold uppercase text-black" />
        <button onClick={() => { if (word) { send({ type: 'scrabble-word', word }); setWord(''); } }}
          className="rounded-xl bg-amber-400 px-4 py-2.5 font-black text-[#3a2b00] active:scale-95">
          Play word
        </button>
      </div>
      <div className="mt-3">
        <p className="text-sm font-bold">Your words: {total} points</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {priv.words.map((w, i) => (
            <span key={i} className="rounded-full bg-emerald-500/40 px-2.5 py-1 text-sm font-bold">
              {w.word} · {w.points}
            </span>
          ))}
          {priv.words.length === 0 && <span className="text-sm text-white/70">No words yet.</span>}
        </div>
      </div>
    </GameShell>
  );
}

// ---- Ayo (simplified mancala race) ----
function AyoGame({ priv, send, endsAt }: GameProps) {
  if (!priv || priv.game !== 'ayo') return null;
  const topRow = [11, 10, 9, 8, 7, 6];
  const bottomRow = [0, 1, 2, 3, 4, 5];
  const pitBtn = (i: number) => (
    <button key={i} disabled={priv.pits[i] === 0}
      onClick={() => send({ type: 'ayo-move', pit: i })}
      className="flex aspect-square flex-col items-center justify-center rounded-3xl border-2 border-black/20 bg-[#7a4a21] font-black text-white shadow-[0_4px_0_rgba(0,0,0,0.35)] disabled:opacity-50 active:translate-y-0.5 active:shadow-none">
      <span className="text-xl leading-none">{priv.pits[i]}</span>
      <span className="text-[11px] font-bold">{'●'.repeat(Math.min(priv.pits[i], 4))}</span>
    </button>
  );
  return (
    <GameShell title="Ayo" pays="coins" endsAt={endsAt}>
      <p className="text-sm text-white/80">Sow your seeds around the board. Last seed in an empty pit on your side captures the opposite pit. Most seeds in your store wins.</p>
      <div className="mt-3 flex items-center gap-2">
        <div className="flex-1 space-y-2">
          <div className="grid grid-cols-6 gap-1.5">{topRow.map(pitBtn)}</div>
          <div className="grid grid-cols-6 gap-1.5">{bottomRow.map(pitBtn)}</div>
        </div>
        <div className="flex w-16 flex-col items-center rounded-2xl bg-amber-400/90 px-2 py-4 text-center">
          <span className="text-[10px] font-black uppercase text-[#3a2b00]">Store</span>
          <span className="text-3xl font-black text-[#3a2b00]">{priv.store}</span>
        </div>
      </div>
      <p className="mt-3 text-center text-sm font-bold text-amber-200">Tap a pit to sow its seeds.</p>
    </GameShell>
  );
}
