import { rules } from "../../shared/contracts.js";
import type { Score } from "./scoring.js";
export interface Standing extends Score {
  id: string;
  disconnectedAt?: number;
  fallbackRank: number;
}
export interface SuddenScore extends Score {
  firstAt?: number;
}
function compare(a: Score, b: Score) {
  return b.units - a.units || b.exclusive - a.exclusive;
}

export function qualify(
  group: readonly Standing[],
  now: number,
  sudden?: ReadonlyMap<string, SuddenScore>,
) {
  const eligible = group
    .filter(
      (p) =>
        p.disconnectedAt === undefined ||
        now - p.disconnectedAt < rules.graceSeconds * 1000,
    )
    .sort(compare);
  if (!eligible.length) return { kind: "empty" } as const;
  const tied = eligible.filter((p) => compare(p, eligible[0]) === 0);
  if (tied.length === 1) return { kind: "winner", id: tied[0].id } as const;
  if (!sudden) return { kind: "sudden", ids: tied.map((p) => p.id) } as const;
  // Use a unique rank assigned by a single pre-tournament shuffle, never re-roll.
  const score = (id: string): SuddenScore =>
    sudden.get(id) ?? { units: 0, exclusive: 0 };
  tied.sort((a, b) => {
    const left = score(a.id),
      right = score(b.id);
    return (
      compare(left, right) ||
      (left.firstAt ?? Infinity) - (right.firstAt ?? Infinity) ||
      a.fallbackRank - b.fallbackRank
    );
  });
  const best = score(tied[0].id),
    second = score(tied[1].id);
  const reason =
    best.units !== second.units
      ? "Sudden-death points"
      : best.exclusive !== second.exclusive
        ? "Exclusive words in sudden death"
        : best.firstAt !== second.firstAt
          ? "Earliest valid word"
          : "Preassigned tie-break order";
  return { kind: "winner", id: tied[0].id, reason } as const;
}
export function advance(winners: readonly string[]) {
  if (!winners.length) return { kind: "ended" } as const;
  if (winners.length === 1)
    return { kind: "champion", id: winners[0] } as const;
  return { kind: "regroup", ids: winners } as const;
}
