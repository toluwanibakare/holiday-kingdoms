// Local dev entry: runs the same game server as Netlify Server, on plain Node + ws.
// Usage: npm run dev:server   (listens on http://localhost:8787, WS at /ws)
import { createGameServer } from './engine';

const PORT = Number(process.env.PORT || 8787);
const server = createGameServer();
server.listen(PORT, () => {
  console.log(`Holiday Kingdoms server listening on http://localhost:${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
});
