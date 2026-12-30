# Demonstrating OUTWORD

## Two-minute walkthrough

Open the app in two independent browser profiles. Create a match as a player with six seats, Easy difficulty, one round and 60 seconds. Point out how six players would split into two groups of three. Use the invitation in the second profile. Start with two connected players to show the difference between configured capacity and the actual field.

Enter a matching word in the first window. The other player sees the count while the answer stays private. Enter the same word there and add a different valid answer in the first window. Refresh the second window before time expires. The original deadline and accepted word should return. At reveal each player earns 50 for the shared answer. The first player earns another 100 and becomes champion after results. For a tie-break demo, omit the extra answer and let only one player score in the tie-break.

## Decisions worth explaining

- **Why an authoritative server?** Browser clocks differ and inputs can be forged. Each submission carries a round ID. The server checks the session, current round, deadline, eligibility, rate, pattern, dictionary and duplicates. The client displays the remaining time and decides no scores.
- **How do shared answers stay fair?** Each word is worth 6,000 internal units. Every possible divisor from one to five divides that evenly. Divide the total by 60 for display. Three three-way shares sum to exactly 100 points.
- **Why precompute patterns?** Indexing answer counts at startup keeps selection cheap during play. Common-word minima prevent patterns filled entirely with rare answers. The vocabulary review adds an editorial check that raw frequency cannot provide.
- **What happens after a disconnect?** A signed cookie reconnects the browser to its participant. A fresh socket replaces the previous socket. After 60 seconds offline the player loses qualification eligibility at evaluation. An explicit exit forfeits immediately.
- **What would scaling change?** One process can make decisions in order without coordinating independent clocks. A restart loses state. Multiple replicas would need durable snapshots, coordinated event delivery and one authority for each room's timers and score updates.
- **What did the load test prove?** The local harness plays a real stage, checks 51 count updates per client, restores ten connections and verifies the exact 20 players who advance. It does not measure wide-area network latency or free-host capacity.

## Interface principles

Make the current decision visible. Setup previews group sizes and playing time. The lobby highlights the invitation and who is present. Gameplay keeps the pattern, remaining time and input together. Results explain shared points and the reason a winner advances. Preserve these priorities on small screens and respect reduced motion.
