//! Boilerplate for rendering meshes

import { Shader } from "./shaders";

export class VertexAttrib {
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

export class MeshType {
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

export class BasicMesh {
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
