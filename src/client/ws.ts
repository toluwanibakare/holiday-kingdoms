// WebSocket connection to the Holiday Kingdoms server.
// In local dev, Vite proxies /ws to the local game server on port 8787.
// On Netlify, the server runs on the same origin, so /ws just works.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientMsg, GiftBag, RoomPublic, RoundPrivate, ServerMsg } from '../shared/types';

export interface RoundResult {
  game: string;
  results: { playerId: string; name: string; score: number; coins: number; bricks: number; winner: boolean }[];
}

export interface LevelUp {
  level: number;
  benefits: string[];
}

export interface GameSocket {
  connected: boolean;
  room: RoomPublic | null;
  youId: string | null;
  roundPrivate: RoundPrivate;
  giftBag: GiftBag | null;
  levelUp: LevelUp | null;
  error: string | null;
  lastResult: RoundResult | null;
  send: (msg: ClientMsg) => void;
  dismissGiftBag: () => void;
  dismissLevelUp: () => void;
  clearError: () => void;
}

function wsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

export function useGameSocket(): GameSocket {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomPublic | null>(null);
  const [youId, setYouId] = useState<string | null>(null);
  const [roundPrivate, setRoundPrivate] = useState<RoundPrivate>(null);
  const [giftBag, setGiftBag] = useState<GiftBag | null>(null);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<RoundResult | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let ws: WebSocket;
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;
    const connect = () => {
      ws = new WebSocket(wsUrl());
      wsRef.current = ws;
      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!closed) retry = setTimeout(connect, 2000);
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as ServerMsg;
          if (msg.type === 'state') {
            setRoom(msg.room);
            setYouId(msg.youId);
            setRoundPrivate(msg.roundPrivate);
          } else if (msg.type === 'gift-bag') {
            setGiftBag(msg.bag);
          } else if (msg.type === 'level-up') {
            setLevelUp({ level: msg.level, benefits: msg.benefits });
          } else if (msg.type === 'error') {
            setError(msg.message);
          } else if (msg.type === 'round-result') {
            setLastResult({ game: msg.game, results: msg.results });
          }
        } catch {
          // Ignore malformed messages.
        }
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      wsRef.current?.close();
    };
  }, []);

  const send = useCallback((msg: ClientMsg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  return {
    connected, room, youId, roundPrivate, giftBag, levelUp, error, lastResult, send,
    dismissGiftBag: () => setGiftBag(null),
    dismissLevelUp: () => setLevelUp(null),
    clearError: () => setError(null),
  };
}

// Ticks every 500ms so countdowns stay live without re-render storms.
export function useNow(intervalMs = 500): number {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return t;
}
