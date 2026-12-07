import { quat, vec3, mat4 } from "gl-matrix";

import { makeBillboard, makeCube, makeManyCubes } from "./proc-meshes";
import { splitmix32 } from "./prng";
import { buildShaderProgram } from "./shaders";
import { World } from "./world";

import basicVertex from "./shaders/basic.vert?raw";
import basicFragment from "./shaders/basic.frag?raw";

export class GameState {
  paused: boolean = true;
  physicsSteps: number = 0;
}

class Matrices {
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

class Shader {
  program: WebGLShader;
  uMvpMat: WebGLUniformLocation;

  constructor(
    gl: WebGL2RenderingContext,
    vertexCode: string,
    fragmentCode: string,
  ) {
    const shaderSet = [
      {
        type: gl.VERTEX_SHADER,
        code: vertexCode,
      },
      {
        type: gl.FRAGMENT_SHADER,
        code: fragmentCode,
      },
    ];
    this.program = buildShaderProgram(gl, shaderSet);
    const uMvpMat = gl.getUniformLocation(this.program, "uMvpMat");

    if (uMvpMat == null) {
      throw new Error("gl.getUniformLocation failed");
    }
    this.uMvpMat = uMvpMat;
  }

  bind(gl: WebGL2RenderingContext) {
    gl.useProgram(this.program);
  }

  getUniform(
    gl: WebGL2RenderingContext,
    name: string,
  ): WebGLUniformLocation | null {
    this.bind(gl);
    return gl.getUniformLocation(this.program, name);
  }
}

class VertexAttrib {
  array: number;
  /// Byte offset, for interleaved arrays
  offset: number;
  /// e.g. position is 3, UV is 2
  numComponents: number;

  constructor(
    gl: WebGL2RenderingContext,
    shader: Shader,
    name: string,
    offset: number,
    numComponents: number,
  ) {
    this.array = gl.getAttribLocation(shader.program, name);
    this.offset = offset;
    this.numComponents = numComponents;
  }
}

class MeshType {
  attribs: VertexAttrib[];
  numComponents: number;

  constructor(attribs: VertexAttrib[]) {
    this.attribs = attribs;
    this.numComponents = 0;
    for (const attrib of attribs) {
      this.numComponents += attrib.numComponents;
    }
  }
}

class BasicMesh {
  buffer: WebGLBuffer;
  vertexCount: number;

  constructor(
    gl: WebGL2RenderingContext,
    meshType: MeshType,
    vertexData: Float32Array,
  ) {
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertexData, gl.STATIC_DRAW);

    this.vertexCount = vertexData.length / meshType.numComponents;
  }

  bind(gl: WebGL2RenderingContext, meshType: MeshType) {
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (const attrib of meshType.attribs) {
      gl.enableVertexAttribArray(attrib.array);
      gl.vertexAttribPointer(
        attrib.array,
        attrib.numComponents,
        gl.FLOAT,
        false,
        4 * meshType.numComponents,
        attrib.offset,
      );
    }
  }

  draw(gl: WebGL2RenderingContext) {
    gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);
  }
}

function makeTextureColor(width: number, height: number): Uint8Array {
  const a = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const val = x & y;

      a.push(val);
      a.push(val);
      a.push(val);
      a.push(255);
    }
  }

  return new Uint8Array(a);
}

export class Renderer {
  canvasEl: HTMLCanvasElement;
  textEl: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  textCtx: CanvasRenderingContext2D;
  matrices: Matrices;

  meshBillboard: BasicMesh;
  meshCube: BasicMesh;
  meshFloor: BasicMesh;

  meshTypeBasic: MeshType;

  shaderBasic: Shader;

  textureBadGuy: WebGLTexture;
  textureColor: WebGLTexture;
  textureWhite: WebGLTexture;

  frames = 0;

