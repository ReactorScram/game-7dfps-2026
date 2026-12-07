//! Boilerplate for procedural textures like the XOR texture and flat colors

export function makeGenericTexture(
  gl: WebGLRenderingContext,
  width: number,
  height: number,
  data: Uint8Array,
): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    data,
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}

export function makeColorTexture(
  gl: WebGLRenderingContext,
  r: number,
  g: number,
  b: number,
): WebGLTexture {
  const data = new Uint8Array([r, g, b, 255]);
  return makeGenericTexture(gl, 1, 1, data);
}

export function makeXorTexture(
  gl: WebGLRenderingContext,
  width: number,
  height: number,
): WebGLTexture {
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

  const data = new Uint8Array(a);
  return makeGenericTexture(gl, width, height, data);
}
