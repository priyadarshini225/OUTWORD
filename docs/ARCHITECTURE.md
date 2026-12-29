# Phase 1 architecture

## Service boundary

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

## Verified locally

Node 22.16.0 and npm 11.6.2 on Windows. A clean npm ci succeeded. Vitest passed 15 tests across two files, including all roster sizes 2–100, score sharing, qualification, grace expiry, input validation and five consecutive draws for 20 groups per level. TypeScript and the production build passed. The production smoke check confirmed HTML, JSON health, a 404 for the private word file and a Socket.IO sync over WebSocket.

Headless Chrome checked both Vite and production at 320×568, 390×844, 768×1024, 844×390 and 1280×800. The connection handshake and guide open and close worked and page dimensions fit each viewport. These checks used desktop browser emulation. Physical phone keyboards, actual multi-user capacity, host authorization and hosted connectivity remain unverified.
