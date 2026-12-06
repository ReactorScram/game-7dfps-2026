#version 300 es

#ifdef GL_ES
precision highp float;
#endif

uniform sampler2D uTexture;

in vec2 vUv;

out vec4 outColor;

void main() {
    outColor = texture(uTexture, vUv * vec2(1.0, -1.0));
}
