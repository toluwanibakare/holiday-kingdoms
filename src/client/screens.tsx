// Screens: home (create/join), lobby, earn rounds, build phase, end screen.
import { useState } from 'react';
import type { ClientMsg, PlayerPublic, RoomPublic } from '../shared/types';
import { BUILDINGS, GAME_NAMES, GAME_PAYS, KINGDOM_COLORS, KINGDOM_EMBLEMS } from '../shared/types';
import type { GameSocket } from './ws';
import { Countdown } from './ui';
import { EarnGame } from './games';
import { DuelOverlay, KingdomCard, Leaderboard, RivalsPanel } from './ui';

type Send = (m: ClientMsg) => void;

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

// ---- Home: create or join a room ----
export function HomeScreen({ send, connected }: { send: Send; connected: boolean }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState(KINGDOM_COLORS[0].hex);
  const [emblem, setEmblem] = useState(KINGDOM_EMBLEMS[0]);
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const nameOk = name.trim().length >= 2;

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-10 pt-8">
      <div className="text-center">
        <div className="animate-wiggle inline-block text-7xl">🎄</div>
        <h1 className="mt-2 text-4xl font-black leading-none text-white drop-shadow">Holiday Kingdoms</h1>
        <p className="mt-2 text-white/90">Raise a holiday kingdom, battle your family, and take the crown.</p>
        {!connected && <p className="mt-2 text-sm font-bold text-amber-300">Connecting to Santa's server...</p>}
      </div>

      <div className="mt-6 rounded-3xl border-2 border-white/20 bg-white/10 p-4 backdrop-blur-sm">
        <div className="flex gap-2">
          <button onClick={() => setMode('create')}
            className={`flex-1 rounded-2xl py-2.5 font-black ${mode === 'create' ? 'bg-amber-400 text-[#3a2b00]' : 'bg-black/25 text-white'}`}>
            Create a room
          </button>
          <button onClick={() => setMode('join')}
            className={`flex-1 rounded-2xl py-2.5 font-black ${mode === 'join' ? 'bg-amber-400 text-[#3a2b00]' : 'bg-black/25 text-white'}`}>
            Join with a code
          </button>
        </div>

        <label className="mt-4 block text-sm font-bold text-white">Your name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16}
          placeholder="e.g. Toluwani"
          className="mt-1 w-full rounded-2xl bg-white/90 px-4 py-3 font-bold text-black" />

        {mode === 'join' && (
          <>
            <label className="mt-3 block text-sm font-bold text-white">Room code</label>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} maxLength={4}
              placeholder="4 letters, e.g. SNOW"
              className="mt-1 w-full rounded-2xl bg-white/90 px-4 py-3 text-center text-2xl font-black tracking-[0.4em] text-black" />
          </>
        )}

        <label className="mt-4 block text-sm font-bold text-white">Kingdom colour</label>
        <div className="mt-1"><ColorPicker value={color} onChange={setColor} /></div>

        <label className="mt-4 block text-sm font-bold text-white">Kingdom emblem</label>
        <div className="mt-1"><EmblemPicker value={emblem} onChange={setEmblem} /></div>

        <button disabled={!connected || !nameOk || (mode === 'join' && code.length !== 4)}
          onClick={() => send(mode === 'create'
            ? { type: 'create-room', name, color, emblem }
            : { type: 'join-room', code, name, color, emblem })}
          className="mt-5 w-full rounded-2xl bg-[#c0392b] py-3.5 text-lg font-black text-white shadow-lg disabled:opacity-50 active:scale-95">
          {mode === 'create' ? '🎅 Create my kingdom' : '🎄 Join the kingdom'}
        </button>
      </div>

      <div className="mt-4 rounded-3xl border-2 border-white/20 bg-white/10 p-4 text-sm text-white/90 backdrop-blur-sm">
        <h2 className="font-black text-amber-300">How it works</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>2 to 8 players join from their phones. One family, one room.</li>
          <li>Play 5 quick rounds: trivia, word games, memory, ball pool, Ludo, Whot, Scrabble and Ayo.</li>
          <li>Santa delivers your winnings in a gift bag. Sometimes a power hides inside.</li>
          <li>Spend coins and bricks on buildings, duel rivals, form alliances.</li>
          <li>The biggest kingdom at the end is crowned Holiday Monarch.</li>
        </ul>
      </div>
    </div>
  );
}

