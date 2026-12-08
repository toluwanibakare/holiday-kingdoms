// Screens: home (create/join), lobby, earn rounds, build phase, end screen.
import { useEffect, useState } from 'react';
import type { CharacterId, ClientMsg, PlayerPublic, PowerKind, RoomPublic } from '../shared/types';
import { BUILDINGS, BUILDING_LEVEL, CHARACTERS, characterDef, GAME_NAMES, GAME_PAYS, KINGDOM_COLORS, KINGDOM_EMBLEMS, POWER_DESCS, POWER_ICONS, POWER_NAMES } from '../shared/types';
import type { GameSocket } from './ws';
import { playSfx } from './audio';
import { Countdown, SoundToggle } from './ui';
import { SparkleBurst } from './effects';
import { EarnGame } from './games';
import { DuelOverlay, KingdomCard, Leaderboard, RivalsPanel } from './ui';
import { VillageScene } from './village3d/VillageScene';
import { StoryOverlay } from './village3d/StoryOverlay';
import { FirstRunGuide } from './village3d/FirstRunGuide';
import { useDeviceView } from './village3d/orientation';

type Send = (m: ClientMsg) => void;

// Chunky gold-trimmed game button and panel styles.
const BTN_RED = 'w-full rounded-2xl border-2 border-[#d4a017] bg-[#c0392b] py-3.5 text-lg font-black text-white shadow-[0_5px_0_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-none disabled:opacity-50';
const BTN_GOLD = 'w-full rounded-2xl border-2 border-[#8a6d1b] bg-amber-400 py-2 text-sm font-black text-[#3a2b00] shadow-[0_4px_0_rgba(0,0,0,0.4)] active:translate-y-0.5 active:shadow-none disabled:opacity-40';

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {KINGDOM_COLORS.map((c) => (
        <button key={c.id} onClick={() => onChange(c.hex)} title={c.name}
          className={`h-9 w-9 rounded-full border-4 ${value === c.hex ? 'border-white scale-110' : 'border-transparent'}`}
          style={{ background: c.hex }} />
      ))}
    </div>
  );
}

function EmblemPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {KINGDOM_EMBLEMS.map((e) => (
        <button key={e} onClick={() => onChange(e)}
          className={`flex h-11 w-11 items-center justify-center rounded-2xl text-2xl ${value === e ? 'bg-white text-black scale-110' : 'bg-white/15 text-white'}`}>
          {e}
        </button>
      ))}
    </div>
  );
}

function CharacterPicker({ value, onChange }: { value: CharacterId; onChange: (c: CharacterId) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {CHARACTERS.map((c) => (
        <button key={c.id} onClick={() => { onChange(c.id); playSfx('click'); }} title={`${c.name}: ${c.blurb}`}
          className={`flex w-[62px] flex-col items-center rounded-2xl px-1 py-2 ${value === c.id ? 'bg-amber-400 text-[#3a2b00] scale-105' : 'bg-white/15 text-white'}`}>
          <span className="text-2xl leading-none">{c.face}</span>
          <span className="mt-1 text-center text-[10px] font-black leading-tight">{c.name}</span>
        </button>
      ))}
    </div>
  );
}

