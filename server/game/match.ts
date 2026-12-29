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
import { Tournament } from "./tournament.js";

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
  private end = 0;
  private groups: Round[] = [];
  private duels = new Map<number, Round>();
  private tournament: Tournament;
  private champion?: string;
  private watching = new Map<string, number>();
  private used = new Set<string>();
  private assignment = new Map<string, number>();
  constructor(
    private lobby: Lobby,
    private resources: Resources,
  ) {
    this.tournament = new Tournament(lobby.members, lobby.settings.difficulty);
    this.start = resources.now();
    this.stage([...this.tournament.stats.keys()]);
  }
  private stage(ids: string[]) {
    this.assignment.clear();
    this.watching.clear();
    this.duels.clear();
    this.index = 1;
    this.roundId = randomUUID();
    this.phase = "intro";
    const groups = allocate(ids);
    this.tournament.begin(groups);
    const patterns = this.draw(groups.length);
    this.groups = groups.map(
      (ids, i) =>
        new Round(
          ids.map((id) => {
            this.assignment.set(id, i);
            return {
              id,
              name: this.tournament.stats.get(id)!.name,
              units: 0,
              exclusive: 0,
            };
          }),
          patterns[i],
        ),
    );
    this.end = this.start + rules.introSeconds * 1000;
  }
  presence(room: Lobby) {
    if (this.phase !== "complete")
      this.tournament.presence(room.members, this.resources.now());
  }
  get size() {
    return this.groups.length;
  }
  get expired(){
    return this.phase==='complete'&&this.resources.now()-this.start>=30*60*1000
  }
  groupFor(id: string) {
    return this.watching.get(id) ?? this.assignment.get(id) ?? 0;
  }
  watch(id: string, group: number) {
    if (!Number.isInteger(group) || group < 1 || group > this.size)
      return "Invalid group.";
    if (
      this.assignment.has(id) &&
      (!this.duels.size ||
        this.duels
          .get(this.assignment.get(id)!)
          ?.roster.some((p) => p.id === id))
    )
      return "Competitors must stay in their group.";
    this.watching.set(id, group - 1);
    return null;
  }
  private draw(count: number) {
    const patterns = selectPatterns(
      this.resources.pools[this.tournament.current.difficulty],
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
  private finishRound() {
    this.groups.forEach((group, i) => {
      const duel = this.duels.get(i);
      if (this.duels.size && !duel) return;
      this.tournament.record(duel ?? group);
      if (this.index === this.lobby.settings.rounds)
        this.tournament.decide(i, group.roster, this.start, duel);
    });
    this.phase = "results";
    this.end = this.start + rules.resultsSeconds * 1000;
  }
  private resolveStage() {
    const pending = this.tournament.current.groups.flatMap((group, index) =>
      group.tied ? [{ index, ids: group.tied }] : [],
    );
    if (pending.length) {
      const patterns = this.draw(pending.length);
      pending.forEach(({ index, ids }, i) => {
        // Keep sudden-death scoring in independent ledgers.
        const roster = this.groups[index].roster
          .filter((p) => ids.includes(p.id))
          .map((p) => ({ ...p, units: 0, exclusive: 0 }));
        this.duels.set(index, new Round(roster, patterns[i]));
      });
      this.roundId = randomUUID();
      this.phase = "active";
      this.end = this.start + rules.suddenSeconds * 1000;
      return;
    }
    const next = this.tournament.progression(this.start);
    if (next.kind === "regroup") this.stage([...next.ids]);
    else {
      this.phase = "complete";
      if (next.kind === "champion") this.champion = next.id;
    }
  }
  // One deadline per room. Advance from the previous boundary to avoid accumulating timer drift.
  advance() {
    const now = this.resources.now();
    let changed = false;
    while (this.phase !== "complete" && now >= this.end) {
      changed = true;
      this.start = this.end;
      if (this.phase === "active") {
        this.finishRound();
      } else if (
        this.phase === "results" &&
        this.index === this.lobby.settings.rounds
      ) {
        this.resolveStage();
      } else {
        this.begin();
      }
    }
    return changed;
  }
  view(group: number): GameView {
    const current = this.groups[group];
    const duel = this.duels.get(group);
    const waiting = this.duels.size > 0 && !duel && this.phase === "active";
    const frame = {
      stage: this.tournament.current.stage,
      overview: this.tournament.history,
      sudden: !!duel,
      waiting,
      nextDifficulty: this.tournament.difficulty,
      champion: this.champion,
      statistics:
        this.phase === "complete"
          ? [...this.tournament.stats.values()]
          : undefined,
      group: group + 1,
      round: this.index,
      roundId: this.roundId,
      startedAt: this.start,
      deadline: this.end,
    };
    // Never serialize internal entries. Only the reveal branch includes a breakdown.
    if (this.phase === "intro")
      return { ...frame, phase: "intro", players: current.publicPlayers() };
    if (this.phase === "active" && !waiting) {
      const regular = current.publicPlayers();
      return {
        ...frame,
        phase: "active",
        pattern: (duel ?? current).pattern,
        players: duel
          ? duel.publicPlayers().map((p) => ({
              ...p,
              total: regular.find((m) => m.id === p.id)!.total,
            }))
          : regular,
      };
    }
    return {
      ...frame,
      phase: this.phase === "complete" ? "complete" : "results",
      duel: duel?.finish(),
      duelPattern: duel?.pattern,
      pattern: current.pattern,
      players: this.tournament.standings(group, current.finish()),
    };
  }
  own(id: string) {
    const group = this.groupFor(id);
    return {
      roundId: this.roundId,
      words: (this.duels.get(group) ?? this.groups[group]).words(id),
    };
  }
  submit(id: string, payload: unknown): WordReply {
    const group = this.assignment.get(id);
    if (group === undefined)
      return { error: "Spectators cannot submit words." };
    const now = this.resources.now();
    if (this.phase !== "active" || now >= this.end)
      return { error: "Submissions are closed." };
    const round = this.duels.size ? this.duels.get(group) : this.groups[group];
    if (!round?.roster.some((p) => p.id === id))
      return { error: "Only tied leaders can submit." };
    if (
      !payload ||
      typeof payload !== "object" ||
      !("roundId" in payload) ||
      payload.roundId !== this.roundId ||
      !("word" in payload)
    )
      return { error: "Invalid or expired round." };
    return round.submit(id, payload.word, this.resources.dictionary, now);
  }
}
