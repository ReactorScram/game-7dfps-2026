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
  vec3.add(that.vel, that.vel, that.velAccum);
  vec3.set(that.velAccum, 0.0, 0.0, 0.0);
}

/// Z is up
function constrainFloor(
  particle: Particle,
  zRadius: number,
  restitution: number,
) {
  if (particle.pos[2] > zRadius) {
    return;
  }

  particle.pos[2] = zRadius;
  particle.velAccum[2] += Math.abs(particle.vel[2]) * restitution;

  /*
  const isSliding = particle.vel[0] != 0.0 || particle.vel[1] != 0.0;
  if (isSliding) {
    const kineticFriction = 0.0;
  } else {
    const staticFriction = 0.0;
  }
  */
}

/// Special hack version until I get player friction nailed down
function constrainFloorPlayer(particle: Particle, zRadius: number) {
  if (particle.pos[2] > zRadius) {
    return;
  }

  particle.pos[2] = zRadius;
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

    if (input.justPressed(buttonIds.mouse)) {
      const playerHeight = vec3.fromValues(0.0, 0.0, 2.0);
      const pos = vec3.clone(world.player.pos);

      vec3.add(pos, pos, playerHeight);

      const lookMat = mat4.create();
      mat4.fromZRotation(lookMat, (-world.playerYaw * Math.PI) / 180.0);
      mat4.rotateX(lookMat, lookMat, (-world.playerPitch * Math.PI) / 180.0);

      const vel = vec3.fromValues(0.0, 1.0, 0.0);
      vec3.transformMat4(vel, vel, lookMat);
      vec3.scaleAndAdd(pos, pos, vel, 1.0);
      vec3.scale(vel, vel, 20.0);
      vec3.add(vel, vel, world.player.vel);

      const bullet = new Particle(pos);
      vec3.copy(bullet.vel, vel);
      world.bullets.push(bullet);
    }

    const playerForces = vec3.clone(g);

    startStep(world.player, dt, playerForces);
    for (const bullet of world.bullets) {
      startStep(bullet, dt, g);
    }

    constrainFloorPlayer(world.player, 0.0);
    for (const bullet of world.bullets) {
      constrainFloor(bullet, 0.5, 0.75);
    }

    endStep(world.player, invDt);
    for (const bullet of world.bullets) {
      endStep(bullet, invDt);
    }

    const killRadius = 32.0;
    world.bullets = world.bullets.filter((bullet) => {
      return vec3.squaredLength(bullet.pos) < killRadius * killRadius;
    });
  }
}
