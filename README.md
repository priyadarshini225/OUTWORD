# OUTWORD

**Think fast. Find what others miss.**

OUTWORD is a browser word game for short team tournaments. Phase 3 of 5 supports live lobbies and a playable stage of one to five timed rounds. Each group gets a separate scoreboard. The current release stops at group standings. Qualification, sudden death, regrouping and the champion screen belong to Phase 4.

## Run locally

Install Node.js 22.13 or later in the 22.x line and npm. From the project root run

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:3000). Check for the green connection indicator and open **How to play**. Escape or Got it closes the guide. Vite runs as middleware on the same HTTP server as Socket.IO. No database, API key or dictionary download is needed.

## Play a stage

1. Choose Create Game. Set a nickname, maximum players (2–100), rounds per stage (1–5), seconds per round (60–120), difficulty and role. A host who plays uses one seat. Spectating hosts need two other players.
2. Copy the invitation or use the six-character code in a separate browser profile or private window. Tabs sharing cookies represent the same participant. Opening a second tab transfers the active connection.
3. For phones on the same network, open the host page using the computer's reachable LAN address before sharing the QR. A localhost invitation only works on the same computer. If clipboard access is unavailable, select and copy the link shown.
4. Refresh either page. Check that names, host authority and room code stay the same. A disconnected lobby participant retains a seat for 60 seconds. Leaving explicitly releases it immediately. A departing host passes control to the earliest connected participant.
5. Start Game requires at least two connected competitors, releases offline lobby seats and closes competitive entry. The server shuffles players into balanced groups and gives everyone five seconds to see their group. A spectating host can follow Group 1.
6. Submit matching words with Enter or the arrow. Only your own words and group counts appear during play. For a quick check, have both players submit the same answer, then have one player add another valid word. Refresh mid-round to verify that the timer continues and accepted words return.
7. When time expires, expect 50 points each for the shared answer and 100 more for the unique answer. Check the word breakdown. After 15 seconds the next round begins automatically, or the group standings remain on screen if this was the last round. Home returns to the landing page. Leaving manually during a game forfeits access to that match, while a network disconnect allows recovery.

Set `COOKIE_SECURE=true` on HTTPS deployments and preserve the external Host header through the reverse proxy. The default supports local HTTP. Room state and the signing key live in one Node process and disappear on restart.

## Verify and serve

```sh
npm run typecheck
npm test
npm run build
npm run smoke
npm start
```

The smoke check runs a temporary built server on port 4182 by default. Stop other processes using your chosen port before running it. Set PORT in the process environment to override the port, for example `$env:PORT='8080'` in PowerShell. The example environment file is a reference. Node does not load it automatically.

For a single persistent Node service install with `npm ci` including dev dependencies, run `npm run build`, then use `npm start`. Keep package.json, production dependencies and the whole dist directory. Health endpoint `GET /health` returns JSON. Allow WebSocket upgrades on the same origin. Remote deployment and 100-player load testing are scheduled for Phase 5.

## Rules

Match revealed letters and length. GAME and CAKE both fit `_A_E`. A player may use each word once in a round. Invalid guesses cost nothing. The server accepts at most five attempts per player in a rolling second. Each word splits 100 points among its submitters in that group. Totals accumulate across rounds within the stage. Standings use exact totals, then exclusive word counts. Players still tied share a rank in this release.

## Local dictionary and licensing

The modified dictionary in [server/data](server/data) derives from [SCOWL 2020.12.07](https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07.orig.tar.gz). Copyright 2000–2018 Kevin Atkinson and contributing authors, including Copyright (c) J Ross Beresford 1993–1999. See the [complete copyright, permissions and third-party statements](server/data/SCOWL-Copyright.txt). Retain these notices with all copies. The production build copies the full notice with the modified dictionary. Space Grotesk and Barlow Condensed are served locally with license files copied from their Fontsource packages.

To regenerate the checked-in TSV, install tar and run `npm run dictionary`. The script checks the pinned SHA-256, extracts ordinary English, American and British word lists at tiers 10, 20, 35 and 40, excludes non-lowercase and non-ASCII entries before normalization, limits length to 3–8, filters [workplace exclusions](scripts/exclusions.txt) and keeps the earliest tier per word. Reuse a previously downloaded archive with `npm run dictionary -- --offline`. Rebuild and retest after changing the list.

See [architecture and verification notes](docs/ARCHITECTURE.md) for algorithms, actual results and limits.

## Roadmap

1. Foundation, dictionary and game algorithms — complete.
2. Rooms, lobby, invitation links, QR codes and sessions — implemented.
3. Timed gameplay, private submissions and results — implemented.
4. Tournament progression, spectators and champions.
5. Polish, browser and load testing, deployment and publication.
