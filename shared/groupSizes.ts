import { rules } from "./contracts.js";
export function groupSizes(players: number) {
  const count = Math.ceil(players / rules.groupSize);
  const base = Math.floor(players / count);
  return Array.from(
    { length: count },
    (_, i) => base + Number(i < players % count),
  );
}
