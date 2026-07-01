import Phaser from "phaser";
import "./style.css";
import { createHudAdapter } from "./phaser/adapters/hud";
import { OfficeScene } from "./phaser/scenes/OfficeScene";

declare global {
  interface Window {
    __officeEscapeStartRequested?: boolean;
    __officeEscapeRequestStart?: () => void;
  }
}

const hud = createHudAdapter();
const scene = new OfficeScene(hud);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game-root",
  width: 960,
  height: 540,
  pixelArt: false,
  roundPixels: true,
  backgroundColor: "#111722",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 1120 },
      debug: false
    }
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene
};

const game = new Phaser.Game(config);

const requestStart = () => {
  window.__officeEscapeStartRequested = true;
  const officeScene = game.scene.getScene("office") as OfficeScene | null;
  if (officeScene?.isReady()) {
    window.__officeEscapeStartRequested = false;
    officeScene.startRun();
  }
};

window.__officeEscapeRequestStart = () => {
  window.__officeEscapeStartRequested = true;
  requestStart();
};

window.addEventListener("office-escape-start-requested", requestStart);
window.addEventListener("office-escape-scene-ready", () => {
  if (window.__officeEscapeStartRequested) {
    requestStart();
  }
});

if (window.__officeEscapeStartRequested) {
  requestStart();
}

window.setInterval(() => {
  if (window.__officeEscapeStartRequested) {
    requestStart();
  }
}, 100);
