# Aether Rift — tactical hero extraction arena

A complete runnable, dependency-free Node 22.18+ PWA prototype. The browser client uses Canvas 2D; the server uses TypeScript via modern Node's type stripping and a native WebSocket protocol (no Socket.io or Colyseus dependency). It is designed to run on Windows, macOS, Linux and modern mobile browsers.

## Run on your computer
1. Install Node.js 24 LTS or Node 22.18+.
2. Extract this ZIP and open the folder in VS Code.
3. Run `npm test` to exercise the simulation and a real two-client WebSocket room.
4. Run `npm start` and visit http://localhost:3000.
5. For multiplayer, open a second browser/tab. Choose **Create room**, enter the displayed four-letter code on the second client, select **Join**, and start as host. Six slots fill with AI rivals. Quick Play starts when two players have queued for five seconds, or fills with bots after twelve seconds.
6. On your LAN, visit http://YOUR_PC_LAN_IP:3000 from phones on the same Wi-Fi (allow port 3000 in the firewall only on a trusted network). HTTPS is needed for PWA installation on a phone.

## Controls
- Desktop: WASD / arrow keys, mouse aim, click / hold or Space to fire, Q and E for hero abilities.
- Mobile: left joystick to move, right joystick to aim and fire; tap skills manually. Landscape recommended.
- Collect Aether cores by touching them. Stand within the central beacon for 10 uninterrupted seconds to bank all carried cores. Eliminated operators drop unbanked cores. Banked totals decide winners, with eliminations then remaining HP as tie-breakers. Solo and three two-player squad formats are implemented. AI drones also defend the ruins.
- Storm shrinks; cover can be destroyed. Eliminated players spectate surviving operators. Match length is up to 210 seconds.

## Deployment (internet multiplayer)
Deploy this entire project as a Node web service, e.g. Render or Railway: build command `npm run build` (optional), start command `npm start`, Node 24, PORT provided by platform. Enable HTTPS and WebSocket upgrade, and allow long-lived requests. The server serves both client assets and WebSocket endpoint `/ws`. Share the service HTTPS URL with players; installation is available in supported browsers.
For the separately hosted static browser demo, enter `wss://YOUR-SERVICE/ws` in Settings, then Create Room or Quick Play. If using a reverse proxy, preserve Connection/Upgrade headers, and avoid response buffering. The server permits same-origin browsers by default. Set `ALLOWED_ORIGINS` to a comma-separated set of additional frontend origins if you host the client separately. Use persistent storage by mounting a volume and setting DATA_DIR.

## Architecture
- client/: Canvas presentation, touch/keyboard inputs, prediction / reconciliation, interpolated entities, HUD, PWA manifest/service worker.
- shared/engine.js: game simulation, movement collision, raycast fog, procedural generator, abilities, combat, storm, extraction and snapshots. The same deterministic rules run in offline practice; online simulation is server-authoritative.
- server/index.ts: WebSocket room protocol, queue, validation, authoritative fixed 30 Hz simulation, 15 Hz snapshots, optional JSON match logs, HTTP static hosting.
- tests/: simulation unit tests and real WebSocket two-client integration test.
- build.js copies the static client and engine to dist/; serve dist/ via HTTPS for a static demo.

## Progression & limitations
Local progress tracks wins, banked cores and XP. The server logs completed matches to data/matches.json (set DATA_DIR for persistent hosting). No cloud identity/account sync yet. User-profile progress is device-local and is not trusted by server gameplay. The push handler is ready to display signed-service notifications, but a push subscription endpoint, VAPID credentials and delivery service are not included. The built-in WebSocket transport is intentionally small; use a mature library such as Socket.io for production operations, and add secure accounts, persistent storage, TLS, stronger abuse controls and load tests. Movement prediction and snapshots are functional, but no lag-compensated hit rewind or tested 100ms+ network benchmark; browser performance varies by hardware. No reconnect/rejoin or cross-server matchmaking. Phaser/PixiJS are replaced by dependency-free Canvas. The hosted preview is practice-ready; real online multiplayer requires a deployed Node server.


PNG icons are reconstructed by the package prebuild and prestart scripts from the original embedded image bytes. No extra dependency is needed.
