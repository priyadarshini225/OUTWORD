# OUTWORD

**Think fast. Find what others miss.**

OUTWORD is a browser word game for short team tournaments. Phase 1 of 5 includes the landing page, How to play guide, a live server connection and server-side game algorithms. Create Game and Join Game are disabled until Phase 2. There are no live matches yet.

## Run locally

Install Node.js 22.13 or later in the 22.x line and npm. From the project root run

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:3000). Check for the green connection indicator and open **How to play**. Escape or Got it closes the guide. Vite runs as middleware on the same HTTP server as Socket.IO. No database, API key or dictionary download is needed.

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

Match revealed letters and length. GAME and CAKE both fit _A_E. A player may use each word once in a round. Invalid guesses cost nothing. Each word splits 100 points among its submitters in that group. Totals accumulate within a stage. The leader advances and the next stage starts at zero. The last group determines the champion.

## Local dictionary and licensing

The modified dictionary in [server/data](server/data) derives from [SCOWL 2020.12.07](https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07.orig.tar.gz). Copyright 2000–2018 Kevin Atkinson and contributing authors, including Copyright (c) J Ross Beresford 1993–1999. See the [complete copyright, permissions and third-party statements](server/data/SCOWL-Copyright.txt). Retain these notices with all copies. The production build copies the full notice with the modified dictionary. Space Grotesk and Barlow Condensed are served locally with license files copied from their Fontsource packages.

To regenerate the checked-in TSV, install tar and run `npm run dictionary`. The script checks the pinned SHA-256, extracts ordinary English, American and British word lists at tiers 10, 20, 35 and 40, excludes non-lowercase and non-ASCII entries before normalization, limits length to 3–8, filters [workplace exclusions](scripts/exclusions.txt) and keeps the earliest tier per word. Reuse a previously downloaded archive with `npm run dictionary -- --offline`. Rebuild and retest after changing the list.

See [architecture and verification notes](docs/ARCHITECTURE.md) for algorithms, actual results and limits.

## Roadmap

1. Foundation, dictionary and game algorithms — complete.
2. Rooms, lobby, invitation links, QR codes and sessions.
3. Timed gameplay, private submissions and results.
4. Tournament progression, spectators and champions.
5. Polish, browser and load testing, deployment and publication.