// ---- Home: full-screen rotating 3D snowy village + Story Mode + 2-step Kingdom Setup ----
export function HomeScreen({ send, connected }: { send: Send; connected: boolean }) {
  const view = useDeviceView();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState(KINGDOM_COLORS[0].hex);
  const [emblem, setEmblem] = useState(KINGDOM_EMBLEMS[0]);
  const [character, setCharacter] = useState<CharacterId>('villager');
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [setupStep, setSetupStep] = useState<'room' | 'style'>('room');
  // Intro flow: first timers go story, then the first-run guide, then the
  // create/join sheet. Returning players land straight on the sheet; both the
  // story and the guide stay replayable from the home screen.
  const [phase, setPhase] = useState<'story' | 'guide' | 'sheet'>(() => {
    try {
      return localStorage.getItem('hk-story-seen') === '1' ? 'sheet' : 'story';
    } catch {
      return 'story';
    }
  });
  const enterFromStory = () => {
    try {
      localStorage.setItem('hk-story-seen', '1');
    } catch {}
    let guideSeen = false;
    try {
      guideSeen = localStorage.getItem('hk-guide-seen') === '1';
    } catch {}
    setPhase(guideSeen ? 'sheet' : 'guide');
  };
  const finishGuide = () => {
    try {
      localStorage.setItem('hk-guide-seen', '1');
    } catch {}
    setPhase('sheet');
  };

  // Calm autonomous 4-minute day/night clock (2m bright snowy day, 2m moonlit night).
  // Starts at morning daylight (tick 8 of 120) so players always arrive in crisp sunlight.
  const [gameTick, setGameTick] = useState(8);
  useEffect(() => {
    const id = window.setInterval(() => setGameTick((t) => t + 1), 2000);
    return () => window.clearInterval(id);
  }, []);
  const cyclePos = (gameTick % 120) / 120;
  const darkness = (Math.sin(cyclePos * Math.PI * 2 - Math.PI / 2) + 1) / 2;
  const moonPhase: 'full' | 'half' = Math.floor(gameTick / 120) % 2 === 0 ? 'full' : 'half';

  const [previewTrees, setPreviewTrees] = useState<number[]>([0, 1, 2, 3, 4, 5, 6, 7]);
  const [previewWood, setPreviewWood] = useState(0);
  const [previewCoins, setPreviewCoins] = useState(60);
  const [previewBricks, setPreviewBricks] = useState(10);
  const [previewBuildings, setPreviewBuildings] = useState<Record<string, number>>({ castle: 1 });
  const [previewLayout, setPreviewLayout] = useState<Record<string, number>>({
    cottage: 0, bakery: 1, market: 2, tower: 3, castle: 4,
  });
  const [visitNotice, setVisitNotice] = useState<string | null>(null);
  const nameOk = name.trim().length >= 2;
  const canSubmit = connected && nameOk && (mode === 'create' || code.length === 4);

  const submitKingdom = () => {
    if (!canSubmit) return;
    playSfx('click');
    send(
      mode === 'create'
        ? { type: 'create-room', name, color, emblem, character }
        : { type: 'join-room', code, name, color, emblem, character }
    );
  };

  const previewPlayer: PlayerPublic = {
    id: 'preview',
    name: name.trim() || 'Winter Keep',
    color,
    emblem,
    character,
    isHost: true,
    connected: true,
    coins: previewCoins,
    bricks: previewBricks,
    wood: previewWood,
    trees: previewTrees,
    plotLayout: previewLayout,
    buildings: previewBuildings,
    buildingPoints: 5,
    kingdomPoints: 65,
    duelWins: 0,
    level: 1, xp: 0, xpToNext: 100, attack: 10, defense: 18, strength: 28, militaryReady: true,
    powers: [],
    allyId: 'demo-ally',
    frozenUntilRound: 0,
    duelCooldownUntil: 0,
    doubleCoinsArmed: false,
    roundScore: 0,
    roundDone: false,
    giftedThisRound: false,
  };

  const skyLabel =
    darkness < 0.38
      ? 'Snowy Day'
      : darkness < 0.6
        ? 'Winter Twilight'
        : moonPhase === 'full'
          ? 'Full Moon'
          : 'Half Moon';

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#09142e]">
      {/* Immediate full-viewport rotating 3D snowy village, with a slow
          cinematic entrance the first time the home screen mounts. */}
      <div className="h-full w-full animate-village-in">
      <VillageScene
        player={previewPlayer}
        darkness={darkness}
        moonPhase={moonPhase}
        mode="landing"
        canBuild
        onBuy={(buildingId) => {
          const def = BUILDINGS.find((b) => b.id === buildingId);
          if (!def || previewCoins < def.coins || previewBricks + previewWood < def.bricks) return;
          setPreviewCoins((c) => c - def.coins);
          const bUsed = Math.min(previewBricks, def.bricks);
          setPreviewBricks((b) => b - bUsed);
          setPreviewWood((w) => w - (def.bricks - bUsed));
          setPreviewBuildings((cur) => ({ ...cur, [buildingId]: (cur[buildingId] || 0) + 1 }));
        }}
        onChopTree={(treeIdx) => {
          setPreviewTrees((cur) => (cur.includes(treeIdx) ? cur.filter((t) => t !== treeIdx) : cur));
          setPreviewWood((w) => w + 15);
          playSfx('build');
        }}
        onSwapPlots={(a, b) => {
          setPreviewLayout((cur) => ({ ...cur, [a]: cur[b], [b]: cur[a] }));
        }}
        onSelectNeighbor={(neighbor, isAlly) => {
          playSfx('click');
          setVisitNotice(
            isAlly
              ? `${neighbor.name} is your ally. Join a room to visit and trade gifts.`
              : `${neighbor.name} is a rival kingdom on the horizon.`
          );
          setTimeout(() => setVisitNotice(null), 3200);
        }}
      />
      </div>

      {/* Top floating winter-royal bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-[#071124]/80 via-[#071124]/35 to-transparent px-3 pb-6 pt-3 text-white sm:px-6">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[#cfa049]/45 bg-[#0f192b]/82 px-3 py-1.5 shadow-[0_8px_24px_rgba(4,10,24,0.45)] backdrop-blur-md">
          <img src="/logo.svg" alt="Holiday Kingdoms logo" className="h-9 w-9 shrink-0 rounded-full shadow" />
          <div>
            <h1 className="font-display text-sm font-extrabold leading-none tracking-tight text-[#fce4a6] sm:text-base">
              Holiday Kingdoms
            </h1>
            <p className="mt-0.5 text-[11px] font-bold text-sky-100/75">
              {connected ? skyLabel : 'Connecting to Santa server...'}
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <SoundToggle />
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              setPhase(phase === 'sheet' ? 'story' : 'sheet');
            }}
            className="rounded-full border border-[#e8b954]/60 bg-[#0f192b]/85 px-3.5 py-1.5 text-xs font-extrabold text-[#fce4a6] shadow-md backdrop-blur-md transition hover:bg-[#1a2942] active:scale-95"
          >
            {phase === 'sheet' ? 'Replay Story' : 'Skip to Setup'}
          </button>
        </div>
      </header>

      {visitNotice && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2 rounded-2xl border border-[#cfa049]/60 bg-[#0f192b]/92 px-4 py-2 text-xs font-bold text-[#fce4a6] shadow-xl backdrop-blur-md">
          {visitNotice}
        </div>
      )}

      {/* Story Mode intro, first-run guide, then compact 2-step Kingdom Setup card */}
      {phase === 'story' && (
        <StoryOverlay viewMode={view.mode} onEnterGame={enterFromStory} />
      )}
      {phase === 'guide' && (
        <FirstRunGuide viewMode={view.mode} onDone={finishGuide} />
      )}
      {phase === 'sheet' && (
        <div
          className={`fixed z-20 ${
            view.mode === 'portrait'
              ? 'inset-x-3 bottom-3'
              : 'bottom-6 right-6 w-[372px]'
          }`}
        >
          <div className="animate-story-enter rounded-[26px] border-2 border-[#cfa049]/75 bg-[#0e1728]/92 p-4 text-white shadow-[0_22px_54px_rgba(3,9,22,0.68)] backdrop-blur-md">
            {/* Primary room mode toggle */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-black/35 p-1">
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setMode('create');
                  setSetupStep('room');
                }}
                className={`rounded-xl py-2 text-xs font-black tracking-wide transition ${
                  mode === 'create'
                    ? 'bg-gradient-to-b from-[#f6ca56] to-[#d99d1c] text-[#332100] shadow'
                    : 'text-sky-100/75 hover:text-white'
                }`}
              >
                Create a room
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setMode('join');
                  setSetupStep('room');
                }}
                className={`rounded-xl py-2 text-xs font-black tracking-wide transition ${
                  mode === 'join'
                    ? 'bg-gradient-to-b from-[#f6ca56] to-[#d99d1c] text-[#332100] shadow'
                    : 'text-sky-100/75 hover:text-white'
                }`}
              >
                Join with code
              </button>
            </div>

            {/* Clean 2-step flow switcher so everything fits without scroll clipping */}
            <div className="mt-3 flex items-center justify-between border-b border-white/10 pb-2 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setSetupStep('room')}
                className={`pb-0.5 transition ${
                  setupStep === 'room' ? 'border-b-2 border-[#f6ca56] text-[#fce4a6]' : 'text-sky-100/55 hover:text-sky-100'
                }`}
              >
                1. Ruler & Room
              </button>
              <button
                type="button"
                onClick={() => setSetupStep('style')}
                className={`pb-0.5 transition ${
                  setupStep === 'style' ? 'border-b-2 border-[#f6ca56] text-[#fce4a6]' : 'text-sky-100/55 hover:text-sky-100'
                }`}
              >
                2. Crest & Hero
              </button>
            </div>

            {setupStep === 'room' ? (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#fce4a6]">Your ruler name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitKingdom();
                    }}
                    maxLength={16}
                    placeholder="e.g. Toluwani"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/95 px-3.5 py-2.5 text-sm font-extrabold text-[#122033] placeholder:text-slate-400"
                  />
                </div>

                {mode === 'join' && (
                  <div>
                    <label className="block text-xs font-extrabold text-[#fce4a6]">Room code</label>
                    <input
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitKingdom();
                      }}
                      maxLength={4}
                      placeholder="4 letters, e.g. SNOW"
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/95 px-3 py-2 text-center text-xl font-black tracking-[0.35em] text-[#122033] tabular-nums placeholder:tracking-normal placeholder:text-sm placeholder:font-bold placeholder:text-slate-400"
                    />
                  </div>
                )}

                {/* Compact live preview of selected crest + character */}
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    setSetupStep('style');
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/[0.06] px-3 py-2.5 text-left transition hover:bg-white/[0.11] active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/30 text-lg shadow"
                      style={{ background: color }}
                    >
                      {emblem}
                    </span>
                    <div className="leading-tight">
                      <div className="text-xs font-extrabold text-white">
                        {characterDef(character).face} {characterDef(character).name}
                      </div>
                      <div className="text-[11px] font-semibold text-sky-100/70">
                        Updates your 3D plaza statue and hero
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#f6ca56]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#fce4a6]">
                    Customize
                  </span>
                </button>
              </div>
            ) : (
              <div className="mt-3 max-h-[44dvh] space-y-3 overflow-y-auto pr-1 nice-scroll">
                <div>
                  <label className="block text-xs font-extrabold text-[#fce4a6]">Kingdom colour</label>
                  <div className="mt-1.5"><ColorPicker value={color} onChange={setColor} /></div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#fce4a6]">Kingdom emblem statue</label>
                  <div className="mt-1.5"><EmblemPicker value={emblem} onChange={setEmblem} /></div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#fce4a6]">Pick your hero</label>
                  <div className="mt-1.5"><CharacterPicker value={character} onChange={setCharacter} /></div>
                  <p className="mt-1.5 text-xs font-semibold text-sky-100/75">
                    {characterDef(character).blurb}.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    setSetupStep('room');
                  }}
                  className="w-full rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-extrabold text-white transition hover:bg-white/15 active:scale-95"
                >
                  Back to Ruler & Room
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!canSubmit}
              onClick={submitKingdom}
              className="mt-4 w-full rounded-2xl bg-gradient-to-b from-[#d13b30] to-[#a9221a] py-3 text-sm font-black tracking-wide text-white shadow-[0_8px_22px_rgba(169,34,26,0.45)] transition hover:brightness-105 disabled:opacity-45 active:scale-[0.98]"
            >
              {mode === 'create' ? '🎅 Create my kingdom' : '🎄 Join the kingdom'}
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                setPhase('guide');
              }}
              className="mt-2.5 w-full text-center text-xs font-extrabold text-[#fce4a6]/85 underline-offset-4 transition hover:text-[#fce4a6] hover:underline"
            >
              New here? Quick how-to guide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Lobby ----
