import { Rational } from "./rational";

export class Timestep {
  accumulator: number;
  fps: Rational;
  lastMs = 0;
  paused = true;

  constructor(fps: Rational) {
    this.fps = fps;
    this.accumulator = this.fps.den / 2;
  }

  animationFrame(timeMs: number): number {
    if (this.paused) {
      this.paused = false;
      this.lastMs = timeMs;
      return 0;
    }

    const diffMs = timeMs - this.lastMs;
    let steps = 0;
    this.accumulator += diffMs * this.fps.num;
    this.accumulator = Math.min(this.accumulator, this.fps.num * 500);
    while (this.accumulator >= this.fps.den) {
      this.accumulator -= this.fps.den;
      steps += 1;
    }

    this.lastMs = timeMs;
    return steps;
  }

  pause() {
    this.paused = true;
    this.accumulator = this.fps.den / 2;
  }
}
