// Shared UI: snowfall canvas, stars, gift bag modal, kingdom card, leaderboard,
// rivals panel (duels, allies, gifts, freeze) and the duel overlay.
import { useEffect, useRef, useState } from 'react';
import type { ClientMsg, GiftBag, PlayerPublic, PowerKind, RoomPublic } from '../shared/types';
import { BUILDINGS, duelBonusFor, POWER_DESCS, POWER_ICONS, POWER_NAMES } from '../shared/types';
import { playSfx, useAudio } from './audio';
import { CoinCounter, CoinFlyBurst, SparkleBurst } from './effects';
import { useNow } from './ws';

// ---- Sound on/off toggle. Melody loops in the background, user can mute it. ----
export function SoundToggle({ className = '' }: { className?: string }) {
  const { muted, toggleMute } = useAudio();
  return (
    <button
      onClick={toggleMute}
      aria-pressed={muted}
      aria-label={muted ? 'Unmute sound' : 'Mute sound'}
      title={muted ? 'Sound off' : 'Sound on'}
      className={`inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-sm font-bold text-white backdrop-blur-sm active:scale-95 ${className}`}>
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
      <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
    </button>
  );
}

// ---- Lightweight canvas snowfall. About 60 flakes, cheap on phones.
// Wind (0 to 1) blows the flakes sideways with gusts; it picks up at night. ----
export function Snowfall({ density = 60, wind = 0 }: { density?: number; wind?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let w = 0, h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const flakes = Array.from({ length: density }, () => ({
      x: Math.random(), y: Math.random(),
      r: 1 + Math.random() * 2.5,
      speed: 0.0004 + Math.random() * 0.001,
      drift: (Math.random() - 0.5) * 0.0004,
      phase: Math.random() * Math.PI * 2,
    }));
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const t = Date.now() / 1000;
      // Wind gusts rise and fall slowly, so the snow drifts in waves.
      const gust = wind * (0.5 + 0.5 * Math.sin(t * 0.35));
      for (const f of flakes) {
        f.y += f.speed;
        f.x += f.drift + gust * 0.0011 + Math.sin(t + f.phase) * (0.0002 + wind * 0.0005);
        if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); }
        if (f.x > 1.05) f.x = -0.05;
        if (f.x < -0.05) f.x = 1.05;
        ctx.beginPath();
        ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [density, wind]);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden="true" />;
}

// ---- Stars that fade in as the night falls. ----
export function Stars({ darkness }: { darkness: number }) {
  const stars = useRef(Array.from({ length: 40 }, (_, i) => ({
    left: (i * 37.7 + 11) % 100,
    top: (i * 23.3 + 5) % 55,
    size: 1 + (i % 3),
    delay: (i % 7) * 0.35,
  })));
  return (
    <div className="pointer-events-none fixed inset-0 transition-opacity duration-1000" style={{ opacity: darkness }} aria-hidden="true">
      {stars.current.map((s, i) => (
        <span key={i} className="animate-twinkle absolute rounded-full bg-white"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }} />
      ))}
    </div>
  );
}

export function Confetti({ count = 36 }: { count?: number }) {
  const colors = ['#d4a017', '#c0392b', '#1e7d46', '#ffffff', '#2e6fb0'];
  const pieces = useRef(Array.from({ length: count }, (_, i) => ({
    left: (i * 29.3) % 100,
    delay: (i % 12) * 0.35,
    dur: 3 + (i % 5) * 0.7,
    color: colors[i % colors.length],
    size: 6 + (i % 3) * 4,
  })));
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {pieces.current.map((p, i) => (
        <span key={i} className="confetti-piece" style={{
          left: `${p.left}%`, background: p.color, width: p.size, height: p.size * 0.6,
          animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
        }} />
      ))}
    </div>
  );
}

export function Countdown({ endsAt, label }: { endsAt: number; label?: string }) {
  const t = useNow(250);
  const left = Math.max(0, Math.ceil((endsAt - t) / 1000));
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-3 py-1 text-sm font-bold text-white">
      ⏱ {label ? `${label} ` : ''}{left}s
    </span>
  );
}

