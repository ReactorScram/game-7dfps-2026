import { mat4, vec3 } from "gl-matrix";

import { buttonIds, Input } from "./input";
// import { println } from "./println";
import { Particle, World } from "./world";

function startStep(that: Particle, dt: number, forces: vec3) {
  // Hai yai forces
  vec3.scaleAndAdd(that.vel, that.vel, forces, dt);
  vec3.copy(that.prev, that.pos);
  vec3.scaleAndAdd(that.pos, that.pos, that.vel, dt);
}

function endStep(that: Particle, invDt: number) {
  vec3.scale(that.vel, that.pos, invDt);
  vec3.scaleAndAdd(that.vel, that.vel, that.prev, -invDt);
}

/// Z is up
function constrainFloor(particle: Particle) {
  particle.pos[2] = Math.max(0.0, particle.pos[2]);
}

/*
function debugParticle(that: Particle) {
    return `${that.prev[2]}, ${that.pos[2]}, ${that.vel[2]}`;
}
*/

/// Z-up XPBD with rotation only allowed on kinematic / static objects
export class Physics {
  player = new Particle(vec3.create());

  step(world: World, input: Input) {
    const fpsNum = 60.0;
    const fpsDen = 1.0;

    const dt = fpsDen / fpsNum;
    const invDt = fpsNum / fpsDen;
    const g = vec3.fromValues(0.0, 0.0, -9.8);

    const playerOnGround = world.player.pos[2] == 0.0;

    if (playerOnGround) {
      // FIXME: Let the ground move if we're on a platform
      const groundVel = vec3.create();
      const playerGroundVel = vec3.create();
      vec3.sub(playerGroundVel, world.player.vel, groundVel);
      playerGroundVel[2] = 0.0;

      const wishVel2 = input.moveWish();
      const playerYawMat = mat4.create();
      mat4.fromZRotation(playerYawMat, (-world.playerYaw * Math.PI) / 180.0);
      const wishVel = vec3.fromValues(wishVel2[0], wishVel2[1], 0.0);
      vec3.transformMat4(wishVel, wishVel, playerYawMat);
      const maxMoveSpeed = 8.0;
      vec3.scale(wishVel, wishVel, maxMoveSpeed);
      const wishLoss = vec3.create();
      vec3.sub(wishLoss, wishVel, playerGroundVel);

      const maxAccel = 16.0;
      const wishDt = maxAccel * dt;
      if (vec3.squaredLength(wishLoss) < wishDt * wishDt) {
        vec3.copy(playerGroundVel, wishVel);
        vec3.add(world.player.vel, playerGroundVel, groundVel);
      } else {
        vec3.scaleAndAdd(world.player.vel, world.player.vel, wishLoss, wishDt);
      }

      if (input.justPressed(buttonIds.jump)) {
        const jumpImpulse = 6.0;
        world.player.vel[2] += jumpImpulse;
      }
    }

    const playerForces = vec3.clone(g);

    startStep(world.player, dt, playerForces);

    constrainFloor(world.player);

    endStep(world.player, invDt);
  }
}
