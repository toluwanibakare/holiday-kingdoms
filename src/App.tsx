// Holiday Kingdoms app root.
// Snowy theme with a day and night cycle: the scene starts in snowy daylight and
// shifts to snowy night as the rounds go on, windows light up and stars come out.
import { useEffect, useMemo, useRef } from 'react';
import { useGameSocket } from './client/ws';
import { playSfx, unlockAudio } from './client/audio';
import { Confetti, GiftBagModal, Snowfall, SoundToggle, Stars } from './client/ui';
import { BuildScreen, EarnScreen, EndScreen, HomeScreen, LobbyScreen } from './client/screens';

function lerp(a: number, b: number, t: number) {
  return Math.round(a + (b - a) * t);
}
function mixColor(c1: [number, number, number], c2: [number, number, number], t: number): string {
  return `rgb(${lerp(c1[0], c2[0], t)}, ${lerp(c1[1], c2[1], t)}, ${lerp(c1[2], c2[2], t)})`;
}

export default function App() {
  const sock = useGameSocket();
  const { room, youId, giftBag, error } = sock;

  // Day and night cycle: round 0 is daylight, round 5 is full night.
  const darkness = room ? Math.min(1, room.round / 5) : 0;
  const bg = useMemo(() => {
    const top = mixColor([111, 183, 221], [10, 17, 40], darkness);
    const bottom = mixColor([223, 243, 251], [30, 42, 74], darkness);
    return `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;
  }, [darkness]);

  const you = room?.players.find((p) => p.id === youId);

  // Browsers block audio until a user gesture. Unlock on the first tap or key
  // press so the looping tune (and jingles) can start.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // A little chime when a new earn round begins.
  const lastRound = useRef(-1);
  useEffect(() => {
    if (room?.phase === 'earn' && room.round != null && room.round !== lastRound.current) {
      lastRound.current = room.round;
      playSfx('round');
    }
  }, [room?.phase, room?.round]);

  // A soft error tone when something goes wrong.
  useEffect(() => {
    if (error) playSfx('error');
  }, [error]);

  return (
    <div className="min-h-full transition-colors duration-1000" style={{ background: bg }}>
      <Snowfall />
      <Stars darkness={darkness} />
      {room?.phase === 'ended' && <Confetti />}

      {/* Top bar once inside a room */}
      {room && (
        <header className="relative z-10 flex items-center justify-between px-4 pt-3 text-white">
          <span className="font-black tracking-wide">🎄 Holiday Kingdoms</span>
          <div className="flex items-center gap-2">
            <SoundToggle />
            <span className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">Room {room.code}</span>
          </div>
        </header>
      )}

      {/* Error toast */}
      {error && (
        <div className="fixed left-1/2 top-3 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl bg-[#c0392b] px-4 py-3 text-center font-bold text-white shadow-xl">
          {error}
          <button onClick={sock.clearError} className="ml-3 underline">Dismiss</button>
        </div>
      )}

      {giftBag && <GiftBagModal bag={giftBag} onClose={sock.dismissGiftBag} />}

      <main className="relative z-10">
        {!room && <HomeScreen send={sock.send} connected={sock.connected} />}
        {room && room.phase === 'lobby' && you && <LobbyScreen room={room} you={you} send={sock.send} />}
        {room && room.phase === 'earn' && <EarnScreen sock={sock} />}
        {room && room.phase === 'build' && <BuildScreen sock={sock} />}
        {room && room.phase === 'ended' && <EndScreen sock={sock} />}
      </main>

      {room && (
        <footer className="relative z-10 pb-4 pt-2 text-center text-xs text-white/60">
          Holiday Kingdoms · built for Netlify Unwrapped
        </footer>
      )}
    </div>
  );
}
