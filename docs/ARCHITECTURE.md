# OUTWORD architecture

## Final verification and deployment

The production server adds a restrictive Content Security Policy and standard browser security headers. `render.yaml` describes one Render web service with the production build and health check. Rooms, matches and the per-process signing key remain in memory; this configuration does not provide durable sessions or multi-instance coordination.

Vitest passed 45 tests across five files. See [the vocabulary review](DICTIONARY.md) for the production dictionary checks. The local Playwright check uses the built app, three isolated browser profiles and Chrome. It verified landing-page scrolling, answer tiles, section links and horizontal bounds at 320×568, 390×844, 768×1024, 1024×768 and 1280×820. The Join Game checks cover editing a six-character code, rejecting invalid input, retaining the nickname, submitting lowercase codes with Enter and joining through prefilled links. The tiles share one native text field for keyboard navigation and paste. The portal lights count characters only. The server verifies room access. The browser suite also exercised the guide, room creation and joining, a shared answer, private word restoration, results, spectator view, tie-break, champion and tournament overview at desktop and small mobile viewports. Axe reported zero violations in 28 screen checks using the wcag2a, wcag2aa and wcag21aa tags. Automated scans cover only part of accessibility.

The local WebSocket load run connected 100 players in 20 groups, including 10 reconnects, and completed the initial stage with no unexpected disconnects. It recorded 1,220 acknowledgments (1,020 accepted and 200 rejected), p50/p95/p99/max acknowledgment latency of 36.86/94.73/119.53/129.53 ms, 90 MiB peak sampled RSS and 26.39 ms event-loop-delay p99. The final reveal arrived 74 ms after the deadline. This is one local run, not a production capacity guarantee. Run the checks with `npm run e2e` and `npm run load`; the browser check needs Chrome, and `LOAD_PORT` overrides the load runner's default port.

Earlier phase verification sections below record results at each milestone. The current release checks above supersede those snapshots.

## Phase 4 tournament lifecycle

Match owns the shared clock and current group channels. Tournament owns stage history, player statistics, qualification eligibility and a single shuffled fallback order. No socket event accepts a score, group assignment or winner from a player. A new stage uses the existing balanced allocator, resets competitive units and exclusive counts, preserves the used-pattern set and increments difficulty up to Hard.

At the last regular deadline each group ranks eligible players by exact stage units, then exclusive count. Its qualification decision is included with the normal 15-second results. Tied groups then compete simultaneously on fresh patterns for 30 seconds. Other groups retain their previous results while waiting. Only the tied leaders have sudden-death ledgers. Each ledger records the first accepted server timestamp. Equal sudden-death points are resolved by exclusive count, earliest valid word, then preassigned order. No valid word counts as an infinite timestamp. One more 15-second reveal shows the deciding rule and word breakdown. Tie-break points never change the regular stage totals. The resolved winner takes first place.

A disconnect preserves answers and scores. The server excludes players offline for at least 60 seconds when deciding qualification. An explicit departure makes a player ineligible immediately. Before regrouping the server checks the announced qualifiers again and drops any forfeited seats without promoting previously eliminated players. A group with no qualifier contributes no seat. Zero remaining qualifiers ends the tournament without a champion. One wins without a one-player stage. If all sessions are gone the existing room cleanup releases the match after the recovery window.

### Spectating and statistics

The server keeps spectator choices separate from assignments. The `game:watch` event validates the group number and role and allows up to five requests per second per connection. It leaves the old group channel before joining the selected one. A spectator can resume the same selection on refresh. At a stage transition everyone is rebound before the next broadcast. Qualifiers receive their assigned group and everyone else initially follows Group 1. During a tie-break non-contenders may watch any group. Competitors cannot switch away from an active competition.

The overview shares group membership, ties and outcomes, never live private answers. The final statistics include all completed rounds, including sudden death, and show stage reached, accepted words, exclusive words and best single-round points. Statistics are for display only. Home exits the completed room.

### Phase 4 verification

All 40 Vitest tests in five files passed. Ten tournament tests include 100 simulated competitors through 20, four and one group, multiple rounds per stage, difficulty progression, score resets, simultaneous tie-breaks, scoreless fallback, expired hosts, zero or one eligible qualifier, spectator subscriptions, reconnects and attempts by eliminated players to submit.

TypeScript, the production build and the authenticated WebSocket smoke test passed. Headless Chrome ran a real-time tournament on the local production build with six isolated player profiles and a spectator host. The host changed groups and checked the overview. Two winners advanced to a Medium final while eliminated players watched. The winner and host saw the same champion. A separate three-player game tied two leaders, kept the third player out of sudden death, and resolved equal sudden-death points and exclusive counts by the first valid submission. These checks used desktop Chrome, including a 375-pixel mobile viewport.

