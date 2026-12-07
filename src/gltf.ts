//! Simple glTF loader that only works on my files

import { quat, vec3, vec4, mat4 } from "gl-matrix";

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

export interface Gltf {
  accessors: Accessor[];
  bufferViews: BufferView[];
  meshes: Mesh[];
  nodes: Node[];
}

/// Loads a glTF into the interleaved attrib array we use in the game
export function loadGltf(gltf: Gltf, binary: ArrayBuffer): number[] {
  const a = [];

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

  return a;
}
