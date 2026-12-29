export const rules = {
  capacity: [2, 100],
  rounds: [1, 5],
  defaultRounds: 3,
  duration: [60, 120],
  groupSize: 5,
  introSeconds: 5,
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
  "game:state": (view: GameView) => void;
  "game:count": (update: {
    roundId: string;
    id: string;
    count: number;
  }) => void;
  "game:words": (own: { roundId: string; words: string[] }) => void;
  ready: (state: { serverTime: number }) => void;
  "room:state": (room: Lobby) => void;
  "room:identity": (id: string) => void;
  "room:exit": (reason: string) => void;
}
export interface ClientEvents {
  "game:watch": (group: number, reply: (error: string | null) => void) => void;
  "word:submit": (
    input: { roundId: string; word: string },
    reply: (result: WordReply) => void,
  ) => void;
  sync: () => void;
  "room:command": (
    command: Command,
    reply: (error: string | null) => void,
  ) => void;
}
export type WordReply = { word: string } | { error: string };
export interface PlayerLine {
  id: string;
  name: string;
  count: number;
  total: string;
}
export interface ResultLine extends PlayerLine {
  rank: number;
  points: string;
  answers: { word: string; shared: number; points: string }[];
}
export interface GroupSummary {
  members: { id: string; name: string }[];
  winner?: string;
  reason?: string;
  tied?: string[];
  empty?: boolean;
}
export interface StageSummary {
  stage: number;
  difficulty: Difficulty;
  groups: GroupSummary[];
}
export interface Performance {
  id: string;
  name: string;
  stage: number;
  words: number;
  exclusive: number;
  best: string;
}
interface Frame {
  overview: StageSummary[];
  sudden: boolean;
  waiting: boolean;
  champion?: string;
  statistics?: Performance[];
  duel?: ResultLine[];
  duelPattern?: string;
  nextDifficulty?: Difficulty;
  stage: number;
  round: number;
  roundId: string;
  group: number;
  deadline: number;
  startedAt: number;
}
export type GameView = Frame &
  (
    | { phase: "intro"; players: PlayerLine[] }
    | { phase: "active"; pattern: string; players: PlayerLine[] }
    | { phase: "results" | "complete"; pattern: string; players: ResultLine[] }
  );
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
