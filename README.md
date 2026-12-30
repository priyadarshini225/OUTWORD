# OUTWORD

**Think fast. Find what others miss.**

OUTWORD is a browser-based multiplayer word tournament for breaks and team events. Players race to find words that fit a partially revealed pattern; uncommon answers can be worth more when fewer people find them. Designed for short workplace breaks, OUTWORD requires no installation or registration and supports matches from 2 to 100 players, automatically grouping them from small teams to office-wide tournaments.

[Play the live game](https://outword.onrender.com/) · [View the repository](https://github.com/priyadarshini225/OUTWORD) · [Create a match](https://outword.onrender.com/#create)

![OUTWORD match setup and tournament preview](docs/match-setup.png)

## How to play

1. A host creates a match for **2–100 players**, chooses the number and length of rounds and the difficulty, and decides whether to play or spectate.
2. Players join with an invitation link or six-character room code. No account is needed.
3. During a round, everyone in a group sees the same pattern and timer. For `_A_E`, both `GAME` and `CAKE` are valid. Submit as many matching words as you can before time runs out.
4. Each valid word is worth 100 points, split among the players in that group who submitted it. If two players both find `GAME`, they each earn 50 points for it. A player can submit a word once per round; invalid guesses do not cost points.
5. Players are automatically divided into balanced groups of up to five, with group winners advancing to subsequent stages. Ties are resolved by exclusive word count, followed by a sudden-death round if necessary. Eliminated players can watch other groups; the final screen announces the champion and player stats.

Try a match with two separate browser profiles: tabs in the same profile share a participant session.

## Design and engineering choices

| Choice                                                                | Why it fits this game                                                                                                                                                                             |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **React and TypeScript** for the interface and shared event contracts | Keeps the interactive screens and client/server messages organized as the game grows.                                                                                                             |
| **Express and Socket.IO on one Node.js service**                      | Serves the app and real-time events from one origin, simplifying deployment and session handling.                                                                                                 |
| **Server-authoritative gameplay**                                     | The server validates each submission, owns deadlines and calculates scores and tournament progression. The browser displays the clock and game state but cannot decide the result.                |
| **Signed, HTTP-only browser sessions**                                | Players can join without creating accounts, and refreshes can restore their participant identity without putting session credentials in invitation links.                                         |
| **A bundled, curated dictionary**                                     | Word validation works without a third-party API or runtime download. The 26,208-word list is derived from SCOWL and reviewed for casual play.                                                     |
| **In-memory, single-process rooms**                                   | Keeps the assessment project straightforward to run and deploy without a database. The trade-off is that a server restart clears active matches and multiple service instances are not supported. |

The server ranks scores using integer units and converts them to points for display, so shared-word splits remain exact. For more detail on system boundaries, trade-offs and tournament rules, see the [architecture notes](docs/ARCHITECTURE.md).

## Run locally

Install **Node.js 22.13 or later in the 22.x line** and npm, then run from the project root:

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The development server runs the app and Socket.IO together. No database, API key or separate dictionary download is required.

## Verify

```sh
npm test
npm run typecheck
npm run build
npm run smoke
npm run e2e
npm run load
```

The browser check uses an installed Chrome browser and exercises the production build at desktop and mobile sizes. The load script exercises 100 WebSocket clients against a local server; it is not a guarantee of hosted capacity. See the [architecture notes](docs/ARCHITECTURE.md) for the latest recorded verification details.

## Deployment and limitations

The live app runs as a single Render web service configured by [render.yaml](render.yaml). For another HTTPS deployment, set `COOKIE_SECURE=true`, allow WebSocket upgrades on the same origin, and keep the service to one instance. Production build and start commands are `npm run build` and `npm start`.

Rooms, matches and the per-process signing key are held in memory. Restarting the service clears active games and sessions; durable recovery and horizontal scaling are not implemented. The Render Free service may take time to wake after inactivity, and hosted capacity has not been benchmarked.

## Dictionary and asset credits

The dictionary is derived from [SCOWL](https://wordlist.aspell.net/) under the terms in [SCOWL-Copyright.txt](server/data/SCOWL-Copyright.txt). See the [dictionary review](docs/DICTIONARY.md) for its editorial policy and regeneration instructions. Sound effects are derived from Kenney's CC0 packs; sources and license details are in [public/sounds/LICENSE.txt](public/sounds/LICENSE.txt). Space Grotesk and Barlow Condensed fonts are served locally with their license notices included in the production assets.
