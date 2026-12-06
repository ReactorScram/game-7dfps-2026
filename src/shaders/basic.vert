#version 300 es

in vec3 aVertexPosition;
in vec3 aVertexColor;

uniform mat4 uMvpMat;

out vec3 vColor;
out vec2 vUv;

void main() {
    gl_Position = uMvpMat * vec4(aVertexPosition, 1.0);
    vColor = aVertexColor;
    vUv = aVertexPosition.xz;
}
