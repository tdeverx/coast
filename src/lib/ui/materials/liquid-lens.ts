// Optics adapted from liquidGL v3.0.0 by NaughtyDuk (MIT). See static/licenses/liquidGL-MIT.txt.
const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = (position + 1.0) * 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;
const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D scene;
uniform vec2 size, texel, tiltAngles;
uniform vec4 bounds;
uniform bool specular;
uniform float radius, bevel, depth, refraction, dispersion, frost, zoom, dye;
uniform vec3 tint;
uniform float phase;

// liquidGL's Frost kernel uses the lens UV as its seed and the capture's texel size.
float random(vec2 seed) {
  return fract(sin(dot(seed, vec2(12.9898, 78.233))) * 43758.5453123);
}
vec3 sampleLens(vec2 p, vec2 split) {
  bool separateChannels = any(notEqual(split, vec2(0.0)));
  if (frost > 0.0) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      float angle = random(uv + float(i)) * 6.283185;
      float distance = sqrt(random(uv - float(i))) * (4.0 * frost);
      vec2 tap = p + vec2(cos(angle), sin(angle)) * texel * distance;
      vec3 color = texture2D(scene, tap).rgb;
      if (separateChannels) {
        color.r = texture2D(scene, tap + split).r;
        color.b = texture2D(scene, tap - split).b;
      }
      sum += color;
    }
    return sum / 16.0;
  }
  vec3 centerColor = texture2D(scene, p).rgb;
  vec3 color = centerColor;
  color += texture2D(scene, p + vec2(texel.x, 0.0)).rgb + texture2D(scene, p - vec2(texel.x, 0.0)).rgb;
  color += texture2D(scene, p + vec2(0.0, texel.y)).rgb + texture2D(scene, p - vec2(0.0, texel.y)).rgb;
  color *= 0.2;
  if (dispersion > 0.0) {
    color.r = separateChannels ? texture2D(scene, p + split).r : centerColor.r;
    color.b = separateChannels ? texture2D(scene, p - split).b : centerColor.b;
  }
  return color;
}
float surfaceDistance(vec2 p) {
  vec2 q = abs(p) - size * 0.5 + radius;
  return length(max(q, 0.0)) - radius;
}
void main() {
  vec2 face = (uv - 0.5) * vec2(size.x, -size.y);
  float distance = surfaceDistance(face);
  float coverage = 1.0 - smoothstep(-0.5, 0.5, distance);
  if (coverage <= 0.0) { gl_FragColor = vec4(0.0); return; }

  vec2 opticalPoint = face * vec2(1.0, -1.0);
  vec2 direction = normalize(opticalPoint / size.y + vec2(0.000001));
  vec2 corner = max(abs(face) - size * 0.5 + radius, 0.0);
  float roundness = smoothstep(0.0, max(1.0, radius * 0.5), min(corner.x, corner.y));
  if (roundness > 0.0) direction = normalize(mix(direction, sign(opticalPoint) * normalize(corner), roundness));
  float width = bevel * min(size.x, size.y);
  float edge = 1.0 - smoothstep(0.0, max(width, 0.001), -distance);
  vec2 bend = direction
            * (edge * refraction + pow(edge, 10.0) * depth)
            * smoothstep(0.15, 0.45, length(face) / size.y);
  vec2 localUV = (uv - 0.5) / zoom + 0.5;
  vec2 mapped = bounds.xy + vec2(localUV.x, 1.0 - localUV.y) * bounds.zw;
  vec2 refracted = mapped + bend - 0.05 * tan(radians(vec2(tiltAngles.y, -tiltAngles.x)));
  vec2 outside = max(-refracted, refracted - 1.0);
  vec2 samplePoint = mix(refracted, mapped, smoothstep(0.0, 0.01, max(outside.x, outside.y)));
  vec3 color = sampleLens(samplePoint, -bend * dispersion);
  color = mix(color, color * tint, dye);
  if (specular) {
    vec2 surface = (opticalPoint + size * 0.5) / size;
    vec2 first = 0.5 + 0.6 * vec2(sin(phase * 0.2), cos(phase * 0.3));
    vec2 second = 0.5 + 0.6 * vec2(sin(1.5 - phase * 0.4), cos(phase * 0.25 - 0.5));
    color += 0.10 * (1.0 - smoothstep(0.0, 0.4, length(surface-first)))
           + 0.08 * (1.0 - smoothstep(0.0, 0.5, length(surface-second)));
  }
  gl_FragColor = vec4(color * coverage, coverage);
}`;

export const defaults = {
  frost: 0, refraction: 0.01, bevel: 0.15, depth: 0.08, dispersion: 0,
  zoom: 1, specular: true, dye: 0, tint: '#000000',
  animate: true, shadow: true, tilt: false, draggable: true,
  tiltFactor: 5, tiltEase: 400,
  resolution: 2, fade: true,
};

type Point = [number, number];
type Frame = {
  size: Point; sceneSize: Point; center: Point; tiltAngles: Point;
  phase: number; radius: number; pixelRatio: number; options: Readonly<typeof defaults>;
};

function createProgram(gl: WebGLRenderingContext, fragmentSource: string) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { gl.deleteProgram(program); return null; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, 'position');
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function createTexture(gl: WebGLRenderingContext) {
  const texture = gl.createTexture();
  if (!texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

export function mountLens(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  const program = createProgram(gl, fragment);
  const buffer = gl.createBuffer();
  const texture = createTexture(gl);
  function destroy() {
    gl!.deleteTexture(texture); gl!.deleteBuffer(buffer);
    gl!.deleteProgram(program);
  }
  if (!program || !texture || !buffer) { destroy(); return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  for (const key of ['size','bounds','radius','bevel','depth','refraction','dispersion','frost','zoom','specular','dye','tint','phase','texel','tiltAngles']) {
    uniforms.set(key, gl.getUniformLocation(program, key));
  }
  let textureWidth = 0, textureHeight = 0;
  // The editor supplies a new options snapshot on edit. WebGL retains these uniforms between draws.
  let previousOptions: Frame['options'] | undefined;
  return {
    textureLimit: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    upload(scene: HTMLCanvasElement) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (scene.width === textureWidth && scene.height === textureHeight) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, scene);
        return;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
      textureWidth = scene.width;
      textureHeight = scene.height;
      gl.uniform2f(uniforms.get('texel')!, 1 / textureWidth, 1 / textureHeight);
    },
    draw(frame: Frame) {
      if (!textureWidth) return;
      const { size, pixelRatio, options } = frame;
      const width = Math.max(1, Math.round(size[0] * pixelRatio)), height = Math.max(1, Math.round(size[1] * pixelRatio));
      if (canvas.width !== width || canvas.height !== height) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
      }
      gl.useProgram(program);
      gl.viewport(0, 0, width, height);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const [sceneW, sceneH] = frame.sceneSize;
      gl.uniform4f(uniforms.get('bounds')!, (frame.center[0] - size[0]/2) / sceneW, (frame.center[1] - size[1]/2) / sceneH, size[0] / sceneW, size[1] / sceneH);
      gl.uniform2f(uniforms.get('size')!, size[0] * pixelRatio, size[1] * pixelRatio);
      gl.uniform2f(uniforms.get('tiltAngles')!, ...frame.tiltAngles);
      if (options !== previousOptions) {
        gl.uniform1i(uniforms.get('specular')!, Number(options.specular));
        for (const key of ['bevel','depth','refraction','dispersion','frost','zoom','dye'] as const) {
          gl.uniform1f(uniforms.get(key)!, options[key]);
        }
        const rgb = Number.parseInt(options.tint.slice(1), 16);
        gl.uniform3f(uniforms.get('tint')!, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
        previousOptions = options;
      }
      gl.uniform1f(uniforms.get('phase')!, frame.phase);
      gl.uniform1f(uniforms.get('radius')!, Math.min(frame.radius, size[0]/2, size[1]/2) * pixelRatio);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy,
  };
}
