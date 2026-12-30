import { expect, it } from "vitest";
import {
  defaults,
  type Lobby,
  type GameView,
  type GroupSummary,
} from "../shared/contracts";
import {
  clockCue,
  lobbyCue,
  transitionCues,
  wordCue,
} from "../client/soundEvents";

const player = { id: "me", name: "Alex", count: 0, total: "0" };
const joined = { ...player, playing: true, connected: true };
const lobby: Lobby = {
  code: "ABC234",
  settings: defaults,
  locked: false,
  hostId: "me",
  members: [joined],
};
const frame = {
  stage: 1,
  round: 1,
  roundId: "one",
  startedAt: 0,
  deadline: 60000,
  sudden: false,
  waiting: false,
  group: 1,
  overview: [],
};
const active: GameView = {
  ...frame,
  phase: "active",
  pattern: "_a_e",
  players: [player],
};
function results(outcome: Partial<GroupSummary>): GameView {
  return {
    ...frame,
    phase: "results",
    pattern: "_a_e",
    players: [],
    overview: [
      {
        stage: 1,
        difficulty: "Easy",
        groups: [{ members: [player], ...outcome }],
      },
    ],
  };
}

it("ignores initial rosters, reconnects and repeated room snapshots", () => {
  expect(lobbyCue(undefined, lobby)).toBeUndefined();
  expect(
    lobbyCue({ ...lobby, members: [{ ...joined, connected: false }] }, lobby),
  ).toBeUndefined();
  expect(
    lobbyCue(lobby, {
      ...lobby,
      members: [joined, { ...joined, id: "other" }],
    }),
  ).toBe("join");
});
it("uses one countdown cue per displayed second", () => {
  for (let second = 60; second >= 0; second--) {
    expect(clockCue("active", second)).toBe(
      second >= 1 && second <= 10 ? "tick" : undefined,
    );
    expect(clockCue("intro", second)).toBe(
      second >= 1 && second <= 3 ? "count" : undefined,
    );
    expect(clockCue("results", second)).toBeUndefined();
  }
});
it("distinguishes duplicate guesses from invalid answers", () => {
  expect(wordCue({ word: "game" })).toBe("valid");
  expect(wordCue({ error: "Already submitted." })).toBe("duplicate");
  expect(wordCue({ error: "Word not found." })).toBe("invalid");
});
it("avoids personal outcome sounds for spectators and pending ties", () => {
  const show = ["time", "score"];
  const won = results({ winner: "me" });
  expect(transitionCues(active, won, "me")).toEqual([...show, "qualify"]);
  expect(transitionCues(active, won, "observer")).toEqual(show);
  expect(
    transitionCues(active, results({ tied: ["me", "other"] }), "me"),
  ).toEqual(show);
  expect(
    transitionCues(active, results({ tied: ["other", "third"] }), "me"),
  ).toEqual([...show, "eliminate"]);
  expect(transitionCues(active, results({ winner: "other" }), "me")).toEqual([
    ...show,
    "eliminate",
  ]);
});
it("does not replay reveals on restore, spectator switches or duplicate snapshots", () => {
  const won = results({ winner: "me" });
  expect(transitionCues(undefined, won, "me")).toEqual([]);
  expect(transitionCues(won, won, "me")).toEqual([]);
  expect(transitionCues(active, { ...won, waiting: true }, "me")).toEqual([]);
  expect(transitionCues(active, { ...won, roundId: "other" }, "me")).toEqual(
    [],
  );
  expect(
    transitionCues(
      won,
      {
        ...won,
        phase: "complete",
        pattern: "_a_e",
        players: [],
        champion: "me",
      },
      "me",
    ),
  ).toEqual(["champion"]);
});
