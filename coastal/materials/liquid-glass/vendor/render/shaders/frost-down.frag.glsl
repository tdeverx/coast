#version 300 es
// Frost, step 1: average the backdrop over one cell (a few CSS px) per texel. Colors are
// averaged as color^gamma: above 1 the average leans to the lighter detail (light glass), below
// 1 to the darker (dark glass), which keeps the frost from looking muddy.
precision highp float;
precision highp int;

uniform sampler2D uSource;
uniform vec2 uSourceSize;
// source texels per cell
uniform float uCell;
// samples per axis
uniform int uTaps;
uniform float uGamma;
// Coast: where the frost's first cell stands in the target, when several share one
uniform vec2 uOrigin;

out vec4 outColor;

vec3 sampleAt(float u, float v, vec3 gamma) {
  vec4 texel = texture(uSource, vec2(u, v));
  return pow(max(texel.rgb, vec3(0.0)), gamma);
}

void main() {
  vec2 origin = (gl_FragCoord.xy - 0.5 - uOrigin) * uCell;
  // The samples lie on a grid: each column's u and each row's v, worked out once.
  float columns[8];
  float rows[8];
  for (int i = 0; i < 8; i += 1) {
    if (i >= uTaps) break;
    vec2 uv = (origin + (vec2(float(i)) + 0.5) / float(uTaps) * uCell) / uSourceSize;
    columns[i] = uv.x;
    rows[i] = uv.y;
  }
  vec3 gamma = vec3(uGamma);
  vec3 sum = vec3(0.0);
  // Static bounds let the compiler unroll the grid and use constant indices.
  // Keep the samples in row-major order and the macro on one line for minification.
#define GRID(N) for (int y = 0; y < N; y += 1) for (int x = 0; x < N; x += 1) sum += sampleAt(columns[x], rows[y], gamma)
  if (uTaps == 1) { GRID(1); }
  else if (uTaps == 2) { GRID(2); }
  else if (uTaps == 3) { GRID(3); }
  else if (uTaps == 4) { GRID(4); }
  else if (uTaps == 5) { GRID(5); }
  else if (uTaps == 6) { GRID(6); }
  else if (uTaps == 7) { GRID(7); }
  else { GRID(8); }
#undef GRID
  // Glass reads only the frost's color, so its alpha stays opaque.
  outColor = vec4(sum / float(uTaps * uTaps), 1.0);
}
