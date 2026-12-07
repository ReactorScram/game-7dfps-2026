import { quat, vec3, vec4, mat4 } from "gl-matrix";

import { Matrices } from "./matrices";
import { BasicMesh, MeshType, VertexAttrib } from "./meshes";
import { makeBillboard, makeCube, makeManyCubes } from "./proc-meshes";
import { makeColorTexture, makeXorTexture } from "./proc-textures";
import { splitmix32 } from "./prng";
import { Shader } from "./shaders";
import { World } from "./world";

import basicVertex from "./shaders/basic.vert?raw";
import basicFragment from "./shaders/basic.frag?raw";

export class GameState {
  paused: boolean = true;
  physicsSteps: number = 0;
}

export const Meshes = {
  crapGun: "CRAP GUN2",
};

export const Textures = {
  badGuy: "badGuy",
};

// const VEC3: string = "VEC3";

interface Accessor {
  bufferView: number;
  count: number;
  type: string;
}

interface BufferView {
  buffer: number;
  byteLength: number;
  byteOffset: number;
  target: number;
}

interface Mesh {
  name: string;
  primitives: Primitive[];
}

interface Node {
  mesh: number;
  name: string;
  // Quat
  rotation: number[] | undefined;
  scale: number[] | undefined;
  translation: number[] | undefined;
}

interface Attributes {
  POSITION: number | undefined;
  NORMAL: number | undefined;
}

interface Primitive {
  attributes: Attributes;
  indices: number;
  material: number | undefined;
}

interface Gltf {
  accessors: Accessor[];
  bufferViews: BufferView[];
  meshes: Mesh[];
  nodes: Node[];
}

export class Renderer {
  canvasEl: HTMLCanvasElement;
  textEl: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  textCtx: CanvasRenderingContext2D;
  matrices: Matrices;

  meshes: Map<string, BasicMesh> = new Map();
  meshBillboard: BasicMesh;
  meshCube: BasicMesh;
  meshFloor: BasicMesh;

  meshTypeBasic: MeshType;

  shaderBasic: Shader;

  textures: Map<string, WebGLTexture> = new Map();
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

    this.textureColor = makeXorTexture(gl, 256, 256);
    this.textureWhite = makeColorTexture(gl, 255, 255, 255);