## Phase 3 round lifecycle

The room registry freezes the connected roster and the game transport creates one Match per locked room. A match holds balanced group assignments, one server clock, the used pattern set and one Round per group. The game transport binds each peer to the public player ID from the authenticated registry. Neither the player ID nor the room code is accepted as authority in a word request.

| State | Server transition |
| --- | --- |
| Intro | Show group members for five seconds, keeping the first pattern private |
| Active | Accept words until the shared 60–120 second deadline |
| Results | Finalize each group once and display the breakdown for 15 seconds |
| Complete | Keep standings available for inspection after the configured last round |

One 100 ms server interval checks matches. Every submission also checks the deadline independently. A late interval cannot extend the submission window. Each transition uses the previous deadline as its base. The state machine can cross several boundaries after a delay without scoring twice. Each new round gets a fresh random ID and new Sets. Competitor totals and exclusive counts carry forward. Repeated reads of the results use the cached breakdown.

The client estimates server clock offset from the midpoint of a sync round trip on connection and every 15 seconds. It renders a local countdown. Network delay can affect the display and a guess must reach the server before expiry. No browser timestamps enter scoring.

### Event visibility

| Event | Scope and contents |
| --- | --- |
| `word:submit` | Client sends a round ID and word. Only that socket receives the acknowledgement. |
| `game:state` | Group snapshot on a phase transition or private restore on connection. Active snapshots contain the pattern, counts and completed stage points. Results include all submitted words, split counts, per-word values and rankings. |
| `game:words` | One socket receives its own accepted set on acceptance and reconnect. A spectator receives an empty list. |
| `game:count` | The matching room and group receive only the round ID, player ID and new count. |

The server rejects invalid roles, stale IDs, malformed input, mismatched patterns, unknown words and duplicates. A rolling five-attempt limit per second follows a competitor across reconnects. Leaving or losing a connection preserves the original answer sets for scoring. Explicit departure removes the socket's right to submit. Expiring the underlying room also drops its match.

### Phase 3 verification

Vitest passed 30 tests in four files. The seven new gameplay tests cover real authenticated sockets and a controllable server clock. They check privacy before and after reconnect, malformed submissions, concurrent scoring, attempt limits, exact deadline enforcement, delayed scheduler execution, automatic transitions, departure, staggered rooms and seven players across two groups. Type checking, production build and the authenticated WebSocket smoke test passed. Full tournament progression and a 100-player load test remain outside this phase.

Headless Chrome used separate host and guest profiles to play a one-round Hard game on the development server and a two-round Easy game from the production build. The production run used real 60-second rounds and 15-second results periods. Both players scored 150.00 in round one, then an exclusive word brought the guest to 250.00. The checks covered keyboard and button submission, duplicate feedback, refresh, private word recovery, a fresh second pattern, word-count reset, cumulative scoring and return home. Desktop and mobile widths included 1280, 375 and 320 pixels. A reduced viewport simulated keyboard space. Physical keyboard behavior on phones has not been verified.

## Phase 2 lifecycle

The browser first requests `GET /api/session`. The server sets a signed, random, HTTP-only SameSite Strict session cookie. HTTPS mode adds Secure and a host-only cookie prefix. The server checks the cookie at socket connection and rejects mismatched browser origins. A separate public UUID identifies each participant in the lobby. No cookie or private membership key appears in the shared view or invitation. Cookies represent browser profiles, so removing a user cannot block a new profile or device.

The typed `room:command` event accepts create, join, kick, leave or start. A runtime parser checks every command and reconstructs permitted fields. Names are Unicode-normalized, trimmed and checked case-insensitively. Capacity and name checks run synchronously with insertion to protect the last seat. Command acknowledgments return a user-facing error or null. A per-socket limit allows 30 room commands per ten seconds. It is a basic abuse safeguard and resets on reconnection.

Registry maps link codes and sessions to rooms. Socket.IO channels isolate snapshots by room code. Only the joining socket receives its public identity. The newest socket replaces an older connection before its disconnect handler can mark the new connection offline. Refresh and retry restore the authoritative snapshot. Clients retry with a bounded backoff.

Before launch, disconnected seats expire after 60 seconds. A one-second sweep and a check at connection time enforce expiry. Explicit departure triggers immediate removal. Host transfer prefers the longest-standing connected participant. Empty rooms are discarded. Start freezes connected participants only, requires two competitors, and rejects new joins. Locked rosters remain available for reconnection until everyone has been offline for the grace period or leaves.