// ---- Lobby ----
export function LobbyScreen({ room, you, send }: { room: RoomPublic; you: PlayerPublic; send: Send }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-10 pt-6">
      <div className="rounded-3xl border-2 border-white/20 bg-white/10 p-5 text-center text-white backdrop-blur-sm">
        <p className="text-sm font-bold uppercase tracking-wide text-amber-300">Room code</p>
        <p className="text-5xl font-black tracking-[0.3em]">{room.code}</p>
        <p className="mt-1 text-sm text-white/80">Share this code so your family can join.</p>
      </div>

      <div className="mt-4 space-y-2">
        {room.players.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-3xl border-2 border-white/20 bg-white/10 px-4 py-3 text-white backdrop-blur-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-2xl" style={{ background: p.color }}>{p.emblem}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{p.name} {p.id === you.id && '(you)'}</div>
              <div className="text-xs text-white/75">{p.isHost ? 'Host' : 'Player'} {p.connected ? '' : '· away'}</div>
            </div>
            <span className="text-sm font-bold text-amber-300">{p.powers.length > 0 ? '🎁 Santa gift ready' : ''}</span>
          </div>
        ))}
      </div>

      {you.isHost ? (
        <button disabled={room.players.length < 2}
          onClick={() => send({ type: 'start-game' })}
          className="mt-5 w-full rounded-2xl bg-[#c0392b] py-3.5 text-lg font-black text-white shadow-lg disabled:opacity-50 active:scale-95">
          🎅 Start the game ({room.players.length} {room.players.length === 1 ? 'player' : 'players'})
        </button>
      ) : (
        <p className="mt-5 rounded-2xl bg-white/10 px-4 py-3 text-center font-bold text-white">
          Waiting for the host to start the game...
        </p>
      )}
      {room.players.length < 2 && <p className="mt-2 text-center text-sm text-white/80">You need at least 2 players to start.</p>}

      <button onClick={() => send({ type: 'leave-room' })}
        className="mt-3 w-full rounded-2xl bg-black/25 py-2.5 font-bold text-white active:scale-95">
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
  if (!room) return null;
  const you = room.players.find((p) => p.id === youId);
  if (!you) return null;
  const isLast = room.round >= room.roundTotal;
  const myResult = lastResult?.results.find((r) => r.playerId === you.id);
  return (
    <div className="mx-auto w-full max-w-2xl px-3 pb-10 pt-4">
      <div className="flex items-center justify-between text-white">
        <h1 className="text-lg font-black">{isLast ? 'Final build phase' : `Build phase after round ${room.round}`}</h1>
        <Countdown endsAt={room.buildEndsAt} label="Next round in" />
      </div>

      {myResult && (
        <div className="mt-3 rounded-3xl border-2 border-amber-300/50 bg-amber-400/20 p-3 text-white">
          <p className="font-bold">
            {myResult.winner ? '🏆 You won the round! ' : ''}Santa delivered {myResult.coins} coins and {myResult.bricks} bricks to your kingdom.
          </p>
          {lastResult && (
            <div className="mt-2 space-y-0.5 text-sm">
              {lastResult.results.map((r) => (
                <div key={r.playerId} className="flex justify-between">
                  <span>{r.name} {r.winner ? '👑' : ''}</span>
                  <span>{r.score} pts · 🪙 {r.coins} · 🧱 {r.bricks}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3">
        <KingdomCard player={you} isYou darkness={room.round / 5} onUsePower={(power) => {
          if (power === 'brick-bonus' || power === 'double-coins') send({ type: 'use-power', power });
        }} />
      </div>

      <h2 className="mt-4 text-lg font-black text-white">Build your kingdom</h2>
      <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
        {BUILDINGS.map((b) => {
          const afford = you.coins >= b.coins && you.bricks >= b.bricks;
          const owned = you.buildings[b.id] || 0;
          return (
            <div key={b.id} className="rounded-3xl border-2 border-white/20 bg-white/10 p-3 text-white backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <span className="text-3xl">{b.icon}</span>
                <div>
                  <div className="font-black leading-tight">{b.name} {owned > 0 && <span className="text-amber-300">x{owned}</span>}</div>
                  <div className="text-xs text-white/80">+{b.points} points</div>
                </div>
              </div>
              <p className="mt-1 text-xs text-white/80">{b.desc}</p>
              <button disabled={!afford}
                onClick={() => send({ type: 'buy', building: b.id })}
                className="mt-2 w-full rounded-2xl bg-amber-400 py-2 text-sm font-black text-[#3a2b00] disabled:opacity-40 active:scale-95">
                Buy · 🪙 {b.coins} 🧱 {b.bricks}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Leaderboard players={room.players} youId={youId} />
        <RivalsPanel room={room} you={you} send={send} />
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
    <div className="mx-auto w-full max-w-md px-4 pb-10 pt-8 text-center">
      <div className="animate-bag-pop text-7xl">👑</div>
      <h1 className="mt-2 text-3xl font-black text-white drop-shadow">Holiday Monarch</h1>
      {winner && (
        <div className="mt-3 rounded-3xl border-2 border-amber-300/60 bg-amber-400/20 p-5 text-white">
          <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-full text-4xl" style={{ background: winner.color }}>
            {winner.emblem}
          </div>
          <p className="mt-2 text-2xl font-black">{winner.name}</p>
          <p className="text-sm text-white/85">
            {winner.id === youId ? 'You rule the holidays!' : 'rules the holidays!'} {winner.kingdomPoints} kingdom points.
          </p>
        </div>
      )}
      <div className="mt-4">
        <Leaderboard players={room.players} youId={youId} />
      </div>
      {you?.isHost && (
        <button onClick={() => send({ type: 'rematch' })}
          className="mt-5 w-full rounded-2xl bg-[#c0392b] py-3.5 text-lg font-black text-white shadow-lg active:scale-95">
          🎄 Rematch in the same room
        </button>
      )}
      {!you?.isHost && (
        <p className="mt-5 rounded-2xl bg-white/10 px-4 py-3 font-bold text-white">Waiting for the host to start a rematch...</p>
      )}
      <button onClick={() => send({ type: 'leave-room' })}
        className="mt-3 w-full rounded-2xl bg-black/25 py-2.5 font-bold text-white active:scale-95">
        Leave room
      </button>
    </div>
  );
}
