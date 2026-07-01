import Phaser from "phaser";
import "./style.css";
import { createHudAdapter } from "./phaser/adapters/hud";
import { OfficeScene } from "./phaser/scenes/OfficeScene";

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

new Phaser.Game(config);

document.getElementById("start-button")?.addEventListener("click", () => scene.startRun());
document.getElementById("restart-button")?.addEventListener("click", () => scene.startRun());
window.addEventListener("keydown", (event) => {
  const overlayIsActive = document.querySelector("#start-screen.is-active, #end-screen.is-active");
  if (event.code === "Enter" && overlayIsActive) {
    event.preventDefault();
    scene.startRun();
  }
});
