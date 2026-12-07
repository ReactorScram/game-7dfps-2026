import { Howl } from "howler";

import { Input } from "./input";
import { Physics } from "./physics";
import { println } from "./println";
import { Rational } from "./rational";
import { GameState, Meshes, Renderer, Textures } from "./renderer";
import { Timestep } from "./timestep";
import { FrameResult, World } from "./world";

type AnimationCallback = (time: number) => void;

const FPS = new Rational(120, 1000);

class Timer {
  callback: AnimationCallback;
  rafId: number | null;
  fidget = 0;

  constructor(callback: AnimationCallback) {
    this.callback = callback;
    this.rafId = null;
  }

  start() {
    if (this.rafId) {
      return;
    }
    this.rafId = window.requestAnimationFrame((t) => this.step(t));
  }

  step(time: number) {
    this.rafId = null;
    this.callback(time);
    this.rafId = window.requestAnimationFrame((t) => this.step(t));
  }

  stop() {
    if (!this.rafId) {
      return;
    }
    window.cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
}

class Audio {
  jump: Howl;
  laserShoot: Howl;

  constructor() {
    this.jump = new Howl({
      src: ["assets/audio/jump.webm"],
    });
    this.laserShoot = new Howl({
      src: ["assets/audio/laserShoot.webm"],
    });
  }

  handleFrame(x: FrameResult) {
    if (x.jumped) {
      this.jump.play();
    }
    if (x.shot) {
      this.laserShoot.play();
    }
  }
}

class App {
  audio: Audio = new Audio();
  canvasEl: HTMLCanvasElement;
  textEl: HTMLCanvasElement;
  gameState = new GameState();
  input = new Input();
  physics = new Physics(FPS);
  pointerIsLocked = false;
  renderer: Renderer;
  statusEl: HTMLElement;
  timer: Timer;
  timestep = new Timestep(FPS);
  world = new World();

  lastTouchX: number | undefined = undefined;

  constructor(canvasEl: HTMLCanvasElement, textEl: HTMLCanvasElement) {
    const statusEl = document.querySelector("#status");
    if (!(statusEl instanceof HTMLElement)) {
      throw new Error("#status");
    }
    this.statusEl = statusEl;

    textEl.addEventListener("click", async (_e) => {
      await textEl.requestPointerLock();
    });
    textEl.addEventListener("focus", (e) => {
      this.canvasFocused(e);
    });
    textEl.addEventListener("blur", (e) => {
      this.canvasBlurred(e);
    });
    textEl.addEventListener("keydown", (e) => {
      this.canvasKeydown(e);
    });
    textEl.addEventListener("keyup", (e) => {
      this.canvasKeyup(e);
    });
    textEl.addEventListener("mousedown", (e) => {
      this.canvasMouseDown(e);
    });
    textEl.addEventListener("mousemove", (e) => {
      this.canvasMouseMove(e);
    });
    document.addEventListener("pointerlockchange", () => {
      this.pointerLockChange();
    });
    textEl.addEventListener("touchstart", (e) => {
      this.lastTouchX = e.touches[0].clientX;
    });
    textEl.addEventListener("touchmove", (e) => {
      e.preventDefault();
      const newX = e.touches[0].clientX;
      if (!this.lastTouchX) {
        this.lastTouchX = newX;
      }
      const diffX = newX - this.lastTouchX;
      this.lastTouchX = newX;
      // this.statusEl.innerText = `touchmove ${diffX}`;

      const world = this.world;
      // FIXME: The speed here is tuned to my phone
      const speed = 0.125;
      world.playerYaw += -diffX * speed;
      world.constrainPlayerAim();
    });
    textEl.addEventListener("touchcancel", (_e) => {
      this.lastTouchX = undefined;
    });
    textEl.addEventListener("touchend", (_e) => {
      this.lastTouchX = undefined;
    });

    this.canvasEl = canvasEl;
    this.textEl = textEl;
    this.renderer = new Renderer(canvasEl, textEl);
    this.draw();

    fetch("assets/bad-guy.webp")
      .then((res) => {
        return res.blob();
      })
      .then((b) => {
        return window.createImageBitmap(b, {
          premultiplyAlpha: "premultiply",
        });
      })
      .then((image) => {
        this.renderer.textureLoaded(Textures.badGuy, image);
        this.draw();
      });

    const name = Meshes.crapGun;
    fetch("assets/" + name + ".gltf")
      .then((res) => res.json())
      .then((j) => {
        const binUri = j["buffers"][0]["uri"];
        // FIXME: URI path exploit here
        fetch("assets/" + binUri)
          .then((res) => res.arrayBuffer())
          .then((b) => {
            this.renderer.gltfLoaded(name, j, b);
            this.draw();
          });
      });

    this.timer = new Timer((t) => {
      try {
        this.animationFrame(t);
      } catch (e) {
        if (e instanceof Error) {
          console.error(e);
        }
      }
    });

    println("App constructed");
  }

  animationFrame(timeMs: number) {
    const steps = this.timestep.animationFrame(timeMs);
    for (let i = 0; i < steps; i++) {
      if (this.pointerIsLocked) {
        const result = this.physics.step(this.world, this.input);
        this.audio.handleFrame(result);
      }
      this.input.step();
    }
    this.gameState.physicsSteps = steps;
    this.draw();
  }

  canvasFocused(_e: any) {
    this.input.clear();
    this.timer.start();
  }

  canvasBlurred(_e: any) {
    this.input.clear();
    this.timer.stop();
    this.timestep.pause();
    this.gameState.paused = true;
    this.draw();
  }

  canvasKeydown(e: KeyboardEvent) {
    if (e.repeat) {
      return;
    }
    this.input.onKeyDown(e.code);
  }

  canvasKeyup(e: KeyboardEvent) {
    this.input.onKeyUp(e.code);
  }

  canvasMouseDown(_e: MouseEvent) {
    this.input.onKeyDown("Mouse");
  }

  canvasMouseUp(_e: MouseEvent) {
    this.input.onKeyUp("Mouse");
  }

  canvasMouseMove(e: MouseEvent) {
    const world = this.world;
    const speed = 0.25;

    if (this.pointerIsLocked) {
      world.playerYaw += e.movementX * speed;
      world.playerPitch += e.movementY * speed;
    }

    world.constrainPlayerAim();
  }

  draw() {
    this.renderer.draw(this.world, this.gameState);
  }

  pointerLockChange() {
    this.pointerIsLocked = document.pointerLockElement === this.textEl;
    this.gameState.paused = !this.pointerIsLocked;
    if (this.gameState.paused) {
      this.timestep.pause();
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const canvasEl: HTMLCanvasElement | null = document.querySelector("#canvas");
  if (!canvasEl) {
    throw new Error("canvasEl");
  }
  const textEl: HTMLCanvasElement | null = document.querySelector("#text");
  if (!textEl) {
    throw new Error("textEl");
  }

  new App(canvasEl, textEl);
});