## Phase 2 verification

Vitest passed 23 tests across three files, including eight integration tests against a listening Node server. Coverage includes invalid cookies and origins, malformed commands, nickname collisions, simultaneous requests for the last seat, room isolation, spectator capacity, unauthorized actions, removal, roster locking, replacement connections, seat expiry, host transfer and cleanup. Grace expiry was simulated by advancing the cleanup timestamp. TypeScript, the production build and the authenticated production WebSocket smoke check passed.

Headless Chrome checks ran against Vite and the built server with separate cookie stores. They covered creating a room, copying an invitation, decoding the displayed QR image and matching its contents to the clipboard, joining via the link, live roster changes, forced WebSocket closure and recovery, refresh, removal, blocked reentry and launch. Viewports included 1280×900, 375×812 and 320×568. These checks used temporary local browser tooling. A physical phone camera, internet hosting and 100 active clients have not been tested.

## Phase 1 service boundary

Express and Socket.IO share an HTTP server. Production serves only dist/client. The dictionary remains in dist/server/data and is resolved relative to the compiled module. Vite runs only during development. React displays a connection status after the server responds to an empty sync event with ready and a server timestamp. The server ignores sync payloads with arguments. No client gameplay events exist yet.

Shared TypeScript contracts avoid incompatible client and server event signatures. Runtime checks remain necessary for every incoming payload. The dictionary and scoring modules have no UI dependencies. Room handlers call these modules and send only authorized views to each socket.

## Dictionary and selection

The filtered SCOWL list contains 26,208 entries. Exact word membership uses a Set. Length indexes feed position masks that reveal between one and ceil(length / 3) letters. Each mask groups words by the letters at those positions. We keep counts instead of duplicating every possible answer per pattern. Pool construction consumes startup time to reduce work during rounds.

| Difficulty | Lengths | Answer range | Minimum tier 10 or 20 matches | Patterns |
| --- | --- | --- | --- | --- |
| Easy | 3–4 | 20–60 | 5 | 176 |
| Medium | 5–6 | 15–45 | 4 | 1,658 |
| Hard | 7–8 | 10–35 | 3 | 10,897 |

A draw prefers fresh patterns of one length within a band of ten consecutive answer counts. A random seed anchors the comparison of common matches, total matches and revealed positions. If no band holds enough patterns the draw widens across the level and uses previously seen patterns only after fresh options run out. The caller owns tournament history. Commonness is a proxy from SCOWL tiers. These thresholds need human playtesting. The filter reduces inappropriate words and proper nouns but may miss ambiguous entries or reject valid forms. Competitive input uses lowercase ASCII internally. Convert patterns to uppercase only for presentation.

## Competition

- Shuffle unique player IDs using Fisher–Yates and Node randomInt. Divide N players into ceil(N / 5) groups. Give each floor(N / groups) members, then one more to each of the first N mod groups groups. For 13 players this yields 5, 4 and 4.
- Count each accepted word once per player using Sets. Award 6,000 integer units divided by its group frequency. Sixty units equal one point, so all possible splits are exact. Three three-way splits total 100.00. Rank on units and round only for display.
- Filter out players who have been offline for at least 60 seconds at evaluation. Keep scores and submissions intact. Compare stage units, then exclusive count. Only tied leaders enter a 30-second sudden death. Compare sudden units, sudden exclusives, earliest server submission time, then lowest unique rank from a preassigned random permutation. Missing submissions have no time advantage. The tournament controller supplies server times and ranks.
- A group without eligible players contributes no qualifier. Zero qualifiers ends the competition without a champion, one wins directly and two or more regroup. The algorithms are pure decisions. Live disconnect handling, timeout scheduling and automatic transitions are coordinated by the room and match controllers.

## Phase 1 verification

Node 22.16.0 and npm 11.6.2 on Windows. A clean npm ci succeeded. Vitest passed 15 tests across two files, including all roster sizes 2–100, score sharing, qualification, grace expiry, input validation and five consecutive draws for 20 groups per level. TypeScript and the production build passed. The production smoke check confirmed HTML, JSON health, a 404 for the private word file and a Socket.IO sync over WebSocket.

Headless Chrome checked both Vite and production at 320×568, 390×844, 768×1024, 844×390 and 1280×800. The connection handshake and guide open and close worked and page dimensions fit each viewport. These checks used desktop browser emulation. Physical phone keyboards, actual multi-user capacity, host authorization and hosted connectivity remain unverified.