  constructor(canvasEl: HTMLCanvasElement, textEl: HTMLCanvasElement) {
    const gl = canvasEl.getContext("webgl2");
    if (!gl) {
      throw new Error("gl");
    }
    this.gl = gl;
    const textCtx = textEl.getContext("2d");
    if (!textCtx) {
      throw new Error("textCtx");
    }
    this.textCtx = textCtx;

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

    this.shaderBasic = new Shader(gl, basicVertex, basicFragment);

    this.meshTypeBasic = new MeshType([
      new VertexAttrib(gl, this.shaderBasic, "aVertexPosition", 0, 3),
      new VertexAttrib(gl, this.shaderBasic, "aVertexColor", 4 * 3, 3),
    ]);

    this.meshBillboard = new BasicMesh(
      gl,
      this.meshTypeBasic,
      new Float32Array(makeBillboard()),
    );
    this.meshCube = new BasicMesh(
      gl,
      this.meshTypeBasic,
      new Float32Array(makeCube()),
    );
    const prng = splitmix32(9000);
    this.meshFloor = new BasicMesh(
      gl,
      this.meshTypeBasic,
      new Float32Array(makeManyCubes(32, prng)),
    );

    this.gl = gl;
    this.canvasEl = canvasEl;
    this.textEl = textEl;
    this.matrices = new Matrices();

    this.textureBadGuy = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.textureBadGuy);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      256,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      makeTextureColor(256, 256),
    );
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    this.textureColor = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.textureColor);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      256,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      makeTextureColor(256, 256),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.textureWhite = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.textureWhite);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([255, 255, 255, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    /*
    const image = new Image();
    image.addEventListener("load", () => {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, this.textureBadGuy);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
    });
    image.src = "assets/bad-guy.webp";
    */
  }

  setModelMat(shader: Shader) {
    this.matrices.updateModel();
    this.gl.uniformMatrix4fv(shader.uMvpMat, false, this.matrices.mvpMat);
  }

  textureLoaded(image: ImageBitmap) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, this.textureBadGuy);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  draw(world: World, gameState: GameState) {
    const gl = this.gl;
    const canvasEl = this.canvasEl;
    this.frames += 1;

    //gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);

    const cameraPos = vec3.clone(world.playerHeight);
    vec3.add(cameraPos, cameraPos, world.player.pos);

    this.matrices.updateView(cameraPos, world.playerPitch, world.playerYaw);

    const aspectRatio = (1.0 * canvasEl.width) / canvasEl.height;
    this.matrices.updateViewProj(aspectRatio);

    gl.viewport(0, 0, canvasEl.width, canvasEl.height);
    gl.clearColor(0.7, 0.9, 0.9, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT + gl.DEPTH_BUFFER_BIT);

    this.shaderBasic.bind(gl);

    // Draw bullets
    gl.disable(gl.BLEND);
    this.meshCube.bind(gl, this.meshTypeBasic);
    gl.bindTexture(gl.TEXTURE_2D, this.textureWhite);
    {
      const sz = 0.5;
      const pos = vec3.create();
      const offset = vec3.fromValues(1.0, 1.0, 1.0);
      vec3.scale(offset, offset, -0.5 * sz);

      for (const particle of world.bullets) {
        vec3.copy(pos, particle.pos);
        vec3.add(pos, pos, offset);
        mat4.fromRotationTranslationScale(
          this.matrices.modelMat,
          quat.create(),
          pos,
          vec3.fromValues(sz, sz, sz),
        );
        this.setModelMat(this.shaderBasic);
        this.meshCube.draw(gl);
      }
    }

    // Draw the floor
    gl.bindTexture(gl.TEXTURE_2D, this.textureWhite);
    {
      this.meshFloor.bind(gl, this.meshTypeBasic);
      mat4.fromRotationTranslationScale(
        this.matrices.modelMat,
        quat.create(),
        vec3.fromValues(-32.0, -32.0, -2.0),
        vec3.fromValues(2.0, 2.0, 1.0),
      );
      this.setModelMat(this.shaderBasic);
      this.meshFloor.draw(gl);
    }

    // Draw some bad guys
    this.meshBillboard.bind(gl, this.meshTypeBasic);
    const up = vec3.fromValues(0.0, 0.0, 1.0);

    gl.enable(gl.BLEND);
    // Seems like GIMP's webp output is NOT pre-mul alpha. Odd!
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, this.textureBadGuy);

    const badGuyPositions = [
      [7.5, 19.5, 0.0],
      [-8.5, 19.5, 0.0],
      [0.0, 19.5, 0.0],
      [0.0, 14.0, 0.0],
    ];

    const aDiff = vec3.create();
    const bDiff = vec3.create();
    badGuyPositions.sort((a, b) => {
      vec3.sub(aDiff, a, world.player.pos);
      vec3.sub(bDiff, b, world.player.pos);

      return vec3.squaredLength(bDiff) - vec3.squaredLength(aDiff);
    });

    for (const pos of badGuyPositions) {
      mat4.targetTo(this.matrices.modelMat, pos, world.player.pos, up);
      mat4.rotateX(
        this.matrices.modelMat,
        this.matrices.modelMat,
        (-90.0 * Math.PI) / 180.0,
      );
      mat4.scale(
        this.matrices.modelMat,
        this.matrices.modelMat,
        vec3.fromValues(-2.5, 2.5, 2.5),
      );
      mat4.translate(
        this.matrices.modelMat,
        this.matrices.modelMat,
        vec3.fromValues(-0.5, 0.0, 0.0),
      );
      this.setModelMat(this.shaderBasic);
      this.meshBillboard.draw(gl);
    }

    // Draw the UI layer
    {
      const ctx = this.textCtx;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      ctx.fillStyle = "black";
      ctx.font = "16px serif";
      ctx.textAlign = "left";
      ctx.fillText(`${this.frames}, ${gameState.physicsSteps}`, 20, 20 + 16);

      ctx.textAlign = "center";
      ctx.fillText("ReactorScram 7DFPS 2026", 320, 20 + 16);

      if (gameState.paused) {
        ctx.fillStyle = "red";
        ctx.fillRect(0, 150, 640, 110);

        ctx.font = "bold 96px serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "white";
        ctx.fillText("PAUSED", 320, 240);
      }
    }
  }
}
