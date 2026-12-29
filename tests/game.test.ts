import { it, expect, describe } from "vitest";
import { allocate } from "../server/game/groups";
import { scoreGroup, displayPoints } from "../server/game/scoring";
import {
  qualify,
  advance,
  type Standing,
  type SuddenScore,
} from "../server/game/qualification";

it("balances each roster without loss, mutation or duplicates", () => {
  for (let size = 2; size <= 100; size++) {
    const ids = Array.from({ length: size }, (_, i) => String(i));
    const groups = allocate(ids);
    const sizes = groups.map((group) => group.length);
    expect(groups.length).toBe(Math.ceil(size / 5));
    expect(Math.max(...sizes)).toBeLessThanOrEqual(5);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(groups.flat().sort()).toEqual([...ids].sort());
  }
});
it("rejects invalid rosters", () => {
  for (const ids of [
    [],
    ["a"],
    ["a", "a"],
    Array.from({ length: 101 }, (_, i) => String(i)),
  ])
    expect(() => allocate(ids)).toThrow();
});
describe("exact scores", () => {
  it.each([1, 2, 3, 4, 5])("splits among %i submitters", (n) => {
    const result = scoreGroup(
      new Map(
        Array.from({ length: n }, (_, i) => [
          String(i),
          new Set(["game", "cake", "wave"]),
        ]),
      ),
    );
    expect(result.players.get("0")).toEqual({
      units: 18000 / n,
      exclusive: n === 1 ? 3 : 0,
    });
    expect(displayPoints(result.players.get("0")!.units)).toBe(
      (300 / n).toFixed(2),
    );
  });
  it("scores mixed, repeated and empty answers", () => {
    const result = scoreGroup(
      new Map([
        ["alice", new Set(["game", "game", "cake"])],
        ["bob", new Set(["game"])],
        ["sue", new Set<string>()],
      ]),
    );
    expect(result.players.get("alice")).toEqual({ units: 9000, exclusive: 1 });
    expect(result.players.get("sue")?.units).toBe(0);
    expect(result.counts.get("game")).toBe(2);
    expect(result.values.get("cake")).toBe(6000);
    expect(displayPoints(2000)).toBe("33.33");
  });
});
const a: Standing = { id: "a", units: 6000, exclusive: 0, fallbackRank: 1 };
const b = { ...a, id: "b", fallbackRank: 0 };
const winner = { kind: "winner", id: "a" };
it("ranks score before exclusives and isolates tied leaders", () => {
  expect(qualify([a, { ...b, units: 5999, exclusive: 1 }], 0)).toEqual(winner);
  expect(qualify([{ ...a, exclusive: 1 }, b], 0)).toEqual(winner);
  expect(qualify([a, b, { ...a, id: "c", units: 5 }], 0)).toEqual({
    kind: "sudden",
    ids: ["a", "b"],
  });
});
it("resolves sudden death by score, exclusive count, time, then preassigned order", () => {
  for (const [change, reason] of [
    [{ units: 7000 }, "Sudden-death points"],
    [{ exclusive: 1 }, "Exclusive words in sudden death"],
    [{ firstAt: 2 }, "Earliest valid word"],
  ] as const) {
    expect(
      qualify(
        [a, b],
        0,
        new Map<string, SuddenScore>([
          ["a", { ...a, ...change }],
          ["b", { ...b, firstAt: 3 }],
        ]),
      ),
    ).toEqual({ ...winner, reason });
  }
  expect(qualify([a, b], 0, new Map())).toEqual({
    kind: "winner",
    id: "b",
    reason: "Preassigned tie-break order",
  });
});
it("respects grace expiry and handles zero or one remaining qualifiers", () => {
  const offline = { ...a, disconnectedAt: 100 };
  expect(qualify([offline], 60099)).toEqual(winner);
  expect(qualify([offline], 60100)).toEqual({ kind: "empty" });
  expect(advance([])).toEqual({ kind: "ended" });
  expect(advance(["a"])).toEqual({ kind: "champion", id: "a" });
  expect(advance(["a", "b"]).kind).toBe("regroup");
});
