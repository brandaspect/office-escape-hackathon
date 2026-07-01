export type RunStatus = "menu" | "playing" | "won" | "lost";

export interface OfficeRunState {
  status: RunStatus;
  score: number;
  coffee: number;
  secondsLeft: number;
  bestScore: number;
  message: string;
}

export const createInitialState = (): OfficeRunState => ({
  status: "menu",
  score: 0,
  coffee: 0,
  secondsLeft: 90,
  bestScore: Number(window.localStorage.getItem("officeEscapeBest") ?? 0),
  message: "Ready"
});

export const saveBestScore = (score: number): number => {
  const best = Math.max(score, Number(window.localStorage.getItem("officeEscapeBest") ?? 0));
  window.localStorage.setItem("officeEscapeBest", String(best));
  return best;
};
