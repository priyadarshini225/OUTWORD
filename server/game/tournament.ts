import {
  lengths,
  rules,
  type Difficulty,
  type GroupSummary,
  type Participant,
  type Performance,
  type ResultLine,
  type StageSummary,
} from "../../shared/contracts.js";
import { shuffled } from "./groups.js";
import { advance, qualify, type SuddenScore } from "./qualification.js";
import type { Competitor, Round } from "./round.js";

export class Tournament {
  readonly history: StageSummary[] = [];
  readonly stats = new Map<string, Performance>();
  private fallback = new Map<string, number>();
  private offline = new Map<string, number>();
  private left = new Set<string>();
  constructor(
    players: Participant[],
    private starting: Difficulty,
  ) {
    shuffled(players.filter((p) => p.playing)).forEach(({ id, name }, rank) => {
      this.fallback.set(id, rank);
      this.stats.set(id, {
        id,
        name,
        words: 0,
        exclusive: 0,
        best: "0.00",
        stage: 1,
      });
    });
  }
  get current() {
    return this.history[this.history.length - 1];
  }
  get difficulty() {
    const levels = Object.keys(lengths) as Difficulty[];
    return levels[
      Math.min(
        levels.length - 1,
        levels.indexOf(this.starting) + this.history.length,
      )
    ];
  }
  // An explicit departure forfeits eligibility immediately. An interrupted connection gets grace.
  presence(members: Participant[], now: number) {
    const live = new Map(members.map((p) => [p.id, p.connected]));
    for (const id of this.stats.keys()) {
      if (!live.has(id)) this.left.add(id);
      else if (live.get(id)) this.offline.delete(id);
      else if (!this.offline.has(id)) this.offline.set(id, now);
    }
  }
  eligible(id: string, at: number) {
    const lost = this.offline.get(id);
    return (
      !this.left.has(id) &&
      (lost === undefined || at - lost < rules.graceSeconds * 1000)
    );
  }
  begin(groups: string[][]) {
    const stage = this.history.length + 1;
    const summaries = groups.map((ids) => ({
      members: ids.map((id) => {
        const entry = this.stats.get(id)!;
        entry.stage = stage;
        return { id, name: entry.name };
      }),
    }));
    this.history.push({
      stage,
      difficulty: this.difficulty,
      groups: summaries,
    });
  }
  record(round: Round) {
    for (const line of round.finish()) {
      const stats = this.stats.get(line.id)!;
      stats.words += line.count;
      stats.exclusive += line.answers.filter((a) => a.shared === 1).length;
      // Display-only statistic. Competitive comparisons always use integer units.
      if (Number(line.points) > Number(stats.best)) stats.best = line.points;
    }
  }
  decide(index: number, roster: Competitor[], at: number, duel?: Round) {
    const group: GroupSummary = this.current.groups[index];
    const contenders = roster.filter(
      (p) => this.eligible(p.id, at) && (!duel || group.tied?.includes(p.id)),
    );
    const standings = contenders.map((p) => ({
      ...p,
      fallbackRank: this.fallback.get(p.id)!,
    }));
    let scores: Map<string, SuddenScore> | undefined;
    if (duel) {
      scores = new Map(
        duel.roster.map((p) => [
          p.id,
          {
            units: p.units,
            exclusive: p.exclusive,
            firstAt: duel.firstAt(p.id),
          },
        ]),
      );
    }
    const result = qualify(standings, at, scores);
    delete group.tied;
    if (result.kind === "sudden") group.tied = result.ids;
    else if (result.kind === "empty") group.empty = true;
    else {
      group.winner = result.id;
      if (duel) group.reason = result.reason ?? "Sole eligible tied player";
      else {
        const winner = standings.find((p) => p.id === result.id)!;
        if (
          roster.some((p) => p.units > winner.units && !this.eligible(p.id, at))
        )
          group.reason = "Qualification eligibility";
        else if (
          standings.some((p) => p.id !== winner.id && p.units === winner.units)
        )
          group.reason = "Exclusive words across the stage";
      }
    }
  }
  standings(index: number, lines: ResultLine[]) {
    const winner = this.current.groups[index].winner;
    if (!winner) return lines;
    // Qualification resolves first place without adding tie-break points to stage scores.
    const ordered = [...lines].sort(
      (a, b) => Number(b.id === winner) - Number(a.id === winner),
    );
    let rank = 1;
    return ordered.map((line, i) => {
      if (i === 1 || (i > 1 && ordered[i - 1].rank !== line.rank)) rank = i + 1;
      return { ...line, rank };
    });
  }
  progression(at: number) {
    const winners: string[] = [];
    for (const group of this.current.groups) {
      if (!group.winner) continue;
      if (this.eligible(group.winner, at)) winners.push(group.winner);
      else {
        delete group.winner;
        delete group.reason;
        group.empty = true;
      }
    }
    return advance(winners);
  }
}
