import { rules } from "../../shared/contracts.js";
// 60 is divisible by every possible sharing count in a five-player group.
export const unitsPerPoint = 60;
export const displayPoints = (units: number) =>
  (units / unitsPerPoint).toFixed(2);
export interface Score {
  units: number;
  exclusive: number;
}
export function scoreGroup(entries: ReadonlyMap<string, ReadonlySet<string>>) {
  if (entries.size > rules.groupSize) throw Error("Group exceeds capacity");
  const counts = new Map<string, number>();
  for (const words of entries.values())
    for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  const players = new Map<string, Score>();
  const values = new Map<string, number>();
  for (const [word, count] of counts)
    values.set(word, (100 * unitsPerPoint) / count);
  for (const [id, words] of entries) {
    let units = 0,
      exclusive = 0;
    for (const word of words) {
      units += values.get(word)!;
      if (counts.get(word) === 1) exclusive++;
    }
    players.set(id, { units, exclusive });
  }
  return { counts, values, players };
}
