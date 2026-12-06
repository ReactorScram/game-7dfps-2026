import { Input } from "./input";
import { Physics } from "./physics";
import { println } from "./println";
import { Renderer } from "./renderer";
import { Timestep } from "./timestep";
import { World } from "./world";

type AnimationCallback = (time: number) => void;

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

class App {
  canvasEl: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  input = new Input();
  physics = new Physics();
  renderer: Renderer;
  timer: Timer;
  timestep = new Timestep();
  world = new World();

  constructor(canvasEl: HTMLCanvasElement) {
    canvasEl.addEventListener("click", async (_e) => {
      await canvasEl.requestPointerLock();
    });
    canvasEl.addEventListener("focus", (e) => {
      this.canvasFocused(e);
    });
    canvasEl.addEventListener("blur", (e) => {
      this.canvasBlurred(e);
    });
    canvasEl.addEventListener("keydown", (e) => {
      this.canvasKeydown(e);
    });
    canvasEl.addEventListener("keyup", (e) => {
      this.canvasKeyup(e);
    });
    canvasEl.addEventListener("mousemove", (e) => {
      this.canvasMouseMove(e);
    });

    const gl = canvasEl.getContext("webgl2");
    if (!gl) {
      throw new Error("gl");
    }
    this.gl = gl;

    this.canvasEl = canvasEl;
    this.renderer = new Renderer(gl, canvasEl);
    this.renderer.draw(this.world);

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
      this.physics.step(this.world, this.input);
      this.input.step();
    }
    this.renderer.draw(this.world);
  }

  canvasFocused(_e: any) {
    this.input.clear();
    this.timer.start();
  }

  canvasBlurred(_e: any) {
    this.input.clear();
    this.timer.stop();
    this.timestep.pause();
  }

  canvasKeydown(e: KeyboardEvent) {
    this.input.onKeyDown(e);
  }

  canvasKeyup(e: KeyboardEvent) {
    this.input.onKeyUp(e);
  }

  canvasMouseMove(e: MouseEvent) {
    const world = this.world;
    const speed = 0.5;

    world.playerYaw += e.movementX * speed;
    world.playerPitch += e.movementY * speed;

    if (world.playerYaw >= 180.0) {
      world.playerYaw -= 360.0;
    }
    if (world.playerYaw <= -180.0) {
      world.playerYaw += 360.0;
    }
    if (world.playerPitch > 90.0) {
      world.playerPitch = 90.0;
    }
    if (world.playerPitch < -90.0) {
      world.playerPitch = -90.0;
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  let canvasEl: HTMLCanvasElement | null;

  canvasEl = document.querySelector("#canvas");
  if (!canvasEl) {
    throw new Error("canvasEl");
  }

  new App(canvasEl);
});
