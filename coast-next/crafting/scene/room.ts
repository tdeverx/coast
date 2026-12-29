/** The room everything stands in: one table, soft lights as in a studio, and the glow of whatever is on it. */
import * as THREE from 'three';

/** Large soft lamps in a dark room, for what glass and glaze mirror. */
export function lamps(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene(), box = new THREE.BoxGeometry(), wall = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: '#0c0d11', side: THREE.BackSide })); wall.scale.setScalar(20); room.add(wall);
  const lamp = (x: number, y: number, z: number, w: number, h: number, bright: number, colour = '#fff') => { const one = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(bright), side: THREE.DoubleSide })); one.position.set(x, y, z); one.lookAt(0, 0, 0); room.add(one); };
  lamp(0, 8, 1, 7, 5, 7, '#fff4e6'); lamp(-8, 2.5, 2, 1.6, 7, 9, '#ffffff'); lamp(8, 3, -1, 1.2, 7, 7, '#dfe8ff'); lamp(5, 2, 8, 3, 3, 1.2); lamp(-4, 1, -9, 6, 3, 1.4, '#ffe9d2'); lamp(0, -8, 0, 14, 14, 0.12);
  const maker = new THREE.PMREMGenerator(renderer), made = maker.fromScene(room, 0.012).texture; maker.dispose(); return made;
}

const wallShader = {
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 at; uniform vec3 glow; uniform vec3 second; uniform float much;
    float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { vec2 p = (at - vec2(0.5, 0.5)) * vec2(2.4, 1.9); float d = length(p); float a = exp(-d * d * 3.2); float b = exp(-dot(p - vec2(0.55, 0.1), p - vec2(0.55, 0.1)) * 5.0);
      vec3 c = glow * a * 0.17 + second * b * 0.07; gl_FragColor = vec4(c * much, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 160.0; }`,
};
/** The dark behind it, with a glow in the colours of what is in front. */
export function wall() {
  const uniforms = { glow: { value: new THREE.Color('#8a5a2a') }, second: { value: new THREE.Color('#3a4a7a') }, much: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.ShaderMaterial({ uniforms, ...wallShader, depthWrite: false })); mesh.position.set(0, 1.4, -6); mesh.renderOrder = -2;
  return Object.assign(mesh, { uniforms });
}

/** Dark polished stone. What stands on it shows in it, the softer the higher it is. */
export class Table extends THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> {
  readonly target = new THREE.WebGLRenderTarget(512, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType, samples: 0 });
  readonly shines = { mirror: { value: this.target.texture }, matrix: { value: new THREE.Matrix4() }, glow: { value: new THREE.Color('#8a5a2a') }, wide: { value: 512 } };
  private eye = new THREE.PerspectiveCamera();
  constructor() {
    super(new THREE.PlaneGeometry(40, 22), new THREE.MeshStandardMaterial({ color: '#0b0a0c', roughness: 0.55, metalness: 0, envMapIntensity: 0.12, transparent: true }));
    this.rotation.x = -Math.PI / 2; this.receiveShadow = true; this.renderOrder = -1;
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.shines);
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'uniform mat4 matrix; varying vec4 vMirror; varying vec3 vPlace; void main() { vec4 there = modelMatrix * vec4(position, 1.0); vMirror = matrix * there; vPlace = there.xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform sampler2D mirror; uniform vec3 glow; uniform float wide; varying vec4 vMirror; varying vec3 vPlace; void main() {`).replace('#include <opaque_fragment>', `
        { vec2 uv = vMirror.xy / vMirror.w; vec3 seen = vec3(0.0); float all = 0.0; float lod = log2(wide / 512.0) + 1.8; float turned = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
          for (int i = 0; i < 12; i++) { float a = float(i) * 2.399 + turned, r = sqrt(float(i) / 12.0) * 0.012; vec2 to = uv + vec2(cos(a) * r, sin(a) * r * 2.2); seen += min(textureLod(mirror, to, lod).rgb, vec3(0.9)); all += 1.0; }
          seen /= all; float facing = saturate(dot(normalize(vViewPosition), normal)); float shine = mix(0.36, 0.07, facing);
          outgoingLight += seen * shine; float away = length(vPlace.xz * vec2(0.42, 0.62)); outgoingLight += glow * 0.02 * exp(-away * away); diffuseColor.a = smoothstep(-4.2, -1.2, vPlace.z); }
        #include <opaque_fragment>`);
    };
  }
  size(width: number, height: number) { this.target.setSize(width, height); this.shines.wide.value = width; }
  /** Draws the room upside down, for the mirror. */
  look(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const eye = this.eye; eye.copy(camera, false); eye.projectionMatrix.copy(camera.projectionMatrix);
    const from = camera.getWorldPosition(new THREE.Vector3()), to = camera.getWorldDirection(new THREE.Vector3()).add(from); from.y *= -1; to.y *= -1; eye.position.copy(from); eye.up.set(0, 1, 0); eye.lookAt(to); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    // It looks from under the table, and what it sees is turned over sideways, so that is undone in the place it is read from.
    this.shines.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const cut = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.03), before = renderer.getRenderTarget(), clips = renderer.clippingPlanes, shadows = renderer.shadowMap.autoUpdate, tone = renderer.toneMapping;
    this.visible = false; renderer.clippingPlanes = [cut]; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, eye);
    renderer.setRenderTarget(before); renderer.clippingPlanes = clips; renderer.shadowMap.autoUpdate = shadows; renderer.toneMapping = tone; this.visible = true;
  }
}
