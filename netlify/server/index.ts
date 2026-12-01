// Netlify Server entry point.
// Per the Netlify Server docs, a Node.js request listener wrapped in
// http.createServer() is exported WITHOUT calling listen(). Netlify provisions
// the server, deploys the code to it, scales it and handles WebSockets.
// The same game engine also runs locally via server/local.ts.
import { createGameServer } from '../../server/engine';

export default createGameServer();
