export class Timestep {
  accumulator: number;
  numerator = 60;
  denominator = 1000;
  lastMs = 0;
  paused = true;

  constructor() {
    this.accumulator = this.denominator / 2;
  }

  animationFrame(timeMs: number): number {
    if (this.paused) {
      this.paused = false;
      this.lastMs = timeMs;
      return 0;
    }

    const diffMs = timeMs - this.lastMs;
    let steps = 0;
    this.accumulator += diffMs * this.numerator;
    this.accumulator = Math.min(this.accumulator, this.numerator * 500);
    while (this.accumulator >= this.denominator) {
      this.accumulator -= this.denominator;
      steps += 1;
    }

    this.lastMs = timeMs;
    return steps;
  }

  pause() {
    this.paused = true;
    this.accumulator = this.denominator / 2;
  }
}