export function LobbyScreen({ room, you, send }: { room: RoomPublic; you: PlayerPublic; send: Send }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-10 pt-6">
      <div className="rounded-3xl border-2 border-[#d4a017] bg-gradient-to-b from-[#3a2b00]/80 to-black/50 p-5 text-center text-white shadow-[0_6px_0_rgba(0,0,0,0.4)]">
        <p className="text-sm font-black uppercase tracking-wide text-amber-300">Room code</p>
        <p className="text-5xl font-black tracking-[0.3em] [text-shadow:0_3px_0_rgba(0,0,0,0.5)]">{room.code}</p>
        <p className="mt-1 text-sm font-bold text-white/85">Share this code so your family can join.</p>
        <p className="mt-2 text-sm font-black text-amber-300">
          {room.players.length} of 8 players in the room
          {room.players.length < 2 ? ' · waiting for players...' : ' · ready when the host starts'}
        </p>
      </div>

      <div className="mt-4 space-y-2">
        {room.players.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-3xl border-2 border-[#d4a017]/50 bg-black/30 px-4 py-3 text-white shadow-[0_4px_0_rgba(0,0,0,0.35)] backdrop-blur-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-white/40 text-2xl shadow" style={{ background: p.color }}>{p.emblem}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-black">
                {p.name} {p.id === you.id && '(you)'}
                {p.isBot && <span className="ml-1.5 rounded-full bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-black text-sky-200">AI</span>}
              </div>
              <div className="text-xs font-bold text-white/75">
                {characterDef(p.character).face} {characterDef(p.character).name} · {p.isHost ? '👑 Host' : p.isBot ? 'Computer Kingdom' : 'Player'}
              </div>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-black ${p.connected ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-white/70'}`}>
              {p.connected ? '✓ Ready' : 'Away'}
            </span>
            {you.isHost && p.isBot ? (
              <button
                type="button"
                onClick={() => { playSfx('click'); send({ type: 'remove-bot', botId: p.id }); }}
                title="Remove AI kingdom"
                className="rounded-xl bg-white/10 px-2 py-1 text-xs font-black text-white/80 hover:bg-red-500/40"
              >
                ✕
              </button>
            ) : (
              <span className="text-sm font-bold text-amber-300">{p.powers.length > 0 ? '🎁 Santa gift ready' : ''}</span>
            )}
          </div>
        ))}
      </div>

      {you.isHost && room.players.length < 8 && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => { playSfx('click'); send({ type: 'add-bot', count: 1 }); }}
            className="flex-1 rounded-2xl border-2 border-[#d4a017]/60 bg-black/35 py-2.5 text-xs font-black text-amber-200 shadow-[0_3px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none"
          >
            + Add AI Kingdom
          </button>
          <button
            type="button"
            onClick={() => { playSfx('click'); send({ type: 'add-bot', count: Math.min(3, 8 - room.players.length) }); }}
            className="flex-1 rounded-2xl border-2 border-[#d4a017]/60 bg-black/35 py-2.5 text-xs font-black text-amber-200 shadow-[0_3px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none"
          >
            + Add 3 AI Kingdoms
          </button>
        </div>
      )}

      {you.isHost ? (
        <button disabled={room.players.length < 2}
          onClick={() => { playSfx('join'); send({ type: 'start-game' }); }}
          className="mt-5 w-full rounded-full border-4 border-[#d4a017] bg-[#22c55e] py-4 text-2xl font-black text-white shadow-[0_6px_0_rgba(0,0,0,0.45)] [text-shadow:0_2px_0_rgba(0,0,0,0.35)] active:translate-y-1 active:shadow-none disabled:opacity-50">
          🎅 Start the game ({room.players.length} {room.players.length === 1 ? 'player' : 'players'})
        </button>
      ) : (
        <p className="mt-5 rounded-2xl border-2 border-[#d4a017]/50 bg-black/30 px-4 py-3 text-center font-bold text-white">
          Waiting for the host to start the game...
        </p>
      )}
      {room.players.length < 2 && <p className="mt-2 text-center text-sm font-bold text-white/80">You need at least 2 players to start.</p>}

      <button onClick={() => send({ type: 'leave-room' })}
        className="mt-3 w-full rounded-2xl border-2 border-white/25 bg-black/30 py-2.5 font-bold text-white shadow-[0_3px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none">
        Leave room
      </button>
    </div>
  );
}

