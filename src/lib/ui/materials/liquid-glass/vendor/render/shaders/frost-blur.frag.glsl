#version 300 es
// Frost, steps 2 and 3: one axis of a separable Gaussian over the cells.
precision highp float;
precision highp int;

uniform sampler2D uSource;
uniform ivec2 uAxis;
uniform int uTaps;
// exp(-0.5 tap^2 / sigma^2) for taps 1..16, computed once per frost on the CPU
uniform float uWeights[16];

out vec4 outColor;

void main() {
  ivec2 size = textureSize(uSource, 0);
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 sum = texelFetch(uSource, at, 0);
  float total = 1.0;
  for (int tap = 1; tap <= 16; tap += 1) {
    if (tap > uTaps) break;
    float weight = uWeights[tap - 1];
    ivec2 ahead = clamp(at + uAxis * tap, ivec2(0), size - 1);
    ivec2 behind = clamp(at - uAxis * tap, ivec2(0), size - 1);
    sum += (texelFetch(uSource, ahead, 0) + texelFetch(uSource, behind, 0)) * weight;
    total += 2.0 * weight;
  }
  outColor = sum / total;
}
