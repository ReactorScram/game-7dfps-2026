import { vec2 } from "gl-matrix";

class Button {
  public justPressed: boolean;
  isDown: boolean;

  constructor() {
    this.justPressed = false;
    this.isDown = false;
  }

  clear() {
    this.justPressed = false;
    this.isDown = false;
  }

  pressed(): boolean {
    return this.justPressed || this.isDown;
  }

  onKeyDown() {
    this.justPressed = true;
    this.isDown = true;
  }

  onKeyUp() {
    this.isDown = false;
  }

  step() {
    this.justPressed = false;
  }
}

export class Input {
  arrowLeft = new Button();
  arrowRight = new Button();
  arrowUp = new Button();
  arrowDown = new Button();
  jump = new Button();

  /// Call `clear()` when you gain or lose focus, to prevent buttons from sticking down
  clear() {
    this.arrowLeft.clear();
    this.arrowRight.clear();
    this.arrowUp.clear();
    this.arrowDown.clear();
    this.jump.clear();
  }

  lookupButton(code: string): Button | undefined {
    if (code == "ArrowLeft") {
      return this.arrowLeft;
    } else if (code == "ArrowRight") {
      return this.arrowRight;
    } else if (code == "ArrowUp") {
      return this.arrowUp;
    } else if (code == "ArrowDown") {
      return this.arrowDown;
    } else if (code == "Space") {
      return this.jump;
    }
  }

  public leftRight(): number {
    let x = 0;
    if (this.arrowLeft.pressed()) {
      x -= 1.0;
    }
    if (this.arrowRight.pressed()) {
      x += 1.0;
    }
    return x;
  }

  public upDown(): number {
    let x = 0;
    if (this.arrowDown.pressed()) {
      x -= 1.0;
    }
    if (this.arrowUp.pressed()) {
      x += 1.0;
    }
    return x;
  }

  public moveWish(): vec2 {
    const leftRight = this.leftRight();
    const upDown = this.upDown();

    const wish = vec2.fromValues(leftRight, upDown);
    if (vec2.squaredLength(wish) > 1.0) {
      vec2.normalize(wish, wish);
    }

    return wish;
  }

  public onKeyDown(e: KeyboardEvent) {
    const btn = this.lookupButton(e.code);
    btn?.onKeyDown();
  }

  public onKeyUp(e: KeyboardEvent) {
    const btn = this.lookupButton(e.code);
    btn?.onKeyUp();
  }

  /// Call `step()` on every frame to update the `justPressed` state
  public step() {
    this.arrowLeft.step();
    this.arrowRight.step();
    this.arrowUp.step();
    this.arrowDown.step();
    this.jump.step();
  }
}