// ---- Earn round ----
export function EarnScreen({ sock }: { sock: GameSocket }) {
  const { room, youId, roundPrivate, send } = sock;
  if (!room) return null;
  const you = room.players.find((p) => p.id === youId);
  if (!you) return null;
  const game = room.roundGame;
  return (
    <div className="mx-auto w-full max-w-2xl px-3 pb-10 pt-4">
      <div className="flex items-center justify-between text-white">
        <h1 className="text-lg font-black">Round {room.round} of {room.roundTotal}</h1>
        <span className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">
          {game ? `${GAME_NAMES[game]} · pays ${GAME_PAYS[game]}` : ''}
        </span>
      </div>
      {/* Character faces, like the match-3 board's faces on top. */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {room.players.map((p) => (
          <span key={p.id}
            className={`flex items-center gap-1.5 rounded-full border-2 py-1 pl-1 pr-2.5 text-xs font-black text-white shadow-[0_3px_0_rgba(0,0,0,0.35)] ${p.id === youId ? 'border-amber-300 bg-black/50' : 'border-white/25 bg-black/30'}`}>
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/40 text-sm" style={{ background: p.color }}>{p.emblem}</span>
            {p.name}{p.id === youId ? ' (you)' : ''}
          </span>
        ))}
      </div>
      <div className="mt-3">
        <EarnGame priv={roundPrivate} send={send} endsAt={room.roundEndsAt} you={you} />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <KingdomCard player={you} isYou darkness={room.round / 5} onUsePower={(power) => {
          if (power === 'brick-bonus' || power === 'double-coins') send({ type: 'use-power', power });
        }} />
        <Leaderboard players={room.players} youId={youId} />
      </div>
      <div className="mt-3">
        <RivalsPanel room={room} you={you} send={send} />
      </div>
      <DuelOverlay room={room} you={you} send={send} />
    </div>
  );
}

// ---- Build phase ----
export function BuildScreen({ sock }: { sock: GameSocket }) {
  const { room, youId, lastResult, send } = sock;
  const [visitingId, setVisitingId] = useState<string | null>(null);
  const [visitNotice, setVisitNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'build' | 'powers'>('build');
  // The card that was just bought pops with a sparkle burst.
  const [justBought, setJustBought] = useState<string | null>(null);
  const buy = (id: string) => {
    send({ type: 'buy', building: id });
    setJustBought(id);
    setTimeout(() => setJustBought((cur) => (cur === id ? null : cur)), 900);
  };
  const scrollToRivals = () => {
    document.getElementById('rivals-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  if (!room) return null;
  const you = room.players.find((p) => p.id === youId);
  if (!you) return null;
  const isLast = room.round >= room.roundTotal;
  const myResult = lastResult?.results.find((r) => r.playerId === you.id);
  const tied = !!lastResult && !lastResult.results.some((r) => r.winner);
  const darkness = room.round / 5;
  const visitingPlayer = visitingId ? room.players.find((p) => p.id === visitingId) : null;
  const activeVillage = visitingPlayer && visitingPlayer.id === you.allyId ? visitingPlayer : you;
  const isVisitingAlly = activeVillage.id !== you.id;
  const neighbors = room.players.filter((p) => p.id !== activeVillage.id);
  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-10 pt-4">
      <div className="flex items-center justify-between text-white">
        <h1 className="text-lg font-black">{isLast ? 'Final build phase' : `Build phase after round ${room.round}`}</h1>
        <Countdown endsAt={room.buildEndsAt} label="Next round in" />
      </div>

      {isVisitingAlly && (
        <div className="mt-2 flex items-center justify-between rounded-2xl border border-emerald-300/60 bg-emerald-900/60 px-3 py-2 text-xs font-bold text-emerald-100">
          <span>🤝 Visiting ally kingdom: {activeVillage.name}</span>
          <button
            onClick={() => setVisitingId(null)}
            className="rounded-xl bg-emerald-400 px-3 py-1 font-black text-[#0a2e1a] active:scale-95"
          >
            Return Home
          </button>
        </div>
      )}

      {visitNotice && (
        <div className="mt-2 rounded-2xl border border-amber-300/50 bg-black/55 px-3 py-2 text-center text-xs font-bold text-amber-200">
          {visitNotice}
        </div>
      )}

      {myResult && (
        <div className="mt-3 rounded-3xl border-2 border-amber-300/50 bg-amber-400/20 p-3 text-white">
          <p className="font-bold">
            {myResult.winner ? '🏆 You won the round! ' : tied ? "🤝 It's a tie! " : ''}Santa delivered {myResult.coins} coins and {myResult.bricks} bricks to your kingdom.
          </p>
          {lastResult && (
            <div className="mt-2 space-y-0.5 text-sm">
              {lastResult.results.map((r) => {
                // Show each kingdom's live totals, not the round snapshot, so
                // this line always agrees with the kingdom card below.
                const live = room.players.find((p) => p.id === r.playerId);
                const pts = live ? live.kingdomPoints : r.score;
                const coins = live ? live.coins : r.coins;
                const bricks = live ? live.bricks : r.bricks;
                return (
                  <div key={r.playerId} className="flex justify-between">
                    <span>{r.name} {r.winner ? '👑' : ''}</span>
                    <span>{pts} pts · 🪙 {coins} · 🧱 {bricks}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="mt-3">
        <VillageScene
          player={activeVillage}
          darkness={darkness}
          moonPhase={room.round % 2 === 0 ? 'full' : 'half'}
          canBuild={!isVisitingAlly}
          onBuy={(building) => send({ type: 'buy', building })}
          onChopTree={(treeIndex) => {
            playSfx('build');
            send({ type: 'chop-tree', treeIndex });
          }}
          onSwapPlots={(a, b) => send({ type: 'swap-plots', a, b })}
          neighbors={neighbors}
          onSelectNeighbor={(neighbor, isAlly) => {
            if (isAlly) {
              setVisitingId(neighbor.id);
              setVisitNotice(null);
            } else {
              setVisitNotice(`You can only visit your allies. Form an alliance with ${neighbor.name} below!`);
              setTimeout(() => setVisitNotice(null), 3200);
            }
          }}
          subtitle={isVisitingAlly ? 'Ally Visit' : `Round ${room.round} of ${room.roundTotal}`}
          heightClass="h-[440px] sm:h-[520px]"
        />
      </div>

      {/* Bottom action bar: Build, Duel, Ally, Powers. */}
      <div className="mt-3 flex gap-2">
        <button onClick={() => setTab('build')}
          className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl border-2 py-2 text-xs font-black shadow-[0_4px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none ${tab === 'build' ? 'border-[#d4a017] bg-amber-400 text-[#3a2b00]' : 'border-white/25 bg-black/30 text-white'}`}>
          <span className="text-lg leading-none">🔨</span>Build
        </button>
        <button onClick={scrollToRivals}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl border-2 border-white/25 bg-black/30 py-2 text-xs font-black text-white shadow-[0_4px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none">
          <span className="text-lg leading-none">⚔️</span>Duel
        </button>
        <button onClick={scrollToRivals}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl border-2 border-white/25 bg-black/30 py-2 text-xs font-black text-white shadow-[0_4px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none">
          <span className="text-lg leading-none">🤝</span>Ally
        </button>
        <button onClick={() => setTab('powers')}
          className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl border-2 py-2 text-xs font-black shadow-[0_4px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none ${tab === 'powers' ? 'border-[#d4a017] bg-amber-400 text-[#3a2b00]' : 'border-white/25 bg-black/30 text-white'}`}>
          <span className="text-lg leading-none">✨</span>Powers
        </button>
      </div>

      {tab === 'build' ? (
        <>
          <h2 className="mt-4 text-lg font-black text-white [text-shadow:0_2px_0_rgba(0,0,0,0.45)]">Build your kingdom</h2>
          <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
            {BUILDINGS.map((b) => {
              const afford = you.coins >= b.coins && you.bricks >= b.bricks;
              const owned = you.buildings[b.id] || 0;
              const isCastle = b.id === 'castle';
              const needLevel = BUILDING_LEVEL[b.id] || 1;
              const locked = !isCastle && you.level < needLevel;
              return (
                <div key={b.id} className={`relative rounded-3xl border-2 border-[#d4a017]/50 bg-black/30 p-3 text-white shadow-[0_4px_0_rgba(0,0,0,0.35)] backdrop-blur-sm ${justBought === b.id ? 'animate-build-pop' : ''} ${locked ? 'opacity-70' : ''}`}>
                  {justBought === b.id && <SparkleBurst count={8} />}
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">{b.icon}</span>
                    <div>
                      <div className="font-black leading-tight">{b.name} {owned > 0 && <span className="text-amber-300">x{owned}</span>}</div>
                      <div className="text-xs font-bold text-white/80">+{b.points} points</div>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-white/80">{b.desc}</p>
                  {isCastle ? (
                    <div className="mt-2 rounded-xl bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200">
                      🏰 Your kingdom. It grows as you level up.
                    </div>
                  ) : locked ? (
                    <div className="mt-2 rounded-xl bg-black/40 px-3 py-2 text-xs font-bold text-white/70">
                      🔒 Unlocks at level {needLevel}
                    </div>
                  ) : (
                    <button disabled={!afford}
                      onClick={() => buy(b.id)}
                      className={`mt-2 ${BTN_GOLD}`}>
                      Buy · 🪙 {b.coins} 🧱 {b.bricks}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-lg font-black text-white [text-shadow:0_2px_0_rgba(0,0,0,0.45)]">Your powers</h2>
          <div className="mt-2 space-y-2">
            {(['shield', 'double-coins', 'brick-bonus', 'freeze'] as const).map((pw) => {
              const held = you.powers.includes(pw);
              return (
                <div key={pw} className={`flex items-center gap-3 rounded-3xl border-2 p-3 text-white shadow-[0_4px_0_rgba(0,0,0,0.35)] ${held ? 'border-[#d4a017] bg-amber-400/20' : 'border-white/20 bg-black/25 opacity-70'}`}>
                  <span className="text-3xl">{POWER_ICONS[pw]}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-black">{POWER_NAMES[pw]} {held && <span className="text-amber-300">· held</span>}</div>
                    <div className="text-xs text-white/80">{POWER_DESCS[pw]}</div>
                  </div>
                  {held && pw !== 'shield' && pw !== 'freeze' && (
                    <button onClick={() => send({ type: 'use-power', power: pw })}
                      className="rounded-2xl border-2 border-[#8a6d1b] bg-amber-400 px-3 py-2 text-sm font-black text-[#3a2b00] shadow-[0_3px_0_rgba(0,0,0,0.4)] active:translate-y-0.5 active:shadow-none">
                      Use
                    </button>
                  )}
                  {held && pw === 'freeze' && (
                    <button onClick={scrollToRivals}
                      className="rounded-2xl border-2 border-[#8a6d1b] bg-amber-400 px-3 py-2 text-sm font-black text-[#3a2b00] shadow-[0_3px_0_rgba(0,0,0,0.4)] active:translate-y-0.5 active:shadow-none">
                      Pick a rival
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-center text-xs font-bold text-white/70">Shield works on its own when someone steals from you. Powers come from Santa's gift bags.</p>
        </>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <KingdomCard player={you} isYou darkness={darkness} onUsePower={(power) => {
          if (power === 'brick-bonus' || power === 'double-coins') send({ type: 'use-power', power });
        }} />
        <Leaderboard players={room.players} youId={youId} />
        <div id="rivals-panel"><RivalsPanel room={room} you={you} send={send} /></div>
      </div>

      {you.isHost && (
        <button onClick={() => send({ type: 'end-game' })}
          className="mt-4 w-full rounded-2xl bg-black/30 py-2.5 font-bold text-white active:scale-95">
          End the game now (host)
        </button>
      )}
      <DuelOverlay room={room} you={you} send={send} />
    </div>
  );
}

// ---- End screen ----
export function EndScreen({ sock }: { sock: GameSocket }) {
  const { room, youId, send } = sock;
  if (!room) return null;
  const you = room.players.find((p) => p.id === youId);
  const winner = room.players.find((p) => p.id === room.winnerId);
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-10 pt-8 text-center">
      <div className="animate-bag-pop text-7xl">👑</div>
      <h1 className="mt-2 text-3xl font-black text-white drop-shadow">Holiday Monarch</h1>
      {winner && (
        <div className="mt-3 space-y-3">
          <div className="animate-winner-zoom relative rounded-3xl border-2 border-[#d4a017] bg-amber-400/25 p-5 text-white shadow-[0_6px_0_rgba(0,0,0,0.35)]">
            <SparkleBurst count={10} />
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#d4a017] text-4xl shadow" style={{ background: winner.color }}>
              {winner.emblem}
            </div>
            <p className="mt-2 text-2xl font-black [text-shadow:0_2px_0_rgba(0,0,0,0.45)]">{winner.name}</p>
            <p className="text-sm text-white/85">
              {winner.id === youId ? 'You rule the holidays!' : 'rules the holidays!'} {winner.kingdomPoints} kingdom points.
            </p>
          </div>
          <VillageScene
            player={winner}
            darkness={1}
            subtitle="Winning Kingdom"
            heightClass="h-[340px]"
          />
        </div>
      )}
      <div className="mt-4">
        <Leaderboard players={room.players} youId={youId} />
      </div>
      {you?.isHost && (
        <button onClick={() => send({ type: 'rematch' })}
          className={`mt-5 ${BTN_RED}`}>
          🎄 Rematch in the same room
        </button>
      )}
      {!you?.isHost && (
        <p className="mt-5 rounded-2xl border-2 border-[#d4a017]/50 bg-black/30 px-4 py-3 font-bold text-white">Waiting for the host to start a rematch...</p>
      )}
      <button onClick={() => send({ type: 'leave-room' })}
        className="mt-3 w-full rounded-2xl border-2 border-white/25 bg-black/30 py-2.5 font-bold text-white shadow-[0_3px_0_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-none">
        Leave room
      </button>
    </div>
  );
}
