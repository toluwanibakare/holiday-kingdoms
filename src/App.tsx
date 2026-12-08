// Holiday Kingdoms app root.
// Snowy theme with a day and night cycle: the scene starts in snowy daylight and
// shifts to snowy night as the rounds go on, windows light up and stars come out.
import { useEffect, useMemo, useRef } from 'react';
import { useGameSocket } from './client/ws';
import { hoHoHo, playSfx, unlockAudio } from './client/audio';
import { Confetti, GiftBagModal, LevelUpModal, Snowfall, SoundToggle, Stars } from './client/ui';
import { CoinCounter } from './client/effects';
import { BuildScreen, EarnScreen, EndScreen, HomeScreen, LobbyScreen } from './client/screens';

function lerp(a: number, b: number, t: number) {
  return Math.round(a + (b - a) * t);
}
function mixColor(c1: [number, number, number], c2: [number, number, number], t: number): string {
  return `rgb(${lerp(c1[0], c2[0], t)}, ${lerp(c1[1], c2[1], t)}, ${lerp(c1[2], c2[2], t)})`;
}

export default function App() {
  const sock = useGameSocket();
  const { room, youId, giftBag, levelUp, error, lastResult } = sock;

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

  // Santa laughs and coins chime whenever a gift bag arrives.
  useEffect(() => {
    if (!giftBag) return;
    hoHoHo();
    if (giftBag.coins > 0 || giftBag.bricks > 0) playSfx('coin');
  }, [giftBag]);

  // A fanfare when the kingdom levels up.
  useEffect(() => {
    if (!levelUp) return;
    playSfx('fanfare');
  }, [levelUp]);

  // Game start: Santa laughs as the first round begins.
  const prevPhase = useRef<string | null>(null);
  const prevRound = useRef(0);
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'earn' && room.round === 1
      && (prevPhase.current !== 'earn' || prevRound.current !== 1)) {
      hoHoHo();
    }
    prevPhase.current = room.phase;
    prevRound.current = room.round;
  }, [room]);

  // Round result: a win jingle when you win the round.
  const prevResult = useRef<typeof lastResult>(null);
  useEffect(() => {
    if (!lastResult || lastResult === prevResult.current) return;
    prevResult.current = lastResult;
    const mine = lastResult.results.find((r) => r.playerId === youId);
    if (mine?.winner) playSfx('win');
  }, [lastResult, youId]);

  // Coins gained outside a gift bag (a duel steal, an ally gift) chime too.
  // Gift bag coins are covered by the gift bag chime below, so they are
  // skipped here while the bag modal is up.
  const prevCoins = useRef<number | null>(null);
  const yourCoins = you?.coins;
  useEffect(() => {
    if (yourCoins === undefined) return;
    if (prevCoins.current === null) {
      prevCoins.current = yourCoins;
      return;
    }
    if (yourCoins > prevCoins.current && !giftBag) playSfx('coin');
    prevCoins.current = yourCoins;
  }, [yourCoins, giftBag]);

  // A new building on your village plays the build sound.
  const prevBuildings = useRef(0);
  const buildingCount = you ? Object.values(you.buildings).reduce((s, n) => s + n, 0) : 0;
  useEffect(() => {
    if (buildingCount > prevBuildings.current) playSfx('build');
    prevBuildings.current = buildingCount;
  }, [buildingCount]);

  // A duel challenge sounds the horn.
  const prevPendingDuel = useRef<string | null>(null);
  useEffect(() => {
    const pd = room?.pendingDuel;
    if (pd && pd.id !== prevPendingDuel.current
      && (pd.challengerId === youId || pd.targetId === youId)) {
      playSfx('horn');
    }
    prevPendingDuel.current = pd ? pd.id : null;
  }, [room, youId]);

  // A gift bag or level-up card must never cover a timed round: if one is
  // still open when a new round starts (or the game ends), close it. The
  // gift itself was already credited when it arrived, so closing the card
  // loses nothing.
  const prevModalPhase = useRef(room?.phase);
  useEffect(() => {
    const phase = room?.phase;
    if (phase !== prevModalPhase.current) {
      prevModalPhase.current = phase;
      if (phase === 'earn' || phase === 'ended') {
        sock.dismissGiftBag();
        sock.dismissLevelUp();
      }
    }
  }, [room?.phase]);

  // Crowning: a victory fanfare on the end screen.
  const prevEndPhase = useRef(false);
  useEffect(() => {
    const ended = room?.phase === 'ended';
    if (ended && !prevEndPhase.current) playSfx('fanfare');
    prevEndPhase.current = !!ended;
  }, [room?.phase]);

  return (
    <div className="min-h-full transition-colors duration-1000" style={{ background: bg }}>
      {/* Night tint fading in over the day sky, so the day to night shift is
          a smooth crossfade instead of a jump. */}
      <div className="pointer-events-none fixed inset-0 transition-opacity duration-1000"
        style={{ opacity: darkness * 0.55, background: 'linear-gradient(180deg, #050914 0%, #0a1230 100%)' }}
        aria-hidden="true" />
      {/* Snowfall gets heavier and windier as night falls. */}
      <Snowfall density={60 + Math.round(darkness * 70)} wind={darkness} />
      <Stars darkness={darkness} />
      {room?.phase === 'ended' && <Confetti count={64} />}

      {/* Top bar once inside a room */}
      {room && (
        <header className="relative z-10 flex items-center justify-between px-4 pt-3 text-white">
          <span className="flex items-center gap-2 font-display font-black tracking-wide">
            <img src="/logo.svg" alt="" className="h-7 w-7 rounded-full shadow" />
            Holiday Kingdoms
          </span>
          <div className="flex items-center gap-2">
            {you && (
              <span className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">
                <CoinCounter value={you.coins} size={16} />
              </span>
            )}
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
      {levelUp && <LevelUpModal levelUp={levelUp} onClose={sock.dismissLevelUp} />}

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
