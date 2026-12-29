import { randomInt } from "node:crypto";
import { lengths, type Difficulty } from "../../shared/contracts.js";
import type { Dictionary } from "./index.js";
import { shuffled } from "../game/groups.js";
export const target = {
  Easy: [20, 60],
  Medium: [15, 45],
  Hard: [10, 35],
} as const;
interface Pattern {
  text: string;
  count: number;
  common: number;
}

// Enumerate position combinations once per length. Longer words can reveal more.
function masks(length: number) {
  const masks: number[][] = [];
  for (let bits = 1; bits < 2 ** length - 1; bits++) {
    const positions = Array.from({ length }, (_, i) => i).filter(
      (i) => bits & (1 << i),
    );
    if (positions.length <= Math.ceil(length / 3)) masks.push(positions);
  }
  return masks;
}
export function buildPool(dictionary: Dictionary, level: Difficulty) {
  const [min, max] = target[level];
  const pool: Pattern[] = [];
  for (const length of lengths[level]) {
    const words = dictionary.byLength.get(length)!;
    for (const positions of masks(length)) {
      const candidates = new Map<string, Pattern>();
      for (const word of words) {
        const key = positions.map((i) => word[i]).join("");
        let entry = candidates.get(key);
        if (!entry) {
          const letters = Array<string>(length).fill("_");
          for (const i of positions) letters[i] = word[i];
          entry = { text: letters.join(""), count: 0, common: 0 };
          candidates.set(key, entry);
        }
        entry.count++;
        if (dictionary.common.has(word)) entry.common++;
      }
      for (const entry of candidates.values()) {
        if (
          entry.count >= min &&
          entry.count <= max &&
          entry.common >= Math.ceil(min / 4)
        )
          pool.push(entry);
      }
    }
  }
  return pool;
}

export function selectPatterns(
  pool: readonly Pattern[],
  groups: number,
  used: ReadonlySet<string>,
) {
  if (!Number.isInteger(groups) || groups < 1 || groups > pool.length)
    throw Error("Insufficient patterns or invalid group count");
  const fresh = pool.filter((p) => !used.has(p.text));
  const available = fresh.length ? fresh : pool;
  // Prefer a single length and a narrow answer band even for a full 20-group draw.
  const bands = new Map<string, Pattern[]>();
  for (const pattern of available) {
    const key = pattern.text.length + "-" + Math.floor(pattern.count / 10);
    if (!bands.has(key)) bands.set(key, []);
    bands.get(key)!.push(pattern);
  }
  const viable = [...bands.values()].filter((band) => band.length >= groups);
  const candidates = viable.length
    ? viable[randomInt(viable.length)]
    : available;
  const seed = candidates[randomInt(candidates.length)];
  // Prefer unused patterns, then similar length, revealed letters, answer count and familiarity.
  const revealed = (p: Pattern) => p.text.replaceAll("_", "").length;
  const distance = (p: Pattern) =>
    Number(used.has(p.text)) * 1000 +
    Math.abs(p.text.length - seed.text.length) * 8 +
    Math.abs(revealed(p) - revealed(seed)) * 4 +
    Math.abs(p.count - seed.count) +
    Math.abs(p.common - seed.common) * 0.5;
  return shuffled(viable.length ? candidates : pool)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, groups)
    .map((p) => p.text);
}
