interface ShaderDesc {
  code: string;
  type: number;
}

function compileShader(gl: WebGLRenderingContext, code: string, type: number) {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("gl.createShader failed");
  }

  gl.shaderSource(shader, code);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const type_string = type === gl.VERTEX_SHADER ? "vertex" : "fragment";
    const log = gl.getShaderInfoLog(shader);

    const err = `Error compiling ${type_string} shader: ${log}`;
    console.log(err);
    throw new Error(err);
  }
  return shader;
}

export function buildShaderProgram(
  gl: WebGLRenderingContext,
  shaderInfo: ShaderDesc[],
) {
  const program = gl.createProgram();

  shaderInfo.forEach((desc) => {
    const shader = compileShader(gl, desc.code, desc.type);

    if (shader) {
      gl.attachShader(program, shader);
    }
  });

  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.log("Error linking shader program:");
    console.log(gl.getProgramInfoLog(program));
  }

  return program;
}
