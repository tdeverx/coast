#version 300 es
// Frost, steps 2 and 3: one axis of a separable Gaussian over the cells.
precision highp float;
precision highp int;

uniform sampler2D uSource;
uniform ivec2 uAxis;
uniform int uTaps;
// exp(-0.5 tap^2 / sigma^2) for taps 1..16, computed once per frost on the CPU
uniform float uWeights[16];
// Coast: the first and last cell that belong to this frost, when several share a target
uniform ivec4 uBounds;

out vec4 outColor;

void main() {
  ivec2 at = clamp(ivec2(gl_FragCoord.xy), uBounds.xy, uBounds.zw);
  vec4 sum = texelFetch(uSource, at, 0);
  float total = 1.0;
  for (int tap = 1; tap <= 16; tap += 1) {
    if (tap > uTaps) break;
    float weight = uWeights[tap - 1];
    ivec2 ahead = clamp(at + uAxis * tap, uBounds.xy, uBounds.zw);
    ivec2 behind = clamp(at - uAxis * tap, uBounds.xy, uBounds.zw);
    sum += (texelFetch(uSource, ahead, 0) + texelFetch(uSource, behind, 0)) * weight;
    total += 2.0 * weight;
  }
  outColor = sum / total;
}
