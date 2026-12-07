#version 300 es

#ifdef GL_ES
precision highp float;
#endif

uniform sampler2D uTexture;

in vec3 vColor;
in vec2 vUv;

out vec4 outColor;

void main() {
    vec4 albedo = texture(uTexture, vUv * vec2(1.0, -1.0));
    outColor = albedo * vec4(vColor, 1.0);
}
