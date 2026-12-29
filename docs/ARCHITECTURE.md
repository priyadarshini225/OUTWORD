# OUTWORD architecture

## Phase 2 lifecycle

The browser first requests `GET /api/session`. The server sets a signed, random, HTTP-only SameSite Strict session cookie. HTTPS mode adds Secure and a host-only cookie prefix. The server checks the cookie at socket connection and rejects mismatched browser origins. A separate public UUID identifies each participant in the lobby. No cookie or private membership key appears in the shared view or invitation. Cookies represent browser profiles, so removing a user cannot block a new profile or device.

The typed `room:command` event accepts create, join, kick, leave or start. A runtime parser checks every command and reconstructs permitted fields. Names are Unicode-normalized, trimmed and checked case-insensitively. Capacity and name checks run synchronously with insertion to protect the last seat. Command acknowledgments return a user-facing error or null. A per-socket limit allows 30 room commands per ten seconds. It is a basic abuse safeguard and resets on reconnection.

Registry maps link codes and sessions to rooms. Socket.IO channels isolate snapshots by room code. Only the joining socket receives its public identity. The newest socket replaces an older connection before its disconnect handler can mark the new connection offline. Refresh and retry restore the authoritative snapshot. Clients retry with a bounded backoff.

Before launch, disconnected seats expire after 60 seconds. A one-second sweep and a check at connection time enforce expiry. Explicit departure triggers immediate removal. Host transfer prefers the longest-standing connected participant. Empty rooms are discarded. Start freezes connected participants only, requires two competitors, and rejects new joins. Locked rosters remain available for reconnection until everyone has been offline for the grace period or leaves. Phase 3 will attach the match lifecycle at that boundary. No timers or simulated matches run in the lobby.

## Phase 2 verification

Vitest passed 23 tests across three files, including eight integration tests against a listening Node server. Coverage includes invalid cookies and origins, malformed commands, nickname collisions, simultaneous requests for the last seat, room isolation, spectator capacity, unauthorized actions, removal, roster locking, replacement connections, seat expiry, host transfer and cleanup. Grace expiry was simulated by advancing the cleanup timestamp. TypeScript, the production build and the authenticated production WebSocket smoke check passed.

Headless Chrome checks ran against Vite and the built server with separate cookie stores. They covered creating a room, copying an invitation, decoding the displayed QR image and matching its contents to the clipboard, joining via the link, live roster changes, forced WebSocket closure and recovery, refresh, removal, blocked reentry and launch. Viewports included 1280×900, 375×812 and 320×568. These checks used temporary local browser tooling. A physical phone camera, internet hosting and 100 active clients have not been tested.

## Phase 1 service boundary

Express and Socket.IO share an HTTP server. Production serves only dist/client. The dictionary remains in dist/server/data and is resolved relative to the compiled module. Vite runs only during development. React displays a connection status after the server responds to an empty sync event with ready and a server timestamp. The server ignores sync payloads with arguments. No client gameplay events exist yet.

Shared TypeScript contracts avoid incompatible client and server event signatures. Runtime checks remain necessary for every incoming payload. The dictionary and scoring modules have no UI dependencies. Future room handlers will call these modules and send only authorized views to each socket.

## Dictionary and selection

The filtered SCOWL list contains 26,409 entries. Exact word membership uses a Set. Length indexes feed position masks that reveal between one and ceil(length / 3) letters. Each mask groups words by the letters at those positions. We keep counts instead of duplicating every possible answer per pattern. Pool construction consumes startup time to reduce work during rounds.

| Difficulty | Lengths | Answer range | Minimum tier 10 or 20 matches | Patterns |
| --- | --- | --- | --- | --- |
| Easy | 3–4 | 20–60 | 5 | 184 |
| Medium | 5–6 | 15–45 | 4 | 1,664 |
| Hard | 7–8 | 10–35 | 3 | 10,902 |

A draw prefers fresh patterns of one length within a band of ten consecutive answer counts. A random seed anchors the comparison of common matches, total matches and revealed positions. If no band holds enough patterns the draw widens across the level and uses previously seen patterns only after fresh options run out. The caller owns tournament history. Commonness is a proxy from SCOWL tiers. These thresholds need human playtesting. The filter reduces inappropriate words and proper nouns but may miss ambiguous entries or reject valid forms. Competitive input uses lowercase ASCII internally. Convert patterns to uppercase only for presentation.

## Competition

- Shuffle unique player IDs using Fisher–Yates and Node randomInt. Divide N players into ceil(N / 5) groups. Give each floor(N / groups) members, then one more to each of the first N mod groups groups. For 13 players this yields 5, 4 and 4.
- Count each accepted word once per player using Sets. Award 6,000 integer units divided by its group frequency. Sixty units equal one point, so all possible splits are exact. Three three-way splits total 100.00. Rank on units and round only for display.
- Filter out players who have been offline for at least 60 seconds at evaluation. Keep scores and submissions intact. Compare stage units, then exclusive count. Only tied leaders enter a 30-second sudden death. Compare sudden units, sudden exclusives, earliest server submission time, then lowest unique rank from a preassigned random permutation. Missing submissions have no time advantage. The tournament controller will supply server times and ranks in Phase 4.
- A group without eligible players contributes no qualifier. Zero qualifiers ends the competition without a champion, one wins directly and two or more regroup. The algorithms are pure decisions. Live disconnect handling, timeout scheduling and automatic transitions belong to later phases.

## Phase 1 verification

Node 22.16.0 and npm 11.6.2 on Windows. A clean npm ci succeeded. Vitest passed 15 tests across two files, including all roster sizes 2–100, score sharing, qualification, grace expiry, input validation and five consecutive draws for 20 groups per level. TypeScript and the production build passed. The production smoke check confirmed HTML, JSON health, a 404 for the private word file and a Socket.IO sync over WebSocket.

Headless Chrome checked both Vite and production at 320×568, 390×844, 768×1024, 844×390 and 1280×800. The connection handshake and guide open and close worked and page dimensions fit each viewport. These checks used desktop browser emulation. Physical phone keyboards, actual multi-user capacity, host authorization and hosted connectivity remain unverified.
