# OUTWORD

**Think fast. Find what others miss.**

[Play OUTWORD](https://outword.onrender.com/) · [Set up a match](https://outword.onrender.com/#create) · [Mobile preview](docs/match-phone.png)

Compete with 2–100 players in a timed word tournament. Find words that fit the pattern, split points for shared answers and advance by winning your group.

![Match setup and live tournament path](docs/match-setup.png)

## Run locally

Install Node.js 22.13 or later in the 22.x line and npm. From the project root run

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:3000). Check for the green connection indicator and open **How to play**. Escape or Got it closes the guide. Vite runs as middleware on the same HTTP server as Socket.IO. No database, API key or dictionary download is needed.

## Play a tournament

1. Choose Create Game. Set a nickname, maximum players (2–100), rounds per stage (1–5), seconds per round (60–120), difficulty and role. A host who plays uses one seat. Spectating hosts need two other players.
2. Copy the invitation or use the six-character code in a separate browser profile or private window. Tabs sharing cookies represent the same participant. Opening a second tab transfers the active connection.
3. For phones on the same network, open the host page using the computer's reachable LAN address before sharing the QR. A localhost invitation only works on the same computer. If clipboard access is unavailable, select and copy the link shown.
4. Refresh either page. Check that names, host authority and room code stay the same. A disconnected lobby participant retains a seat for 60 seconds. Leaving explicitly releases it immediately. A departing host passes control to the earliest connected participant.
5. Start Game requires at least two connected competitors, releases offline lobby seats and closes competitive entry. The server shuffles players into balanced groups and gives everyone five seconds to see their group. Choose Tournament to see the group lineups and earlier winners. Spectators can select which live group to watch.
6. Submit matching words with Enter or the arrow. Only your own words and group counts appear during play. For a quick check, have both players submit the same answer, then have one player add another valid word. Refresh mid-round to verify that the timer continues and accepted words return.
   Use the speaker control in the header to mute or unmute effects; the preference is saved in that browser.
7. When time expires, expect 50 points each for the shared answer and 100 more for the unique answer. After 15 seconds play continues automatically. The final round of each stage also announces the group outcome during those 15 seconds.
8. For a multi-stage demo, use six competitors and one 60-second round per stage. The two groups of three each send one winner into a two-player final. Remaining players become spectators. On the results screen, choose a name in Player stats to review individual performance. Home exits the completed match.

Set `COOKIE_SECURE=true` on HTTPS deployments and preserve the external Host header through the reverse proxy. The default supports local HTTP. Room state and the signing key live in one Node process and disappear on restart.

## Verify and serve

```sh
npm run typecheck
npm test
npm run build
npm run smoke
npm run e2e
npm run load
npm start
```

The smoke check runs a temporary built server on port 4182 by default. Stop other processes using your chosen port before running it. Set PORT in the process environment to override the port, for example `$env:PORT='8080'` in PowerShell. The example environment file is a reference. Node does not load it automatically.

The browser check uses a local production build and installed Chrome; it exercises a tournament at desktop and mobile sizes and checks rendered screens with axe. The load check starts an isolated local server and 100 WebSocket clients. Set `LOAD_PORT` to change its default port 4196. These are local verification tools, not hosted-capacity guarantees.

For a single persistent Node service install with `npm ci` including dev dependencies, run `npm run build`, then use `npm start`. Keep package.json, production dependencies and the whole dist directory. Health endpoint `GET /health` returns JSON. Allow WebSocket upgrades on the same origin. [render.yaml](render.yaml) configures a single Render web service. Room, match and signing-key state are in memory, so restarts clear active sessions and multiple instances are not supported. The live app uses Render Free. It can take a minute to wake after inactivity. See [Render's free service limits](https://render.com/docs/free). Test the deployed URL with two separate browser profiles before a demo. Hosted capacity has not been benchmarked.

## Rules

Match revealed letters and length. GAME and CAKE both fit `_A_E`. A player may use each word once in a round. Invalid guesses cost nothing. The server accepts at most five attempts per player in a rolling second. Each word splits 100 points among its submitters in that group. Totals accumulate within the stage and reset on regrouping. Difficulty rises one level per stage up to Hard.

Each group advances its highest eligible scorer. Equal scores go to the player with more exclusive words across the stage. If the lead is still tied, only the tied players play a fresh 30-second pattern. The server compares sudden-death points, sudden-death exclusive words, earliest valid submission and finally a fixed random order assigned before play. The score table retains regular stage points. The group winner label and tie-break breakdown show who advances.

An explicit departure forfeits eligibility immediately. A network disconnect preserves submissions and grants 60 seconds of qualification grace. A group with no eligible winner sends nobody. One remaining qualifier wins immediately without a one-player group. Zero qualifiers ends play without a champion.

## Local dictionary and licensing

The modified dictionary in [server/data](server/data) derives from [SCOWL 2020.12.07](https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07.orig.tar.gz). Copyright 2000–2018 Kevin Atkinson and contributing authors, including Copyright (c) J Ross Beresford 1993–1999. See the [complete copyright, permissions and third-party statements](server/data/SCOWL-Copyright.txt). Retain these notices with all copies. The production build copies the full notice with the modified dictionary. Space Grotesk and Barlow Condensed are served locally with license files copied from their Fontsource packages. Sound effects are derived from Kenney's CC0 packs; see [their source and license notice](public/sounds/LICENSE.txt).

To regenerate the checked-in TSV, install tar and run `npm run dictionary`. The script checks the pinned SHA-256, extracts ordinary English, American and British word lists at tiers 10, 20, 35 and 40, excludes non-lowercase and non-ASCII entries before normalization, limits length to 3–8, filters [workplace exclusions](scripts/exclusions.txt) and keeps the earliest tier per word and applies the pinned casual vocabulary review. See [dictionary sources, editorial policy, notices and verification](docs/DICTIONARY.md). Reuse a previously downloaded archive with `npm run dictionary -- --offline`. Rebuild and retest after changing the list.

See [architecture and verification notes](docs/ARCHITECTURE.md) for algorithms, actual results and limits.

## Design and implementation

React renders views from server events. Shared TypeScript types describe commands and snapshots. Vite builds the client, and Express and Socket.IO share one origin for the signed session cookie and live events. The server owns deadlines, accepted words, scoring and qualification.

Match setup previews the bracket using the same [group sizing function](shared/groupSizes.ts) as the server. For N players, form ceil(N / 5) groups. Divide players evenly and assign the remainder one per group. The preview assumes a full room with one winner per group. Actual assignments use shuffled connected competitors at launch.

For a demo walkthrough and technical trade-offs see the [interview guide](docs/INTERVIEW.md).
