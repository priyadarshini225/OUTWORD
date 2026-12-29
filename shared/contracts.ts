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
}
export interface ClientEvents {
  sync: () => void;
}
