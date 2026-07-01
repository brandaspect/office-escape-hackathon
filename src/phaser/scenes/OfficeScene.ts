import Phaser from "phaser";
import { createInitialState, saveBestScore, type OfficeRunState } from "../../game/state";
import type { HudAdapter } from "../adapters/hud";

const WORLD_WIDTH = 4820;
const FLOOR_Y = 492;
const PLAYER_START = { x: 120, y: 410 };

type SpriteGroup = Phaser.Physics.Arcade.StaticGroup;
type StartWindow = Window & { __officeEscapeStartRequested?: boolean };

export class OfficeScene extends Phaser.Scene {
  private state: OfficeRunState = createInitialState();
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private player!: Phaser.Physics.Arcade.Sprite;
  private platforms!: SpriteGroup;
  private collectibles!: Phaser.Physics.Arcade.Group;
  private hazards!: Phaser.Physics.Arcade.Group;
  private exit!: Phaser.Physics.Arcade.Image;
  private lastGrounded = false;
  private elapsed = 0;
  private pendingStart = false;
  private readonly hud: HudAdapter;

  constructor(hud: HudAdapter) {
    super("office");
    this.hud = hud;
  }

  preload() {
    this.load.image("office-bg", "/assets/environment/office-background.png");
    this.load.spritesheet("hero", "/assets/characters/office-hero.png", {
      frameWidth: 480,
      frameHeight: 819
    });
    this.load.image("coffee", "/assets/environment/props/coffee.png");
    this.load.image("access-pass", "/assets/environment/props/access-pass.png");
    this.load.image("paper-stack", "/assets/environment/props/paper-stack.png");
    this.load.image("printer", "/assets/environment/props/printer.png");
    this.load.image("chair", "/assets/environment/props/chair.png");
    this.load.image("box", "/assets/environment/props/box.png");
    this.load.image("file-cabinet", "/assets/environment/props/file-cabinet.png");
    this.load.image("elevator", "/assets/environment/props/elevator.png");
    this.load.image("laptop", "/assets/environment/props/laptop.png");
  }

  create() {
    this.cameras.main.setBackgroundColor("#151820");
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, 540);

