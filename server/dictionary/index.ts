import { readFileSync } from "node:fs";
import { lengths } from "../../shared/contracts.js";
export function loadWords() {
  const words = new Set<string>(),
    common = new Set<string>();
  const byLength = new Map<number, string[]>();
  for (const size of Object.values(lengths).flat()) byLength.set(size, []);
  const source = readFileSync(
    new URL("../data/words.tsv", import.meta.url),
    "utf8",
  );
  for (const line of source.trim().split(/\r?\n/)) {
    const [word, tier] = line.split("\t");
    if (
      !/^[a-z]{3,8}$/.test(word) ||
      !["10", "20", "35", "40"].includes(tier) ||
      words.has(word)
    )
      throw Error("Invalid dictionary row");
    words.add(word);
    if (Number(tier) <= 20) common.add(word);
    byLength.get(word.length)!.push(word);
  }
  return { words, common, byLength };
}
export type Dictionary = ReturnType<typeof loadWords>;
export function validateWord(
  input: unknown,
  pattern: string,
  dictionary: Dictionary,
  accepted: ReadonlySet<string>,
) {
  if (
    typeof input !== "string" ||
    input.length > 32 ||
    !/^[a-zA-Z]+$/.test(input.trim())
  )
    return { error: "letters" } as const;
  const word = input.trim().toLowerCase();
  if (word.length !== pattern.length) return { error: "length" } as const;
  if ([...pattern].some((letter, i) => letter !== "_" && letter !== word[i]))
    return { error: "pattern" } as const;
  if (!dictionary.words.has(word)) return { error: "dictionary" } as const;
  if (accepted.has(word)) return { error: "duplicate" } as const;
  return { word } as const;
}
