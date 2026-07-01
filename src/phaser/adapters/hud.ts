import type { OfficeRunState } from "../../game/state";

export interface HudAdapter {
  showStart(): void;
  hideStart(): void;
  showEnd(title: string, kicker: string, scoreText: string): void;
  hideEnd(): void;
  update(state: OfficeRunState): void;
}

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing DOM element #${id}`);
  }
  return element as T;
};

export const createHudAdapter = (): HudAdapter => {
  const start = byId<HTMLElement>("start-screen");
  const end = byId<HTMLElement>("end-screen");
  const score = byId<HTMLElement>("score");
  const coffee = byId<HTMLElement>("coffee");
  const time = byId<HTMLElement>("time");
  const status = byId<HTMLElement>("status");
  const resultKicker = byId<HTMLElement>("result-kicker");
  const resultTitle = byId<HTMLElement>("result-title");
  const resultScore = byId<HTMLElement>("result-score");

  return {
    showStart: () => start.classList.add("is-active"),
    hideStart: () => start.classList.remove("is-active"),
    showEnd: (title, kicker, scoreText) => {
      resultTitle.textContent = title;
      resultKicker.textContent = kicker;
      resultScore.textContent = scoreText;
      end.classList.add("is-active");
    },
    hideEnd: () => end.classList.remove("is-active"),
    update: (state) => {
      score.textContent = `Score ${state.score}`;
      coffee.textContent = `Coffee ${state.coffee}`;
      time.textContent = `Time ${Math.max(0, Math.ceil(state.secondsLeft))}`;
      status.textContent = state.message;
    }
  };
};