    this.textures.set(Textures.badGuy, makeColorTexture(gl, 255, 255, 255));
  }

  setModelMat(shader: Shader) {
    this.matrices.updateModel();
    this.gl.uniformMatrix4fv(shader.uMvpMat, false, this.matrices.mvpMat);
  }

  gltfLoaded(name: string, gltf: Gltf, binary: ArrayBuffer) {
    console.log(`gltfLoaded ${name}`);
    const a = [];

    {
      const buffers = [binary];
      for (const node of gltf.nodes) {
        const rotation = quat.create();
        if (node.rotation) {
          const r = node.rotation;
          quat.set(rotation, r[0], r[1], r[2], r[3]);
        }
        const scale = vec3.fromValues(1.0, 1.0, 1.0);
        if (node.scale) {
          const s = node.scale;
          vec3.set(scale, s[0], s[1], s[2]);
        }
        const translation = vec3.create();
        if (node.translation) {
          const t = node.translation;
          vec3.set(translation, t[0], t[1], t[2]);
        }

        const nodeTransform = mat4.create();
        mat4.fromRotationTranslationScale(
          nodeTransform,
          rotation,
          translation,
          scale,
        );

        const meshIndex = node.mesh;
        const mesh = gltf.meshes[meshIndex];
        for (const primitive of mesh.primitives) {
          const positionIdx = primitive.attributes.POSITION;
          if (positionIdx == undefined) {
            throw new Error(`positionIdx ${primitive.attributes}`);
          }
          const normalIdx = primitive.attributes.NORMAL;
          if (normalIdx == undefined) {
            throw new Error("normalIdx");
          }
          const indicesIdx = primitive.indices;
          const positionAcc = gltf.accessors[positionIdx];
          const normalAcc = gltf.accessors[normalIdx];
          const indices = gltf.accessors[indicesIdx];

          // FIXME: Via magic prophecy we know that the indices are u16
          const indexBufferView = gltf.bufferViews[indices.bufferView];
          const indexData = new DataView(
            buffers[indexBufferView.buffer],
            indexBufferView.byteOffset,
            indexBufferView.byteLength,
          );

          const positionBufferView = gltf.bufferViews[positionAcc.bufferView];
          const positionData = new DataView(
            buffers[positionBufferView.buffer],
            positionBufferView.byteOffset,
            positionBufferView.byteLength,
          );

          const normalBufferView = gltf.bufferViews[normalAcc.bufferView];
          const normalData = new DataView(
            buffers[normalBufferView.buffer],
            normalBufferView.byteOffset,
            normalBufferView.byteLength,
          );

          const pos = vec3.create();
          const normal = vec4.fromValues(0.0, 0.0, 0.0, 0.0);

          const light = vec4.fromValues(0.0, 0.6, 0.8, 0.0);

          for (let i = 0; i < indices.count; i++) {
            const idx = indexData.getUint16(2 * i, true);

            pos[0] = positionData.getFloat32(12 * idx + 0, true);
            pos[1] = positionData.getFloat32(12 * idx + 4, true);
            pos[2] = positionData.getFloat32(12 * idx + 8, true);

            normal[0] = normalData.getFloat32(12 * idx + 0, true);
            normal[1] = normalData.getFloat32(12 * idx + 4, true);
            normal[2] = normalData.getFloat32(12 * idx + 8, true);

            vec3.transformMat4(pos, pos, nodeTransform);
            vec4.transformMat4(normal, normal, nodeTransform);
            vec4.normalize(normal, normal);

            a.push(pos[0]);
            a.push(pos[1]);
            a.push(pos[2]);

            const val = Math.max(0.0, vec4.dot(normal, light)) * 0.75 + 0.25;
            a.push(val);
            a.push(val);
            a.push(val);
          }
        }
      }
    }

    const mesh = new BasicMesh(
      this.gl,
      this.meshTypeBasic,
      new Float32Array(a),
    );
    this.meshes.set(name, mesh);
  }

  textureLoaded(name: string, image: ImageBitmap) {
    const gl = this.gl;
    // Seems like GIMP's webp output is NOT pre-mul alpha. Odd!
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.bindTexture(name);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  getMesh(name: string): BasicMesh {
    const mesh = this.meshes.get(name);
    if (!mesh) {
      // throw new Error(`Invalid mesh ${name}`);
      this.meshCube.bind(this.gl, this.meshTypeBasic);
      return this.meshCube;
    }
    return mesh;
  }

  bindTexture(name: string) {
    const texture = this.textures.get(name);
    if (!texture) {
      throw new Error(`Invalid texture ${name}`);
    }
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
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

    // Draw the gun

    gl.bindTexture(gl.TEXTURE_2D, this.textureWhite);
    {
      const mesh = this.getMesh(Meshes.crapGun);
      mesh.bind(gl, this.meshTypeBasic);
      mat4.fromRotationTranslationScale(
        this.matrices.modelMat,
        quat.create(),
        vec3.fromValues(0.0, 6.0, 1.0),
        vec3.fromValues(0.5, 0.5, 0.5),
      );
      this.setModelMat(this.shaderBasic);
      mesh.draw(gl);
    }

    // ----        Transparent objects        ----

    // Draw some bad guys
    this.meshBillboard.bind(gl, this.meshTypeBasic);
    const up = vec3.fromValues(0.0, 0.0, 1.0);

    gl.enable(gl.BLEND);
    // We convert to premul because it's way nicer
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.bindTexture(Textures.badGuy);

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
