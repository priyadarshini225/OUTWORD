import type {
  PlayerLine,
  ResultLine,
  WordReply,
} from "../../shared/contracts.js";
import { validateWord, type Dictionary } from "../dictionary/index.js";
import { scoreGroup, displayPoints } from "./scoring.js";

export interface Competitor {
  id: string;
  name: string;
  units: number;
  exclusive: number;
}
const reasons = {
  letters: "Use English letters only.",
  length: "Check the word length.",
  pattern: "That word doesn’t match the pattern.",
  dictionary: "Word not found.",
  duplicate: "Already submitted.",
};

export class Round {
  private entries = new Map<string, Set<string>>();
  private attempts = new Map<string, number[]>();
  private first = new Map<string, number>();
  private results?: ResultLine[];
  constructor(
    readonly roster: Competitor[],
    readonly pattern: string,
  ) {
    for (const p of roster) this.entries.set(p.id, new Set());
  }
  words(id: string) {
    return [...(this.entries.get(id) ?? [])];
  }
  publicPlayers(): PlayerLine[] {
    return this.roster.map(({ id, name, units }) => ({
      id,
      name,
      count: this.entries.get(id)!.size,
      total: displayPoints(units),
    }));
  }
  submit(
    id: string,
    input: unknown,
    dictionary: Dictionary,
    now: number,
  ): WordReply {
    const accepted = this.entries.get(id);
    if (!accepted || this.results) return { error: "Submissions are closed." };
    // Track attempts per player, including invalid guesses, across reconnects.
    const recent = (this.attempts.get(id) ?? []).filter((t) => now - t < 1000);
    if (recent.length >= 5) return { error: "Slow down for a moment." };
    recent.push(now);
    this.attempts.set(id, recent);
    const result = validateWord(input, this.pattern, dictionary, accepted);
    if (result.error) return { error: reasons[result.error] };
    accepted.add(result.word);
    if (accepted.size === 1) this.first.set(id, now);
    return { word: result.word };
  }
  firstAt(id: string) {
    return this.first.get(id);
  }
  finish() {
    if (this.results) return this.results;
    const { counts, values, players } = scoreGroup(this.entries);
    for (const player of this.roster) {
      const score = players.get(player.id)!;
      player.units += score.units;
      player.exclusive += score.exclusive;
    }
    const ordered = [...this.roster].sort(
      (a, b) => b.units - a.units || b.exclusive - a.exclusive,
    );
    let rank = 1;
    this.results = ordered.map(({ id, name, units, exclusive }, i) => {
      const previous = ordered[i - 1];
      if (
        previous &&
        (previous.units !== units || previous.exclusive !== exclusive)
      )
        rank = i + 1;
      const answers = this.words(id).map((word) => ({
        word,
        shared: counts.get(word)!,
        points: displayPoints(values.get(word)!),
      }));
      return {
        id,
        name,
        rank,
        count: answers.length,
        answers,
        points: displayPoints(players.get(id)!.units),
        total: displayPoints(units),
      };
    });
    return this.results;
  }
}