    this.addBackdrop();
    this.createAnimations();
    this.createPlatforms();
    this.createSetDressing();
    this.createCollectibles();
    this.createHazards();
    this.createExit();
    this.createPlayer();

    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.hazards, this.platforms);
    this.physics.add.overlap(this.player, this.collectibles, (_, item) => this.collectItem(item as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.player, this.hazards, (_, hazard) => this.hitHazard(hazard as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.player, this.exit, () => this.finishRun(true));

    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, 540);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    this.resetToMenu();
    window.dispatchEvent(new CustomEvent("office-escape-scene-ready"));
    const requestedByUrl = new URLSearchParams(window.location.search).get("play") === "1";
    if (this.pendingStart || requestedByUrl || (window as StartWindow).__officeEscapeStartRequested) {
      this.pendingStart = false;
      (window as StartWindow).__officeEscapeStartRequested = false;
      this.startRun();
    }
  }

  update(_: number, delta: number) {
    if (this.state.status !== "playing") {
      this.player.setVelocityX(0);
      if (Phaser.Input.Keyboard.JustDown(this.enterKey)) {
        this.startRun();
      }
      return;
    }

    this.elapsed += delta / 1000;
    this.state.secondsLeft = Math.max(0, 90 - this.elapsed);

    this.applyPlayerInput();
    this.animateHazards();
    this.updateScoring();

    if (this.player.y > 580 || this.state.secondsLeft <= 0) {
      this.finishRun(false);
    }

    this.hud.update(this.state);
  }

  startRun() {
    if (this.state.status === "playing") {
      return;
    }
    if (!this.player || !this.collectibles || !this.hazards) {
      this.pendingStart = true;
      return;
    }
    this.state = createInitialState();
    this.state.status = "playing";
    this.state.message = "Find the lift";
    this.elapsed = 0;
    this.lastGrounded = false;
    this.hud.hideStart();
    this.hud.hideEnd();
    this.resetPlayer();
    this.collectibles.children.each((child) => {
      const item = child as Phaser.Physics.Arcade.Image;
      item.enableBody(false, item.x, item.y, true, true);
      return true;
    });
    this.hazards.children.each((child) => {
      const hazard = child as Phaser.Physics.Arcade.Image;
      hazard.enableBody(false, hazard.x, hazard.y, true, true);
      return true;
    });
    this.hud.update(this.state);
  }

  isReady() {
    return Boolean(this.player && this.collectibles && this.hazards);
  }

  private resetToMenu() {
    this.state.status = "menu";
    this.state.message = "Press Start";
    this.hud.showStart();
    this.hud.hideEnd();
    this.resetPlayer();
    this.hud.update(this.state);
  }

  private addBackdrop() {
    const tileWidth = 960;
    for (let x = 0; x < WORLD_WIDTH + tileWidth; x += tileWidth) {
      this.add.image(x, 0, "office-bg").setOrigin(0, 0).setDisplaySize(tileWidth, 540).setDepth(-4);
    }

    const glass = this.add.rectangle(0, 0, WORLD_WIDTH, 540, 0x0c1420, 0.14).setOrigin(0, 0);
    glass.setDepth(-3);

    for (let x = 0; x < WORLD_WIDTH; x += 320) {
      this.add.rectangle(x + 160, FLOOR_Y + 32, 300, 54, 0x263341, 0.92).setStrokeStyle(2, 0x61d1ce, 0.28);
    }
  }

  private createAnimations() {
    this.anims.create({
      key: "idle",
      frames: [{ key: "hero", frame: 0 }],
      frameRate: 1
    });
    this.anims.create({
      key: "run",
      frames: this.anims.generateFrameNumbers("hero", { frames: [1, 0, 3, 0] }),
      frameRate: 10,
      repeat: -1
    });
    this.anims.create({
      key: "jump",
      frames: [{ key: "hero", frame: 2 }],
      frameRate: 1
    });
  }

  private createPlayer() {
    this.player = this.physics.add.sprite(PLAYER_START.x, PLAYER_START.y, "hero", 0);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(20);
    this.player.setScale(0.115);
    this.player.setBounce(0.04);
    this.player.body!.setSize(210, 620);
    this.player.body!.setOffset(135, 138);
  }

  private resetPlayer() {
    this.player.setPosition(PLAYER_START.x, PLAYER_START.y);
    this.player.setVelocity(0, 0);
    this.player.play("idle", true);
    this.cameras.main.scrollX = 0;
  }

  private createPlatforms() {
    this.platforms = this.physics.add.staticGroup();
    this.addPlatform(0, FLOOR_Y, WORLD_WIDTH, 46, "carpet");

    [
      [430, 408, 220, 28],
      [770, 350, 180, 26],
      [1030, 416, 220, 26],
      [1380, 366, 190, 26],
      [1690, 303, 180, 26],
      [1985, 405, 260, 28],
      [2380, 350, 210, 26],
      [2660, 288, 180, 26],
      [2970, 390, 260, 28],
      [3320, 335, 190, 26],
      [3620, 278, 170, 26],
      [3925, 398, 250, 28],
      [4280, 342, 210, 26]
    ].forEach(([x, y, w, h], index) => this.addPlatform(x, y, w, h, index % 2 ? "paper" : "desk"));
  }

  private addPlatform(x: number, y: number, width: number, height: number, kind: "carpet" | "desk" | "paper") {
    const color = kind === "carpet" ? 0x233045 : kind === "desk" ? 0x45606b : 0xf0c667;
    const edge = kind === "paper" ? 0x131820 : 0x75f7dc;
    const platform = this.add.rectangle(x + width / 2, y + height / 2, width, height, color, 0.96);
    platform.setStrokeStyle(2, edge, 0.62);
    this.physics.add.existing(platform, true);
    this.platforms.add(platform);
  }

  private createCollectibles() {
    this.collectibles = this.physics.add.group({ allowGravity: false, immovable: true });
    const points = [
      [425, 370, "coffee"],
      [780, 312, "access-pass"],
      [1110, 378, "coffee"],
      [1390, 328, "access-pass"],
      [1710, 265, "coffee"],
      [2060, 368, "access-pass"],
      [2410, 312, "coffee"],
      [2680, 248, "access-pass"],
      [3060, 352, "coffee"],
      [3340, 298, "access-pass"],
      [3650, 240, "coffee"],
      [3990, 360, "access-pass"],
      [4320, 305, "coffee"]
    ] as const;

    points.forEach(([x, y, texture], index) => {
      const item = this.collectibles.create(x, y, texture) as Phaser.Physics.Arcade.Image;
      const isPass = texture === "access-pass";
      item.setData("value", isPass ? 250 : 100);
      item.setData("kind", isPass ? "access pass" : "coffee");
      item.setDisplaySize(isPass ? 38 : 36, isPass ? 46 : 36);
      item.setDepth(15);
      item.body!.setSize(isPass ? 110 : 120, isPass ? 150 : 120);
      item.body!.setOffset(isPass ? 95 : 90, isPass ? 90 : 84);
      this.tweens.add({
        targets: item,
        y: y - 8,
        duration: 850 + index * 35,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut"
      });
    });
  }

  private createHazards() {
    this.hazards = this.physics.add.group({ allowGravity: true, bounceX: 1, bounceY: 0 });
    ([
      [650, 448, "chair", -80],
      [1220, 444, "printer", 0],
      [1870, 448, "chair", 90],
      [2550, 444, "printer", 0],
      [3160, 448, "chair", -110],
      [3810, 444, "printer", 0]
    ] as const).forEach(([x, y, texture, velocity]) => {
      const hazard = this.hazards.create(x, y, texture) as Phaser.Physics.Arcade.Image;
      hazard.setData("hit", false);
      hazard.setDisplaySize(texture === "chair" ? 64 : 82, texture === "chair" ? 80 : 58);
      hazard.setDepth(16);
      hazard.setVelocityX(velocity);
      hazard.setCollideWorldBounds(true);
      hazard.body!.setSize(texture === "chair" ? 170 : 240, texture === "chair" ? 210 : 150);
      hazard.body!.setOffset(texture === "chair" ? 60 : 86, texture === "chair" ? 105 : 86);
    });
  }

  private createExit() {
    this.exit = this.physics.add.staticImage(WORLD_WIDTH - 160, FLOOR_Y - 78, "elevator");
    this.exit.setDisplaySize(112, 148);
    this.exit.setDepth(14);
    this.exit.body!.setSize(230, 390);
    this.exit.body!.setOffset(42, 30);
    this.add.text(WORLD_WIDTH - 212, FLOOR_Y - 188, "LIFT", {
      fontFamily: "ui-monospace, Menlo, monospace",
      color: "#f6f7e8",
      fontSize: "16px",
      backgroundColor: "#1c2233",
      padding: { left: 8, right: 8, top: 4, bottom: 4 }
    }).setDepth(30);
  }

  private createSetDressing() {
    ([
      [520, FLOOR_Y - 54, "paper-stack", 80, 48],
      [950, FLOOR_Y - 50, "box", 58, 58],
      [1510, FLOOR_Y - 82, "file-cabinet", 64, 96],
      [2220, FLOOR_Y - 42, "laptop", 70, 54],
      [2860, FLOOR_Y - 50, "box", 58, 58],
      [3520, FLOOR_Y - 54, "paper-stack", 80, 48],
      [4480, FLOOR_Y - 42, "laptop", 70, 54]
    ] as const).forEach(([x, y, texture, width, height]) => {
      this.add.image(x, y, texture).setDisplaySize(width, height).setDepth(9).setAlpha(0.88);
    });
  }

  private applyPlayerInput() {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onFloor = body.blocked.down || body.touching.down;
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.spaceKey) || Phaser.Input.Keyboard.JustDown(this.cursors.up);

    if (this.cursors.left.isDown) {
      this.player.setVelocityX(-245);
      this.player.setFlipX(true);
    } else if (this.cursors.right.isDown) {
      this.player.setVelocityX(245);
      this.player.setFlipX(false);
    } else {
      this.player.setVelocityX(0);
    }

    if (jumpPressed && onFloor) {
      this.player.setVelocityY(-515);
      this.state.score += 3;
      this.state.message = "Jump";
    }

    if (!onFloor) {
      this.player.play("jump", true);
    } else if (Math.abs(this.player.body!.velocity.x) > 8) {
      this.player.play("run", true);
    } else {
      this.player.play("idle", true);
    }

    if (onFloor && !this.lastGrounded) {
      this.cameras.main.shake(55, 0.0018);
    }
    this.lastGrounded = onFloor;
  }

  private animateHazards() {
    this.hazards.children.each((child) => {
      const hazard = child as Phaser.Physics.Arcade.Image;
      if (hazard.active && Math.abs(hazard.body!.velocity.x) > 0) {
        hazard.rotation += hazard.body!.velocity.x > 0 ? 0.025 : -0.025;
      }
      return true;
    });
  }

  private updateScoring() {
    const distanceScore = Math.floor(this.player.x / 20);
    this.state.score = Math.max(this.state.score, distanceScore + this.state.coffee * 100);
  }

  private collectItem(item: Phaser.Physics.Arcade.Image) {
    if (!item.active) {
      return;
    }
    const value = item.getData("value") as number;
    const kind = item.getData("kind") as string;
    this.state.coffee += kind === "coffee" ? 1 : 0;
    this.state.score += value;
    this.state.message = kind === "coffee" ? "Coffee acquired" : "Access pass bonus";
    this.tweens.add({
      targets: item,
      scale: 0,
      alpha: 0,
      duration: 120,
      onComplete: () => item.disableBody(true, true)
    });
  }

  private hitHazard(hazard: Phaser.Physics.Arcade.Image) {
    if (hazard.getData("hit")) {
      return;
    }
    hazard.setData("hit", true);
    this.state.score = Math.max(0, this.state.score - 150);
    this.state.message = "Office chaos";
    this.player.setVelocity(-180 * (this.player.flipX ? -1 : 1), -360);
    this.cameras.main.shake(180, 0.009);
    this.time.delayedCall(900, () => hazard.setData("hit", false));
  }

  private finishRun(won: boolean) {
    if (this.state.status !== "playing") {
      return;
    }
    this.state.status = won ? "won" : "lost";
    this.state.score += won ? Math.ceil(this.state.secondsLeft) * 20 : 0;
    this.state.bestScore = saveBestScore(this.state.score);
    this.state.message = won ? "Escaped" : "Try again";
    this.player.setVelocity(0, 0);
    const title = won ? "You reached the lift" : "The office won";
    const kicker = won ? "Run Complete" : "Run Failed";
    this.hud.showEnd(title, kicker, `Score ${this.state.score}  |  Best ${this.state.bestScore}`);
    this.hud.update(this.state);
  }
}
