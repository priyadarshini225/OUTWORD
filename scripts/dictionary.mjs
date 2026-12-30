import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
const archive = ".tmp/scowl.tar.gz";
mkdirSync(".tmp", { recursive: true });
if (!process.argv.includes("--offline")) {
  const response = await fetch(
    "https://deb.debian.org/debian/pool/main/s/scowl/scowl_2020.12.07.orig.tar.gz",
  );
  if (!response.ok) throw Error(response.statusText);
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
}
if (
  createHash("sha256").update(readFileSync(archive)).digest("hex") !==
  "5587667caa20c4891390c2d42dbb4d5c4c3f41bee77af1457ece3ba23fb859cc"
)
  throw Error("Unexpected SCOWL archive");
const extract = (path) =>
  execFileSync("tar", ["-xOf", archive, "scowl-2020.12.07/" + path]);
// Only a trailing * denotes a prefix. Keep ordinary words like "analysis" and "button".
const exclusions = readFileSync("scripts/exclusions.txt", "utf8")
  .trim()
  .split(/\r?\n/);
const exact = new Set(exclusions);
const prefixes = exclusions
  .filter((term) => term.endsWith("*"))
  .map((term) => term.slice(0, -1));
function blocked(word) {
  return exact.has(word) || prefixes.some((prefix) => word.startsWith(prefix));
}
const words = new Map();
for (const tier of [10, 20, 35, 40])
  for (const dialect of ["english", "american", "british"]) {
    const source = extract("final/" + dialect + "-words." + tier).toString(
      "latin1",
    );
    for (const word of source.split(/\r?\n/)) {
      if (/^[a-z]{3,8}$/.test(word) && !blocked(word) && !words.has(word))
        words.set(word, tier);
    }
  }
// Reviewed exceptions are pinned so regeneration does not require a frequency download.
const reviewed = (kind) =>
  readFileSync("scripts/casual-" + kind + ".txt", "utf8")
    .trim()
    .split(/\r?\n/);
for (const word of reviewed("exclude")) {
  if (!words.delete(word)) throw Error("Unknown exclusion: " + word);
}
for (const word of reviewed("include")) {
  if (!/^[a-z]{3,8}$/.test(word) || blocked(word) || words.has(word))
    throw Error("Invalid addition: " + word);
  // Keep the existing common-word threshold independent of manual additions.
  words.set(word, 40);
}
mkdirSync("server/data", { recursive: true });
writeFileSync("server/data/SCOWL-Copyright.txt", extract("Copyright"));
writeFileSync(
  "server/data/words.tsv",
  Array.from(words, ([word, tier]) => word + "\t" + tier).join("\n") + "\n",
);
console.log(words.size, "entries");
