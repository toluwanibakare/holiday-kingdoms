// Minimal smoke test for the Holiday Kingdoms local server.
// Usage: npm run dev:server in one shell, then: npx tsx scripts/smoke.ts
// Checks: WS connect, room create, second player join, game start to round 1.
import WebSocket from 'ws';
import type { ClientMsg, RoomPublic, ServerMsg } from '../src/shared/types';

const WS_URL = 'ws://localhost:8787/ws';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function connect(name: string): Promise<{ ws: WebSocket; room: () => RoomPublic | null; youId: () => string | null }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    let room: RoomPublic | null = null;
    let youId: string | null = null;
    ws.on('open', () => resolve({
      ws,
      room: () => room,
      youId: () => youId,
    }));
    ws.on('error', reject);
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString()) as ServerMsg;
      if (msg.type === 'state') {
        room = msg.room;
        youId = msg.youId;
      }
    });
  });
}

async function main() {
  const a = await connect('SmokeA');
  a.ws.send(JSON.stringify({ type: 'create-room', name: 'SmokeA', color: '#c0392b', emblem: '🎄' } as ClientMsg));
  await sleep(500);
  const code = a.room()?.code;
  if (!code) {
    console.log('SMOKE FAIL: no room code after create-room');
    process.exit(1);
  }
  console.log(`SMOKE room created: ${code}`);

  const b = await connect('SmokeB');
  b.ws.send(JSON.stringify({ type: 'join-room', code, name: 'SmokeB', color: '#1e7d46', emblem: '⛄' } as ClientMsg));
  await sleep(500);
  if ((b.room()?.players.length || 0) !== 2) {
    console.log('SMOKE FAIL: second player did not join');
    process.exit(1);
  }
  console.log('SMOKE second player joined');

  a.ws.send(JSON.stringify({ type: 'start-game' } as ClientMsg));
  await sleep(1000);
  if (a.room()?.phase !== 'earn' || a.room()?.round !== 1) {
    console.log(`SMOKE FAIL: game did not start (phase ${a.room()?.phase})`);
    process.exit(1);
  }
  console.log(`SMOKE game started, round 1 game: ${a.room()?.roundGame}`);
  a.ws.close();
  b.ws.close();
  console.log('SMOKE OK');
}

main().catch((e) => {
  console.error('SMOKE FAIL:', e);
  process.exit(1);
});
