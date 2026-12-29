import { randomUUID } from "node:crypto";
import {
  rules,
  type GameView,
  type Lobby,
  type WordReply,
  type Difficulty,
} from "../../shared/contracts.js";
import { selectPatterns, type buildPool } from "../dictionary/patterns.js";
import type { Dictionary } from "../dictionary/index.js";
import { allocate } from "./groups.js";
import { Round } from "./round.js";

export interface Resources {
  dictionary: Dictionary;
  pools: Record<Difficulty, ReturnType<typeof buildPool>>;
  now: () => number;
}
export class Match {
  private phase: GameView["phase"] = "intro";
  private index = 1;
  private roundId: string = randomUUID();
  private start: number;
  private end: number;
  private groups: Round[];
  private used = new Set<string>();
  private assignment = new Map<string, number>();
  constructor(
    private lobby: Lobby,
    private resources: Resources,
  ) {
    const roster = new Map(
      lobby.members.filter((m) => m.playing).map((m) => [m.id, m.name]),
    );
    const groups = allocate([...roster.keys()]);
    const patterns = this.draw(groups.length);
    this.groups = groups.map(
      (ids, i) =>
        new Round(
          ids.map((id) => {
            this.assignment.set(id, i);
            return { id, name: roster.get(id)!, units: 0, exclusive: 0 };
          }),
          patterns[i],
        ),
    );
    this.start = resources.now();
    this.end = this.start + rules.introSeconds * 1000;
  }
  get size() {
    return this.groups.length;
  }
  groupFor(id: string) {
    return this.assignment.get(id) ?? 0;
  }
  private draw(count: number) {
    const patterns = selectPatterns(
      this.resources.pools[this.lobby.settings.difficulty],
      count,
      this.used,
    );
    for (const pattern of patterns) this.used.add(pattern);
    return patterns;
  }
  private begin() {
    if (this.phase === "results") {
      this.index++;
      const patterns = this.draw(this.size);
      this.groups = this.groups.map(
        ({ roster }, i) => new Round(roster, patterns[i]),
      );
    }
    this.phase = "active";
    this.roundId = randomUUID();
    this.end = this.start + this.lobby.settings.duration * 1000;
  }
  // One deadline per room. Advance from the previous boundary to avoid accumulating timer drift.
  advance() {
    const now = this.resources.now();
    let changed = false;
    while (this.phase !== "complete" && now >= this.end) {
      changed = true;
      this.start = this.end;
      if (this.phase === "active") {
        for (const group of this.groups) group.finish();
        this.phase = "results";
        this.end = this.start + rules.resultsSeconds * 1000;
      } else if (
        this.phase === "results" &&
        this.index === this.lobby.settings.rounds
      ) {
        this.phase = "complete";
      } else {
        this.begin();
      }
    }
    return changed;
  }
  view(group: number): GameView {
    const current = this.groups[group];
    const frame = {
      stage: 1,
      group: group + 1,
      round: this.index,
      roundId: this.roundId,
      startedAt: this.start,
      deadline: this.end,
    };
    // Never serialize internal entries. Only the reveal branch includes a breakdown.
    if (this.phase === "intro")
      return { ...frame, phase: "intro", players: current.publicPlayers() };
    if (this.phase === "active")
      return {
        ...frame,
        phase: "active",
        pattern: current.pattern,
        players: current.publicPlayers(),
      };
    return {
      ...frame,
      phase: this.phase,
      pattern: current.pattern,
      players: current.finish(),
    };
  }
  own(id: string) {
    return {
      roundId: this.roundId,
      words: this.groups[this.groupFor(id)].words(id),
    };
  }
  submit(id: string, payload: unknown): WordReply {
    const group = this.assignment.get(id);
    if (group === undefined)
      return { error: "Spectators cannot submit words." };
    const now = this.resources.now();
    if (this.phase !== "active" || now >= this.end)
      return { error: "Submissions are closed." };
    if (
      !payload ||
      typeof payload !== "object" ||
      !("roundId" in payload) ||
      payload.roundId !== this.roundId ||
      !("word" in payload)
    )
      return { error: "Invalid or expired round." };
    return this.groups[group].submit(
      id,
      payload.word,
      this.resources.dictionary,
      now,
    );
  }
}