// ---- Santa gift bag modal ----
export function GiftBagModal({ bag, onClose }: { bag: GiftBag; onClose: () => void }) {
  const [opened, setOpened] = useState(false);
  const lines: string[] = [];
  if (bag.coins > 0) lines.push(`${bag.coins} gold coins`);
  if (bag.bricks > 0) lines.push(`${bag.bricks} bricks`);
  if (bag.power) lines.push(`a ${POWER_NAMES[bag.power]} power`);
  const what = lines.length > 0 ? lines.join(' and ') : 'a little holiday cheer';
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="animate-fade-in-up pointer-events-auto relative w-full max-w-sm rounded-3xl bg-[#fdf8ec] p-6 text-center shadow-2xl">
        <div className="animate-bag-pop relative text-7xl">
          {opened ? '🎁' : '🎅'}
          {opened && (bag.coins > 0 || bag.bricks > 0) && (
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <CoinFlyBurst coins={bag.coins} bricks={bag.bricks} />
            </span>
          )}
          {opened && <SparkleBurst count={8} />}
        </div>
        <h2 className="mt-2 text-2xl font-black text-[#0b3d2e]">Santa brought a gift bag</h2>
        <p className="mt-1 text-sm text-[#5b6b62]">{bag.reason}</p>
        {!opened ? (
          <button onClick={() => {
            setOpened(true);
            playSfx('gift');
            if (bag.coins > 0) playSfx('coin');
          }}
            className="mt-5 w-full rounded-2xl bg-[#c0392b] py-3 text-lg font-bold text-white shadow-lg active:scale-95">
            Open the bag
          </button>
        ) : (
          <div className="animate-fade-in-up mt-4">
            <p className="text-lg font-bold text-[#0b3d2e]">Santa brought you {what}.</p>
            {bag.power && (
              <p className="mt-2 rounded-2xl bg-[#d4a017]/20 px-3 py-2 text-sm font-semibold text-[#7a5b00]">
                {POWER_ICONS[bag.power]} {POWER_NAMES[bag.power]}: {POWER_DESCS[bag.power]}
              </p>
            )}
            <button onClick={onClose}
              className="mt-5 w-full rounded-2xl bg-[#0b3d2e] py-3 text-lg font-bold text-white shadow-lg active:scale-95">
              Thank you, Santa
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- Level up modal: a new level, its benefits, and a celebration ----
export function LevelUpModal({ levelUp, onClose }: { levelUp: { level: number; benefits: string[] }; onClose: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[55] flex items-center justify-center p-4">
      <div className="animate-fade-in-up pointer-events-auto relative w-full max-w-sm rounded-3xl bg-[#fdf8ec] p-6 text-center shadow-2xl">
        <div className="animate-bag-pop relative text-7xl">
          👑
          <SparkleBurst count={10} />
        </div>
        <h2 className="mt-2 text-2xl font-black text-[#0b3d2e]">Level {levelUp.level} reached!</h2>
        <p className="mt-1 text-sm text-[#5b6b62]">Your kingdom grows stronger.</p>
        <ul className="mt-4 space-y-1.5 text-left">
          {levelUp.benefits.map((b) => (
            <li key={b} className="rounded-2xl bg-[#d4a017]/20 px-3 py-2 text-sm font-semibold text-[#7a5b00]">
              ✨ {b}
            </li>
          ))}
        </ul>
        <button onClick={onClose}
          className="mt-5 w-full rounded-2xl bg-[#0b3d2e] py-3 text-lg font-bold text-white shadow-lg active:scale-95">
          Keep building
        </button>
      </div>
    </div>
  );
}

// ---- Kingdom card ----
export function KingdomCard({ player, isYou, darkness, onUsePower, freezeMode, onFreezePick }:
  {
    player: PlayerPublic; isYou: boolean; darkness: number;
    onUsePower?: (power: PowerKind) => void;
    freezeMode?: boolean; onFreezePick?: (id: string) => void;
  }) {
  const windowGlow = darkness > 0.3;
  return (
    <div className="rounded-3xl border-2 border-white/20 bg-white/10 p-3 text-white backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl text-2xl"
          style={{ background: player.color }}>{player.emblem}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold leading-tight">
            {player.name} {isYou && <span className="text-xs text-amber-300">(you)</span>}
            {player.isHost && <span className="ml-1 text-xs">👑</span>}
          </div>
          <div className="text-xs text-white/80">
            {player.kingdomPoints} kingdom points
            {player.allyId && <span className="ml-1 rounded-full bg-pink-500/60 px-1.5 py-0.5 text-[10px]">🤝 allied</span>}
            {player.frozenUntilRound > 0 && <span className="ml-1 rounded-full bg-sky-500/60 px-1.5 py-0.5 text-[10px]">❄️ frozen</span>}
          </div>
          {/* Level, XP and kingdom strength: the level shows how strong the kingdom is. */}
          <div className="mt-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-amber-300">⭐ Level {player.level}</span>
              <span className="text-white/80">⚔️ {player.attack} 🛡️ {player.defense} · Strength {player.strength}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-500"
                style={{ width: `${player.xpToNext > 0 ? Math.min(100, (player.xp / (player.xp + player.xpToNext)) * 100) : 100}%` }}
              />
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-white/60">
              {player.xpToNext > 0 ? `${player.xpToNext} XP to level ${player.level + 1}` : 'Max level reached'}
            </div>
          </div>
        </div>
        <div className="text-right text-sm font-bold leading-tight">
          <div><CoinCounter value={player.coins} /></div>
          <div>🧱 {player.bricks}</div>
        </div>
      </div>

      {/* Little kingdom skyline: one window per building, lit up at night.
          The chip re-pops (keyed on its count) when a new building lands. */}
      <div className="mt-2 flex flex-wrap gap-1">
        {BUILDINGS.map((b) => {
          const count = player.buildings[b.id] || 0;
          if (count === 0) return null;
          return (
            <span key={`${b.id}-${count}`} title={`${b.name} x${count}`} className="animate-build-pop flex items-center gap-0.5 rounded-full bg-black/25 px-2 py-0.5 text-xs">
              {b.icon} x{count}
              <span className={`ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-300 transition-opacity duration-1000 ${windowGlow ? 'opacity-100' : 'opacity-0'}`} />
            </span>
          );
        })}
        {Object.keys(player.buildings).length === 0 && (
          <span className="text-xs text-white/70">No buildings yet. Santa believes in you.</span>
        )}
      </div>

      {/* Powers armory */}
      {player.powers.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {player.powers.map((pw, i) => (
            <button key={`${pw}-${i}`} disabled={!isYou || !onUsePower}
              onClick={() => onUsePower?.(pw)}
              title={POWER_DESCS[pw]}
              className="rounded-full bg-amber-400/90 px-2 py-0.5 text-xs font-bold text-[#3a2b00] disabled:opacity-90 active:scale-95">
              {POWER_ICONS[pw]} {POWER_NAMES[pw]}
            </button>
          ))}
          {isYou && player.powers.includes('freeze') && freezeMode && (
            <span className="w-full text-xs text-amber-200">Tap a rival below to freeze them.</span>
          )}
        </div>
      )}
      <div className="mt-1 text-xs text-white/70">
        🏆 {player.duelWins} duel {player.duelWins === 1 ? 'win' : 'wins'}
        {player.doubleCoinsArmed && <span className="ml-2 text-amber-300">🪙 Double Coins armed</span>}
      </div>
    </div>
  );
}

// ---- Live leaderboard ----
// Players arrive pre-sorted by kingdom points. When a row moves up or down
// the list it slides into its new spot with a gold (up) or red (down) flash.
export function Leaderboard({ players, youId }: { players: PlayerPublic[]; youId: string | null }) {
  const prevOrder = useRef<Record<string, number>>({});
  const [moves, setMoves] = useState<Record<string, 'up' | 'down'>>({});
  useEffect(() => {
    const next: Record<string, 'up' | 'down'> = {};
    players.forEach((p, i) => {
      const prev = prevOrder.current[p.id];
      if (prev !== undefined && prev !== i) next[p.id] = i < prev ? 'up' : 'down';
    });
    prevOrder.current = Object.fromEntries(players.map((p, i) => [p.id, i]));
    if (Object.keys(next).length > 0) {
      setMoves(next);
      const t = setTimeout(() => setMoves({}), 1200);
      return () => clearTimeout(t);
    }
  }, [players]);
  return (
    <div className="rounded-3xl border-2 border-white/20 bg-white/10 p-3 text-white backdrop-blur-sm">
      <h3 className="text-sm font-black uppercase tracking-wide text-amber-300">Leaderboard</h3>
      <ol className="mt-2 space-y-1">
        {players.map((p, i) => (
          <li key={p.id} className={`flex items-center gap-2 rounded-2xl px-2 py-1 ${
            moves[p.id] === 'up' ? 'animate-rank-up' : moves[p.id] === 'down' ? 'animate-rank-down' : ''
          } ${p.id === youId ? 'bg-amber-400/25' : 'bg-black/15'}`}>
            <span className="w-5 text-center font-black">{i + 1}</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl text-lg" style={{ background: p.color }}>{p.emblem}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-bold">
              {p.name} {p.allyId && '🤝'}
            </span>
            <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px] font-black text-amber-200">Lv {p.level}</span>
            {moves[p.id] === 'up' && <span className="text-xs font-black text-emerald-300" title="Moved up">▲</span>}
            {moves[p.id] === 'down' && <span className="text-xs font-black text-red-300" title="Moved down">▼</span>}
            <span className="text-sm font-black">{p.kingdomPoints}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---- Kingdom scouting: stats and readiness before an attack ----
// The attacker sees the same numbers the server will use: attack, defense,
// coins, bricks, buildings, and the military stance. The forecast line says
// plainly what edge, if any, the duel will start with.
function ScoutPanel({ you, rival, canChallenge, onChallenge }: {
  you: PlayerPublic;
  rival: PlayerPublic;
  canChallenge: boolean;
  onChallenge: () => void;
}) {
  // Attack and defense are the server's shared strength numbers, so the
  // panel shows exactly what the server will use in the duel.
  const attack = rival.attack;
  const defense = rival.defense;
  const myAttack = you.attack;
  const bonus = duelBonusFor(you, rival);
  const buildingsOwned = BUILDINGS.filter((b) => (rival.buildings[b.id] || 0) > 0);
  return (
    <div className="mt-2 rounded-2xl border border-amber-300/50 bg-black/35 p-3 text-white">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-black">🔍 Scouting {rival.name}</span>
        <span className="flex items-center gap-1">
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-black text-white">⭐ Lv {rival.level}</span>
          {rival.militaryReady ? (
            <span className="rounded-full bg-emerald-500/25 px-2 py-0.5 text-[11px] font-black text-emerald-300">🛡️ War Ready</span>
          ) : (
            <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[11px] font-black text-amber-300">😴 At Peace, guard down</span>
          )}
        </span>
      </div>
      <p className="mt-1 text-xs leading-snug text-white/85">
        {rival.militaryReady
          ? 'Their military is set for war. They fight at full strength and are much harder to beat.'
          : 'They have not set their military for war. Their guard is down, so a surprise attack can win even against a stronger kingdom.'}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-xs">
        <div className="rounded-xl bg-black/30 px-1 py-1.5">
          <div className="text-[10px] font-bold uppercase text-amber-300/80">Attack</div>
          <div className="text-base font-black">⚔️ {attack}</div>
        </div>
        <div className="rounded-xl bg-black/30 px-1 py-1.5">
          <div className="text-[10px] font-bold uppercase text-emerald-300/80">Defense</div>
          <div className="text-base font-black">🛡️ {defense}</div>
        </div>
        <div className="rounded-xl bg-black/30 px-1 py-1.5">
          <div className="text-[10px] font-bold uppercase text-white/70">Points</div>
          <div className="text-base font-black">👑 {rival.kingdomPoints}</div>
        </div>
        <div className="rounded-xl bg-black/30 px-1 py-1.5">
          <div className="text-[10px] font-bold uppercase text-white/70">Coins</div>
          <div className="font-black">🪙 {rival.coins}</div>
        </div>
        <div className="rounded-xl bg-black/30 px-1 py-1.5">
          <div className="text-[10px] font-bold uppercase text-white/70">Bricks</div>
          <div className="font-black">🧱 {rival.bricks}</div>
        </div>
        <div className="rounded-xl bg-black/30 px-1 py-1.5">
          <div className="text-[10px] font-bold uppercase text-white/70">Duel wins</div>
          <div className="font-black">🏆 {rival.duelWins}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {buildingsOwned.length === 0 && <span className="text-xs text-white/70">No buildings yet.</span>}
        {buildingsOwned.map((b) => (
          <span key={b.id} className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold">
            {b.icon} {b.name} x{rival.buildings[b.id]}
          </span>
        ))}
      </div>
      <div className="mt-2 rounded-xl bg-amber-400/15 px-2.5 py-2 text-xs font-bold text-amber-200">
        {bonus?.reason === 'surprise'
          ? `If you attack now: surprise attack. Their guard is down, so you start one point up. Your attack ${myAttack} meets their defense ${defense}.`
          : bonus?.reason === 'war-footing'
            ? `If you attack now: they are war ready and their defense ${defense} holds your attack ${myAttack}, so they start one point up.`
            : `If you attack now: even fight. Your attack ${myAttack} beats their defense ${defense}, so no one starts ahead.`}
      </div>
      <p className="mt-1.5 text-[10px] leading-snug text-white/55">
        Attack grows with level and duel wins. Defense grows with level, towers, trees, and 20 more when the military is set for war.
      </p>
      <button onClick={onChallenge} disabled={!canChallenge}
        className="mt-2 w-full rounded-2xl bg-[#c0392b] py-2 text-sm font-black text-white active:scale-95 disabled:opacity-40">
        ⚔️ Attack {rival.name} now
      </button>
    </div>
  );
}

// ---- Rivals panel: duel, ally, gift, freeze ----
export function RivalsPanel({ room, you, send }: { room: RoomPublic; you: PlayerPublic; send: (m: ClientMsg) => void }) {
  const [giftFor, setGiftFor] = useState<string | null>(null);
  const [freezePick, setFreezePick] = useState(false);
  const [scoutFor, setScoutFor] = useState<string | null>(null);
  const rivals = room.players.filter((p) => p.id !== you.id);
  const ally = room.players.find((p) => p.id === you.allyId);
  const canDuel = room.phase !== 'lobby' && room.phase !== 'ended' && !(room.round <= 1 && room.phase === 'earn');
  const maxGift = Math.floor(you.coins * 0.1);

  return (
    <div className="rounded-3xl border-2 border-white/20 bg-white/10 p-3 text-white backdrop-blur-sm">
      <h3 className="text-sm font-black uppercase tracking-wide text-amber-300">Rivals and allies</h3>
      {/* Your own military stance. War ready adds 20 defense; at peace your
          guard is down and a surprise attack starts one point up on you. */}
      <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm">
        <span className="font-bold">
          Your military: {you.militaryReady ? '🛡️ War Ready' : '😴 At Peace'}
          <span className="ml-2 text-xs text-white/70">Attack {you.attack} · Defense {you.defense}</span>
        </span>
        <button
          onClick={() => send({ type: 'set-military-ready', ready: !you.militaryReady })}
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black active:scale-95 ${you.militaryReady ? 'bg-white/15 text-white' : 'bg-emerald-600 text-white'}`}>
          {you.militaryReady ? 'Stand down' : 'Set for war'}
        </button>
      </div>
      {ally && (
        <div className="mt-2 flex items-center justify-between rounded-2xl bg-pink-500/25 px-3 py-2 text-sm">
          <span>🤝 Allied with <b>{ally.name}</b></span>
          <button onClick={() => send({ type: 'ally-break' })} className="rounded-full bg-black/30 px-2 py-0.5 text-xs font-bold">Break up</button>
        </div>
      )}
      <div className="mt-2 space-y-2">
        {rivals.map((r) => {
          const isAlly = r.id === you.allyId;
          const frozen = room.round <= r.frozenUntilRound && r.frozenUntilRound > 0;
          const cooldown = Date.now() < r.duelCooldownUntil;
          return (
            <div key={r.id} className="rounded-2xl bg-black/20 p-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl text-lg" style={{ background: r.color }}>{r.emblem}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold">
                  {r.name} {frozen && '❄️'} {!r.connected && '(away)'}
                </span>
                <span className="text-xs font-bold">{r.kingdomPoints} pts</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                <button disabled={!canDuel || isAlly || frozen || cooldown || !r.connected || !!room.duel}
                  onClick={() => send({ type: 'duel-challenge', targetId: r.id })}
                  className="rounded-full bg-[#c0392b] px-2.5 py-1 text-xs font-bold disabled:opacity-40 active:scale-95">
                  ⚔️ Duel
                </button>
                <button onClick={() => setScoutFor(scoutFor === r.id ? null : r.id)}
                  className="rounded-full bg-amber-500 px-2.5 py-1 text-xs font-bold text-[#3a2b00] active:scale-95">
                  🔍 Scout
                </button>
                {!you.allyId && !isAlly && (
                  <button disabled={!r.connected}
                    onClick={() => send({ type: 'ally-invite', targetId: r.id })}
                    className="rounded-full bg-pink-600 px-2.5 py-1 text-xs font-bold disabled:opacity-40 active:scale-95">
                    🤝 Ally
                  </button>
                )}
                {isAlly && (
                  <button disabled={maxGift <= 0 || you.giftedThisRound}
                    onClick={() => setGiftFor(giftFor === r.id ? null : r.id)}
                    className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold disabled:opacity-40 active:scale-95">
                    🎁 Gift
                  </button>
                )}
                {freezePick && you.powers.includes('freeze') && (
                  <button onClick={() => { send({ type: 'use-power', power: 'freeze', targetId: r.id }); setFreezePick(false); }}
                    className="rounded-full bg-sky-600 px-2.5 py-1 text-xs font-bold active:scale-95">
                    ❄️ Freeze them
                  </button>
                )}
              </div>
              {scoutFor === r.id && (
                <ScoutPanel you={you} rival={r}
                  canChallenge={canDuel && !isAlly && !frozen && !cooldown && r.connected && !room.duel}
                  onChallenge={() => { setScoutFor(null); send({ type: 'duel-challenge', targetId: r.id }); }} />
              )}
              {giftFor === r.id && isAlly && (
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span>Gift up to {maxGift} coins:</span>
                  <input type="number" min={1} max={maxGift} defaultValue={maxGift}
                    id={`gift-${r.id}`} className="w-16 rounded-lg bg-white/90 px-2 py-1 font-bold text-black" />
                  <button onClick={() => {
                    const el = document.getElementById(`gift-${r.id}`) as HTMLInputElement | null;
                    const amount = Math.min(maxGift, Math.max(1, Number(el?.value || 0)));
                    send({ type: 'ally-gift', amount });
                    setGiftFor(null);
                  }} className="rounded-full bg-emerald-600 px-2.5 py-1 font-bold">Send</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {you.powers.includes('freeze') && !freezePick && (
        <button onClick={() => setFreezePick(true)}
          className="mt-2 w-full rounded-2xl bg-sky-600 py-2 text-sm font-bold active:scale-95">
          ❄️ Use Freeze on a rival
        </button>
      )}
      {freezePick && (
        <button onClick={() => setFreezePick(false)} className="mt-2 w-full rounded-2xl bg-black/30 py-2 text-sm font-bold">
          Cancel freeze
        </button>
      )}
      {!canDuel && room.phase !== 'ended' && (
        <p className="mt-2 text-xs text-white/70">Duels open after the first round.</p>
      )}
    </div>
  );
}

// ---- Duel overlay: pending invite and active duel ----
export function DuelOverlay({ room, you, send }: { room: RoomPublic; you: PlayerPublic; send: (m: ClientMsg) => void }) {
  const t = useNow(250);
  const pending = room.pendingDuel;
  const duel = room.duel;
  const done = duel && duel.status === 'done' && (duel.challengerId === you.id || duel.targetId === you.id);
  const doneKey = done ? `${duel.id}:${duel.winnerId}` : null;
  useEffect(() => {
    if (done && duel) playSfx(duel.winnerId === you.id ? 'win' : 'lose');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey]);

  if (pending && pending.targetId === you.id) {
    const challenger = room.players.find((p) => p.id === pending.challengerId);
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="animate-duel-flash pointer-events-none absolute inset-0 bg-red-500/40" aria-hidden="true" />
        <div className="animate-duel-shake w-full max-w-sm rounded-3xl bg-[#fdf8ec] p-6 text-center shadow-2xl">
          <div className="text-6xl">⚔️</div>
          <h2 className="mt-2 text-2xl font-black text-[#0b3d2e]">{challenger?.name} challenged you to a duel</h2>
          <p className="mt-1 text-sm text-[#5b6b62]">Three quick trivia questions. The winner steals coins from the loser.</p>
          <div className="mt-5 flex gap-2">
            <button onClick={() => send({ type: 'duel-accept', duelId: pending.id })}
              className="flex-1 rounded-2xl bg-[#c0392b] py-3 font-bold text-white active:scale-95">Accept</button>
            <button onClick={() => send({ type: 'duel-decline', duelId: pending.id })}
              className="flex-1 rounded-2xl bg-black/10 py-3 font-bold text-[#0b3d2e] active:scale-95">Decline</button>
          </div>
          <p className="mt-3 text-xs text-[#5b6b62]">Invite expires in {Math.max(0, Math.ceil((pending.expiresAt - t) / 1000))}s</p>
        </div>
      </div>
    );
  }

  if (pending && pending.challengerId === you.id) {
    const target = room.players.find((p) => p.id === pending.targetId);
    return (
      <div className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-black/70 px-4 py-3 text-center text-sm font-bold text-white">
        Waiting for {target?.name} to answer your duel challenge...
      </div>
    );
  }

  if (duel && duel.status === 'active' && (duel.challengerId === you.id || duel.targetId === you.id)) {
    return <DuelPlay duel={duel} youId={you.id} send={send} />;
  }
  if (duel && duel.status === 'done' && (duel.challengerId === you.id || duel.targetId === you.id)) {
    const won = duel.winnerId === you.id;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        {!won && <div className="animate-duel-flash pointer-events-none absolute inset-0 bg-red-500/40" aria-hidden="true" />}
        <div className={`relative w-full max-w-sm rounded-3xl bg-[#fdf8ec] p-6 text-center shadow-2xl ${
          won ? 'animate-winner-zoom' : 'animate-duel-shake'
        }`}>
          {won && <SparkleBurst count={10} />}
          <div className="text-6xl">{won ? '🏆' : '💔'}</div>
          <h2 className="mt-2 text-2xl font-black text-[#0b3d2e]">{won ? 'You won the duel!' : 'You lost the duel'}</h2>
          <p className="mt-1 text-sm text-[#5b6b62]">
            {won ? `You stole ${duel.stolen} coins.` : `${duel.stolen} coins were stolen from you.`}
          </p>
          {duel.bonus && (
            <p className="mt-1 text-xs font-bold text-[#5b6b62]">
              {duel.bonus.reason === 'surprise'
                ? 'Surprise attack gave the challenger one bonus point.'
                : 'War footing gave the defender one bonus point.'}
            </p>
          )}
        </div>
      </div>
    );
  }
  return null;
}

function DuelPlay({ duel, youId, send }: { duel: NonNullable<RoomPublic['duel']>; youId: string; send: (m: ClientMsg) => void }) {
  const [answered, setAnswered] = useState<number | null>(null);
  const t = useNow(250);
  const q = duel.questions[duel.questionIndex];
  const left = Math.max(0, Math.ceil((duel.questionEndsAt - t) / 1000));
  useEffect(() => { setAnswered(null); }, [duel.questionIndex]);
  if (!q) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="animate-duel-shake w-full max-w-md rounded-3xl bg-[#fdf8ec] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-[#0b3d2e]">⚔️ Duel, question {duel.questionIndex + 1} of 3</h2>
          <span className="rounded-full bg-[#0b3d2e] px-3 py-1 text-sm font-bold text-white">{left}s</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10">
          <div className="h-full bg-[#c0392b] transition-all duration-200" style={{ width: `${(left / 10) * 100}%` }} />
        </div>
        {duel.bonus && (
          <p className="mt-2 rounded-xl bg-amber-400/25 px-3 py-2 text-center text-xs font-bold text-[#0b3d2e]">
            {duel.bonus.reason === 'surprise'
              ? `⚡ Surprise attack! Their guard was down, so ${duel.bonus.playerId === youId ? 'you start' : 'your rival starts'} one point up.`
              : `🛡️ War footing! Their defense held, so ${duel.bonus.playerId === youId ? 'you start' : 'your rival starts'} one point up.`}
          </p>
        )}
        <p className="mt-4 text-lg font-bold text-[#0b3d2e]">{q.q}</p>
        <div className="mt-4 space-y-2">
          {q.options.map((opt, i) => (
            <button key={i} disabled={answered !== null}
              onClick={() => { setAnswered(i); send({ type: 'duel-answer', q: duel.questionIndex, answer: i }); }}
              className={`w-full rounded-2xl border-2 px-4 py-3 text-left font-bold active:scale-95 ${
                answered === i ? 'border-[#0b3d2e] bg-[#0b3d2e] text-white' : 'border-black/10 bg-white text-[#0b3d2e]'
              }`}>
              {opt}
            </button>
          ))}
        </div>
        {answered !== null && <p className="mt-3 text-center text-sm font-bold text-[#5b6b62]">Answer locked in. Waiting for your rival...</p>}
      </div>
    </div>
  );
}
