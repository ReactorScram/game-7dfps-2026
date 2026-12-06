attribute vec3 aVertexPosition;
attribute vec3 aVertexColor;

uniform mat4 uMvpMat;

varying vec3 vColor;

void main() {
    gl_Position = uMvpMat * vec4(aVertexPosition, 1.0);
    vColor = aVertexColor;
}
