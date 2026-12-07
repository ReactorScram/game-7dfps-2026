//! A shared understanding of the world between Physics and Renderer

import { vec3 } from "gl-matrix";

/// Used for triggering sound effects and stuff
export class FrameResult {
  jumped: boolean = false;
  shot: boolean = false;
}

export class Particle {
  public pos: vec3;
  prev: vec3;
  public vel = vec3.create();
  /// Accumulates velocity for restitution fix-ups
  velAccum = vec3.create();

  constructor(pos: vec3) {
    this.pos = vec3.clone(pos);
    this.prev = vec3.clone(pos);
  }
}

export class World {
  player = new Particle(vec3.create());
  playerHeight = vec3.fromValues(0.0, 0.0, 2.0);
  playerPitch = 0.0;
  playerYaw = 0.0;

  bullets: Particle[];

  constructor() {
    this.bullets = [];
  }

  constrainPlayerAim() {
    if (this.playerYaw >= 180.0) {
      this.playerYaw -= 360.0;
    }
    if (this.playerYaw <= -180.0) {
      this.playerYaw += 360.0;
    }
    if (this.playerPitch > 90.0) {
      this.playerPitch = 90.0;
    }
    if (this.playerPitch < -90.0) {
      this.playerPitch = -90.0;
    }
  }
}
