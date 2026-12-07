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

const left = "left";
const right = "right";
const up = "up";
const down = "down";
const jump = "jump";
const mouse = "Mouse";

export const buttonIds = {
  left: left,
  right: right,
  up: up,
  down: down,
  jump: jump,
  mouse: mouse,
};

export class Input {
  private buttons: Map<string, Button> = new Map();
  private codes: Map<string, string> = new Map();

  constructor() {
    for (const button of [left, right, up, down, jump, mouse]) {
      this.buttons.set(button, new Button());
    }

    for (const kv of [
      ["KeyA", left],
      ["KeyD", right],
      ["KeyS", down],
      ["KeyW", up],
      ["ArrowLeft", left],
      ["ArrowRight", right],
      ["ArrowUp", up],
      ["ArrowDown", down],
      ["Mouse", mouse],
      ["Space", jump],
    ]) {
      this.codes.set(kv[0], kv[1]);
    }
  }

  /// Call `clear()` when you gain or lose focus, to prevent buttons from sticking down
  clear() {
    for (const button of this.buttons.values()) {
      button.clear();
    }
  }

  lookupButton(code: string): Button | undefined {
    const buttonId = this.codes.get(code);
    if (!buttonId) {
      return undefined;
    }
    return this.buttons.get(buttonId);
  }

  public justPressed(buttonId: string): boolean {
    const button = this.buttons.get(buttonId);
    if (!button) {
      return false;
    }
    return button.justPressed;
  }

  public pressed(buttonId: string): boolean {
    const button = this.buttons.get(buttonId);
    if (!button) {
      return false;
    }
    return button.pressed();
  }

  public leftRight(): number {
    let x = 0;
    if (this.pressed(left)) {
      x -= 1.0;
    }
    if (this.pressed(right)) {
      x += 1.0;
    }
    return x;
  }

  public upDown(): number {
    let x = 0;
    if (this.pressed(down)) {
      x -= 1.0;
    }
    if (this.pressed(up)) {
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

  public onKeyDown(code: string) {
    const btn = this.lookupButton(code);
    btn?.onKeyDown();
  }

  public onKeyUp(code: string) {
    const btn = this.lookupButton(code);
    btn?.onKeyUp();
  }

  /// Call `step()` on every frame to update the `justPressed` state
  public step() {
    for (const button of this.buttons.values()) {
      button.step();
    }
  }
}
