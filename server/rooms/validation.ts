import {
  rules,
  lengths,
  codeLetters,
  codeLength,
  nameLimit,
  type Command,
  type GameSettings,
} from "../../shared/contracts.js";

export class LobbyError extends Error {}
function record(input: unknown): input is Record<string, unknown> {
  return (
    !!input &&
    typeof input === "object" &&
    Object.getPrototypeOf(input) === Object.prototype
  );
}
function inRange(
  value: unknown,
  [min, max]: readonly [number, number],
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}
function settings(data: unknown): GameSettings {
  if (
    !record(data) ||
    !inRange(data.capacity, rules.capacity) ||
    !inRange(data.rounds, rules.rounds) ||
    !inRange(data.duration, rules.duration) ||
    typeof data.playingHost !== "boolean" ||
    typeof data.difficulty !== "string" ||
    !Object.hasOwn(lengths, data.difficulty)
  )
    throw new LobbyError("Check your game settings.");
  return {
    capacity: data.capacity,
    rounds: data.rounds,
    duration: data.duration,
    playingHost: data.playingHost,
    difficulty: data.difficulty as GameSettings["difficulty"],
  };
}
function nickname(input: unknown) {
  const name =
    typeof input === "string"
      ? input.normalize("NFKC").trim().replace(/ +/g, " ")
      : "";
  if (
    !name ||
    [...name].length > nameLimit ||
    !/^([\p{L}\p{N}])[\p{L}\p{M}\p{N} ._'’-]*$/u.test(name)
  )
    throw new LobbyError(
      "Use 1–24 characters and start with a letter or number.",
    );
  return name;
}
export function parseCommand(input: unknown): Command {
  if (record(input))
    switch (input.type) {
      case "create":
        return {
          type: "create",
          name: nickname(input.name),
          settings: settings(input.settings),
        };
      case "join": {
        const code =
          typeof input.code === "string" ? input.code.trim().toUpperCase() : "";
        if (
          code.length !== codeLength ||
          [...code].some((c) => !codeLetters.includes(c))
        )
          throw new LobbyError("Enter a valid six-character room code.");
        return { type: "join", code, name: nickname(input.name) };
      }
      case "kick":
        if (typeof input.id === "string") return { type: "kick", id: input.id };
        break;
      case "leave":
      case "start":
        return { type: input.type };
    }
  throw new LobbyError("Invalid room request.");
}
