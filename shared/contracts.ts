export const rules = {
  capacity: [2, 100],
  rounds: [1, 5],
  defaultRounds: 3,
  duration: [60, 120],
  groupSize: 5,
  resultsSeconds: 15,
  suddenSeconds: 30,
  graceSeconds: 60,
} as const;
export const lengths = { Easy: [3, 4], Medium: [5, 6], Hard: [7, 8] } as const;
export type Difficulty = keyof typeof lengths;
export interface GameSettings {
  capacity: number;
  rounds: number;
  duration: number;
  difficulty: Difficulty;
  playingHost: boolean;
}
export interface ServerEvents {
  ready: (state: { serverTime: number }) => void;
  "room:state": (room: Lobby) => void;
  "room:identity": (id: string) => void;
  "room:exit": (reason: string) => void;
}
export interface ClientEvents {
  sync: () => void;
  "room:command": (
    command: Command,
    reply: (error: string | null) => void,
  ) => void;
}
export type Command =
  | { type: "create"; name: string; settings: GameSettings }
  | { type: "join"; name: string; code: string }
  | { type: "kick"; id: string }
  | { type: "start" | "leave" };
export interface Participant {
  id: string;
  name: string;
  playing: boolean;
  connected: boolean;
}
export interface Lobby {
  code: string;
  settings: GameSettings;
  hostId: string;
  locked: boolean;
  members: Participant[];
}
export const codeLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const codeLength = 6;
export const nameLimit = 24;
export const defaults: GameSettings = {
  capacity: 20,
  rounds: rules.defaultRounds,
  duration: 90,
  difficulty: "Easy",
  playingHost: true,
};
