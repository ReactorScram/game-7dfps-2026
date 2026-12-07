//! Scratch matrices like projection, view, MVP, to avoid allocating on every frame

import { vec3, mat4 } from "gl-matrix";

export class Matrices {
  modelMat = mat4.create();
  mvpMat = mat4.create();
  projMat = mat4.create();
  viewMat = mat4.create();
  vpMat = mat4.create();

  updateModel() {
    mat4.multiply(this.mvpMat, this.vpMat, this.modelMat);
  }

  updateView(cameraPos: vec3, pitch: number, yaw: number) {
    const negCameraPos = vec3.create();
    vec3.negate(negCameraPos, cameraPos);

    mat4.fromXRotation(this.viewMat, ((-90.0 + pitch) * Math.PI) / 180.0);
    mat4.rotateZ(this.viewMat, this.viewMat, (yaw * Math.PI) / 180.0);
    mat4.translate(this.viewMat, this.viewMat, negCameraPos);
  }

  updateViewProj(aspectRatio: number) {
    mat4.perspectiveNO(
      this.projMat,
      (Math.PI * 75.0 * 0.5) / 180.0,
      aspectRatio,
      0.5,
      128.0,
    );

    mat4.multiply(this.vpMat, this.projMat, this.viewMat);
  }
}
