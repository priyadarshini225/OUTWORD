import type { GameView, Lobby, WordReply } from "../shared/contracts";
import type { Cue } from "./audio";

export function wordCue(reply: WordReply): Cue {
  return "word" in reply
    ? "valid"
    : reply.error === "Already submitted."
      ? "duplicate"
      : "invalid";
}

export function lobbyCue(
  before: Lobby | undefined,
  room: Lobby,
): Cue | undefined {
  if (room.locked || !before || before.code !== room.code) return;
  const existing = new Set(before.members.map((p) => p.id));
  if (room.members.some((p) => !existing.has(p.id))) return "join";
}

export function transitionCues(
  before: GameView | undefined,
  game: GameView,
  id: string,
): Cue[] {
  if (game.phase === "intro" && before?.roundId !== game.roundId)
    return ["start"];
  if (!before || before.phase === game.phase) return [];
  if (game.phase === "complete" && game.champion) return ["champion"];
  if (
    before.phase !== "active" ||
    game.phase !== "results" ||
    game.waiting ||
    before.roundId !== game.roundId
  )
    return [];
  const cues: Cue[] = ["time", "score"];
  const group = game.overview[game.stage - 1].groups[game.group - 1];
  // Only active competitors get a personal outcome, including in sudden death.
  if (before.players.some((player) => player.id === id)) {
    if (group.winner === id) cues.push("qualify");
    else if (
      group.winner ||
      group.empty ||
      (group.tied && !group.tied.includes(id))
    )
      cues.push("eliminate");
  }
  return cues;
}

export function clockCue(
  phase: GameView["phase"],
  seconds: number,
): Cue | undefined {
  if (seconds <= 0) return;
  if (phase === "intro" && seconds <= 3) return "count";
  if (phase === "active" && seconds <= 10) return "tick";
}
