import { expect, it } from "vitest";
import { loadWords, validateWord } from "../server/dictionary/index";
import {
  buildPool,
  selectPatterns,
  target,
} from "../server/dictionary/patterns";
import { lengths } from "../shared/contracts";
const dictionary = loadWords();
it("normalizes ASCII, protects accepted answers and rejects malformed input", () => {
  const accepted = new Set(["lake"]);
  const check = (input: unknown) =>
    validateWord(input, "_a_e", dictionary, accepted);
  for (const word of [
    "game",
    "cake",
    "lake",
    "wave",
    "gate",
    "safe",
    "cats",
    "played",
    "running",
    "colour",
    "color",
  ])
    expect(dictionary.words.has(word), word).toBe(true);
  for (const word of ["london", "january", "nasa", "etc", "shit"])
    expect(dictionary.words.has(word), word).toBe(false);
  expect(check(" GaMe ")).toEqual({ word: "game" });
  expect(check("LAKE")).toEqual({ error: "duplicate" });
  expect(check("cat")).toEqual({ error: "length" });
  expect(check("word")).toEqual({ error: "pattern" });
  expect(check("qaze")).toEqual({ error: "dictionary" });
  for (const bad of [null, {}, 42, "ca-e", "café", "Kate", ""])
    expect(check(bad)).toEqual({ error: "letters" });
  expect(accepted.size).toBe(1);
});
it.each(["Easy", "Medium", "Hard"] as const)(
  "balances %s across twenty groups and avoids reuse",
  (level) => {
    const pool = buildPool(dictionary, level);
    const [min, max] = target[level];
    expect(pool.length).toBeGreaterThanOrEqual(100);
    expect(
      pool.every(
        (p) =>
          p.count >= min && p.count <= max && p.common >= Math.ceil(min / 4),
      ),
    ).toBe(true);
    const used = new Set<string>();
    for (let round = 0; round < 5; round++) {
      const patterns = selectPatterns(pool, 20, used);
      const counts = pool
        .filter((p) => patterns.includes(p.text))
        .map((p) => p.count);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThan(10);
      expect(new Set(patterns.map((p) => p.length)).size).toBe(1);
      for (const pattern of patterns) {
        expect(used.has(pattern)).toBe(false);
        used.add(pattern);
        expect(lengths[level]).toContain(pattern.length);
        expect(pattern).toMatch(/[a-z]/);
        expect(pattern).toContain("_");
      }
      const sample = patterns[0];
      const match = new RegExp("^" + sample.replaceAll("_", ".") + "$");
      const count = dictionary.byLength
        .get(sample.length)!
        .filter((word) => match.test(word)).length;
      expect(count).toBe(pool.find((p) => p.text === sample)?.count);
    }
    expect(
      new Set(selectPatterns(pool, 20, new Set(pool.map((p) => p.text)))).size,
    ).toBe(20);
  },
);
