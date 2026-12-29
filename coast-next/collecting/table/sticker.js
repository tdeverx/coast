// A sticker in the hand: vinyl that is still curled where it came off its sheet, and lies flat once it is pressed down.
import * as THREE from 'three';
import { tex, sheet } from '../../../renderers/awards/print-studio.js';
import { picture } from './print.js';

export async function makeSticker(url) {
  const image = await picture(url), g = sheet(image.width, image.height); g.drawImage(image, 0, 0);
  const map = tex(g), uniforms = { curl: { value: 1 }, lift: { value: 1 } };
  const bend = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float curl;
      vec3 roll(vec3 p, out vec3 across) { vec2 way = normalize(vec2(1., .72)); float s = dot(p.xy, way) - mix(.72, .16, curl), r = mix(.5, .23, curl); across = vec3(way, 0.); if (s <= 0.) return p; float a = min(s / r, 2.5), over = max(0., s - r * 2.5); p.xy += way * (sin(a) * r + cos(a) * over - s); p.z += (1. - cos(a)) * r + sin(a) * over; across = vec3(way * cos(a), sin(a)); return p; }\n` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 rolled; vec3 where = roll(position, rolled); vec3 along = vec3(-normalize(vec2(1., .72)).y, normalize(vec2(1., .72)).x, 0.); vec3 objectNormal = normalize(cross(rolled, along));')
      .replace('#include <begin_vertex>', 'vec3 transformed = where;');
    // Flat on the page it is only its picture, so it can be pressed into the wall without a change.
    shader.fragmentShader = 'uniform float lift;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(diffuseColor.rgb, outgoingLight, lift);\n#include <opaque_fragment>');
  };
  const shape = new THREE.PlaneGeometry(1, 1, 48, 48), group = new THREE.Group();
  const top = new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.5, transparent: false, roughness: 0.62, clearcoat: 0.3, clearcoatRoughness: 0.35, toneMapped: false, envMapIntensity: 0.9 });
  const under = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, alphaMap: null, map, alphaTest: 0.5, roughness: 0.8, side: THREE.BackSide, toneMapped: false });
  top.onBeforeCompile = bend; top.customProgramCacheKey = () => 'sticker';
  // Its back is paper: only the outline of the picture counts.
  under.onBeforeCompile = (shader) => { bend(shader); shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = diffuse;'); }; under.customProgramCacheKey = () => 'sticker-back';
  const dark = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: map }, lift: uniforms.lift }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform float lift; varying vec2 at; void main() { float a = 0.; float r = .012 + .05 * lift; for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) a += texture2D(map, at + (vec2(i, j) - 2.) * r * .5).a; gl_FragColor = vec4(0., 0., 0., a / 25. * mix(.34, .30, lift)); }' });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), dark); shadow.renderOrder = -1;
  group.add(shadow, new THREE.Mesh(shape, top), new THREE.Mesh(shape, under));
  return {
    group, map,
    /** 1 is in the hand, 0 is stuck. */
    set(curl, lift) { uniforms.curl.value = curl; uniforms.lift.value = lift; shadow.position.set(0.10 * lift + 0.008, -0.13 * lift - 0.012, -0.05 * lift - 0.002); },
    shadow,
    dispose() { shape.dispose(); map.dispose(); top.dispose(); under.dispose(); dark.dispose(); shadow.geometry.dispose(); },
  };
}
