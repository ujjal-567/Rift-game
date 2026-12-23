# Aether Rift: public multiplayer setup (release 1.1)

The server serves both the game and the authoritative WebSocket endpoint, so all players can use a single HTTPS address. No custom domain, database, external API key or npm package is required for the initial test.

## Render web service

1. Extract this archive; the files inside Aether_Rift are the repository root.
2. Upload those files to a new GitHub repository you control (private is fine). Do not upload secrets or live logs. Connect that repository to your Render account.
3. In Render, create a Blueprint from the repository to use render.yaml, or create one web service manually:
   - Runtime: Node
   - Node version: 24
   - Build command: npm ci && npm run build
   - Start command: npm start
   - Health check: /health
   - Environment: NODE_ENV=production
   - Instance type: free, if available and appropriate; review any costs before confirming.
4. Wait for the service to report healthy. Open the actual HTTPS URL Render assigns; do not copy a placeholder address.
5. Share that address with your friends. One player creates a room, the other joins using the code, and the host starts the match. Try phones using different mobile data networks.

The first request may take time on sleeping free instances. A free instance can be recycled and its local JSON match history can be lost. Live matches are in RAM and are not restored after restarts. Use a single server instance, otherwise clients might join different rooms. The game uses the same-origin /ws by default. The practice-only website published earlier can connect to a new server only after you add its exact HTTPS origin to ALLOWED_ORIGINS on the Node service and enter the secure wss address in game Settings.

## Railway / Docker alternative
The provided Dockerfile listens on the platform's PORT (3000 locally), checks /health and runs unprivileged. For persistent match logs, use a dedicated volume at /app/data, writable by UID 1000, or configure DATA_DIR. Confirm your plan and billing before deploying.

## Local check
```bash
npm ci
npm test
npm start
```

Open http://localhost:3000 in two browser tabs. Create and join a room, then start. The two clients should both receive authoritative state and the room should have six slots filled by humans or bots.

## Live readiness check
- GET https://YOUR-ACTUAL-SERVICE/health returns JSON with ok=true.
- A browser served by that domain connects to wss://YOUR-ACTUAL-SERVICE/ws.
- Two unrelated devices join the same four-letter room.
- Verify the 10-second extraction mechanic, spectator mode, touch controls, installation, and disconnection/restart behavior on both Android and desktop.
- Treat this release as a tested prototype, not a production load-tested service. Account-level stats and reconnecting into a live round are not implemented.

Official Render references:
- https://render.com/docs/web-services
- https://render.com/docs/websocket
- https://render.com/docs/health-checks
- https://render.com/docs/infrastructure-as-code
