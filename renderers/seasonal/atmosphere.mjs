import { windSpeed, isNaturalWind } from './wind.mjs';
import { extraLooks, skyFunctions } from './sky-looks.mjs';
import { createNightSky, isNightSky } from './night-sky.mjs';

const functions = {
  moonlight: 'winter', lantern: 'christmas', copper: 'halloween', prism: 'pride',
  overcast: 'overcast', aurora: 'aurora', fog: 'valleyFog', sunbeams: 'sunbeams', storm: 'stormFront',
  ...extraLooks,
};
const looks = Object.keys(functions);
const windDriven = new Set(['moonlight', 'overcast', 'fog', 'sunbeams', 'shadows', 'breaking', 'seamist', 'whiteout']);
const staticLooks = new Set(['golden', 'blue']);
// Broad light and fog can move more slowly than distinct streaks or ripples.
const slowLight = new Set(['lantern','candles','overcast','fog','seamist','copper','golden','blue','shadows']);

const vertex = `
attribute vec2 point;
void main() { gl_Position = vec4(point, 0.0, 1.0); }
`;

const common = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 resolution;
uniform float aspect;
uniform float time;
uniform float flow;
uniform float sheetLight;
uniform float amount;


float hash(vec2 p) {
  vec3 h = fract(p.xyx * vec3(.1031, .1030, .0973));
  h += dot(h, h.yzx + 19.19);
  return fract((h.x + h.y) * h.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
             mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
}
float beam(float distance, float width) {
  float d = distance / width;
  return exp2(-d * d);
}
vec4 light(vec3 color, float opacity) { return vec4(color * opacity, opacity); }

`;

const legacyFunctions = {
  winter: `
vec4 winter(vec2 uv) {
  vec2 p=uv*vec2(aspect,1.);
  // A grazing silver light enters from above the frame on any backdrop.
  vec2 moonPoint=vec2(.38*aspect,-.046);
  vec2 delta=p-moonPoint;
  float dist=length(delta);
  float cloud=noise(vec2(p.x*3.5-flow*.035,p.y*9.4+.19));
  float veil=noise(vec2(p.x*9.3-flow*.069,p.y*26.+1.53+cloud*1.7));
  float cover=smoothstep(.35,.76,.62*cloud+.38*veil);
  float halo=beam(dist,.092)*.38+beam(dist,.23)*.19;
  float bank=beam(uv.y-.25-.063*(cloud-.5),.067)*cover;
  float litCloud=cover*beam(dist,.24)*(.15+.85*veil);
  float rays=beam(delta.x+delta.y*.36,.09)*smoothstep(.005,.08,delta.y)
               *(1.-smoothstep(.09,.42,delta.y))*(.23+.77*veil);
  vec4 source=light(vec3(.82,.91,1.),halo*(1.-.65*cover));
  return source + light(mix(vec3(.26,.37,.56),vec3(.64,.79,.92),litCloud),
                          (.070*bank+.38*litCloud+.14*rays)*(1.-source.a));
}`,

  christmas: `
vec4 christmas(vec2 uv) {
  // Distant lanterns hang at irregular depths. Reflected haze joins their warm pools.
  vec2 p=vec2(uv.x*aspect,uv.y);
  float haze=noise(p*vec2(3.8,6.2)+vec2(-flow*.042,1.67));
  float lightTotal=0.,hot=0.;
  for (int i=0;i<6;i++) {
    float n=float(i);
    float seed=hash(vec2(n,4.01));
    float xpos=(n+.36+.38*seed)/6.;
    float y=.36+.16*hash(vec2(n,7.84));
    vec2 delta=p-vec2(xpos*aspect,y);
    float size=.005+.009*seed;
    float outer=beam(length(delta*vec2(.87,1.14)),size*5.4);
    float paper=beam(length(delta/vec2(size,size*1.22)),.90);
    float breathe=.94+.06*sin(time*.56+seed*6.);
    hot+=paper*(.60+.40*seed)*breathe;
    lightTotal+=(.38*outer+.55*paper)*(.44+.56*seed)*breathe;
  }
  float valley=beam(uv.y-.46+.028*sin(p.x*5.),.082)*haze;
  vec3 color=mix(vec3(.94,.46,.17),vec3(1.,.85,.53),clamp(hot,0.,1.));
  return light(color,min(.90,lightTotal*.83+.11*valley));
}`,

  halloween: `
vec4 halloween(vec2 uv) {
  // Ribbons of valley mist catch the copper light near the tree line.
  float bank = noise(vec2(uv.x * 4.0 - flow * .064, uv.y * 6.6));
  float wisps = noise(vec2(uv.x * 10. - flow * .082, uv.y * 26.));
  float ridge = .50 - uv.x * .13 + .023 * sin(uv.x * 7. + time * .060) + .046 * (bank - .5);
  float haze = beam(uv.y - ridge, .053) * bank + .50 * beam(uv.y - ridge - .080, .027) * wisps;
  float canopy = beam(uv.y - .32, .18) * smoothstep(.24, .86, uv.x) * bank;
  vec3 copper = mix(vec3(.83,.42,.20), vec3(.99,.62,.27), .55);
  float filament = beam(uv.y - ridge + .031 * (wisps-.5), .012) * bank * wisps;
  return light(mix(copper,vec3(.98,.76,.49),filament), .26 * haze + .094 * canopy + .075 * filament);
}`,

  pride: `
vec4 pride(vec2 uv) {
  vec2 p=vec2(uv.x*aspect,uv.y);
  float film=noise(p*vec2(3.7,5.2)+vec2(-flow*.031,1.08));
  float x=uv.x-.51;
  float curve=.24+.23*x*x+.035*sin(p.x*3.6+time*.055)+.032*(film-.5);
  float distance=uv.y-curve;
  float spread=.045+.041*uv.x+.015*film;
  float hue=distance/spread*.29+.18*sin(p.x*2.3+time*.063);
  vec3 spectrum=.54+.46*cos(6.283185*(hue+vec3(.07,.73,.37)));
  float opening=.25+.75*smoothstep(.20,.75,film);
  float band=beam(distance,spread)*opening;
  float rim=beam(distance+.72*spread,.011)*opening;
  float echo=beam(distance-.122+.026*sin(p.x*3.9+time*.064),.017)*smoothstep(.32,.71,film);
  vec4 mainBand=light(mix(spectrum,vec3(1.,.94,.84),rim*.27),.36*band+.15*rim);
  vec3 echoHue=.58+.42*cos(6.283185*(hue+vec3(.15,.47,.76)));
  return mainBand+light(echoHue,.12*echo*(1.-mainBand.a));
}`,

  overcast: `
vec4 overcast(vec2 uv) {
  vec2 p=vec2(uv.x*aspect-flow*.017,uv.y);
  float bank=noise(p*vec2(2.4,4.7)+vec2(0.,.17));
  float wisps=noise(p*vec2(5.5,11.7)+vec2(-flow*.023,1.42)+1.15*bank);
  float fibre=noise(p*vec2(13.,22.)+vec2(-flow*.034,4.05)+1.04*wisps);
  float mass=.54*bank+.32*wisps+.14*fibre;
  float base=.21+.15*(bank-.5)+.071*(wisps-.5);
  float cover=(1.-smoothstep(base-.075,base+.18,uv.y))*(.26+.74*mass);
  float haze=beam(uv.y-.41-.064*(bank-.5),.106)*(.38+.62*wisps);
  float silver=beam(uv.y-base,.062)*smoothstep(.29,.69,.65*wisps+.35*fibre);
  vec3 grey=mix(vec3(.17,.23,.32),vec3(.70,.79,.82),smoothstep(.25,.76,mass));
  return light(mix(grey,vec3(.68,.76,.83),.54*silver),.48*cover+.17*haze+.10*silver);
}`,

  aurora: `
vec4 aurora(vec2 uv) {
  // A distant veil crosses the closer curtain. Each fold owns its own ray heights.
  float x=(uv.x-.5)*aspect, drift=time*.047;
  float fold=.5+.5*sin(x*5.7+drift+.89*sin(x*3.3-drift*.62));
  float hem=.29-.069*x+.063*sin(x*4.0+drift)+.032*sin(x*8.2-drift*.67);
  float up=hem-uv.y;
  float blades=noise(vec2(x*49.+up*7.8+drift,.75+drift*.08));
  float ripples=.5+.5*sin(x*99.+up*12.+2.2*sin(x*13.+drift));
  float height=.040+.090*fold+.042*blades;
  float column=smoothstep(-.004,.014,up)*exp2(-max(up,0.)/height*1.66);
  float edge=beam(up,.009+.004*fold);
  float foldLight=(.39+.61*fold)*(.26+.51*blades+.23*ripples);
  float rearUp=.160+.039*x+.044*sin(x*5.1-drift*.68+.9)-uv.y;
  float rear=beam(rearUp,.013)*.15 + smoothstep(-.008,.013,rearUp)*exp2(-max(0.,rearUp)*22.)*(.18+.24*blades);
  float sides=smoothstep(-.10,.24,uv.x)*(1.-smoothstep(.74,1.13,uv.x));
  vec3 lower=mix(vec3(.12,.91,.70),vec3(.53,1.,.73),fold);
  vec3 hue=mix(lower,vec3(.53,.45,.96),smoothstep(.04,.17,up+.026*(1.-fold)));
  vec4 front=light(hue,sides*(.37*edge*(.29+.71*fold)+.82*column*foldLight));
  return front + light(vec3(.35,.62,.91),rear*sides*(1.-front.a));
}`,

  valleyFog: `
vec4 valleyFog(vec2 uv) {
  float x=uv.x*aspect;
  float far=noise(vec2(x*2.7-flow*.031,1.49));
  float body=noise(vec2(x*4.6-flow*.078,uv.y*7.3+1.14)+far*.93);
  float curl=noise(vec2(x*8.9-flow*.127,uv.y*20.)+body*1.22);
  float wisp=noise(vec2(x*17.-flow*.157,uv.y*37.)+.97*curl);
  float farBank=beam(uv.y-.46-.027*(far-.5),.037)*(.24+.76*far);
  float ridge=.553+.098*(body-.5)+.033*(curl-.5);
  float edge=beam(uv.y-ridge,.025+.034*body);
  float bank=beam(uv.y-ridge-.025,.083)*smoothstep(.25,.72,.57*body+.43*far);
  float foreground=beam(uv.y-.644-.042*(curl-.5),.042+.025*body)*smoothstep(.38,.78,.45*curl+.55*wisp);
  vec3 fog=mix(vec3(.45,.54,.65),vec3(.81,.87,.86),.30+.43*curl+.25*wisp);
  return light(fog,.20*farBank+.35*bank+.16*edge*(.22+.78*curl)+.26*foreground);
}`,

  sunbeams: `
vec4 sunbeams(vec2 uv) {
  float x=(uv.x-.24)*aspect;
  float theta=x/(uv.y+.245);
  float gap=noise(vec2(theta*5.6-flow*.041,.97));
  float slots=noise(vec2(theta*16.4-flow*.065,2.37)+gap*.80);
  float dust=noise(vec2(uv.x*aspect*4.5-flow*.037,uv.y*7.8)+.87*gap);
  float pencil=smoothstep(.37,.79,.65*gap+.35*slots);
  float fan=beam(theta-.44,.59);
  float depth=1.-smoothstep(.02,.82,uv.y);
  float volumes=fan*depth*(.1+.9*pencil)*(.32+.68*dust);
  float skylight=beam(x-.06,.30)*beam(uv.y+.055,.19);
  vec3 sun=mix(vec3(.85,.64,.39),vec3(1.,.94,.79),.23+.61*gap+.16*slots);
  return light(sun,.39*volumes+.15*skylight*(.37+.63*dust));
}`,

  stormFront: `
vec4 stormFront(vec2 uv) {
  vec2 p=vec2(uv.x*aspect,uv.y);
  float broad=noise(p*vec2(2.8,4.7)+vec2(-flow*.058,.57));
  float curl=noise(p*vec2(6.4,9.1)+vec2(-flow*.092,1.13)+1.32*broad);
  float wisps=noise(p*vec2(13.2,17.5)+vec2(-flow*.124,2.79)+1.11*curl);
  float shelf=.248+.095*(broad-.5)+.058*(curl-.5)+.018*(wisps-.5)+.05*uv.x;
  float under=uv.y-shelf;
  float face=1.-smoothstep(-.14,.059,under);
  float rim=beam(under-.004,.028+.026*curl)*(.27+.48*curl+.25*wisps);
  float shaft=beam(uv.y-shelf-.078,.072)*smoothstep(.42,.74,curl*.65+wisps*.35);
  vec3 body=mix(vec3(.045,.068,.109),vec3(.31,.39,.46),smoothstep(.20,.79,.55*broad+.45*curl));
  vec4 cloud=light(mix(body,vec3(.54,.60,.67),rim*.78),.59*face*(.66+.34*wisps)+.19*rim+.095*shaft);
  float pocket=beam((uv.x-.61)*aspect,.20)*beam(under+.063,.071);
  vec4 flash=light(vec3(.76,.78,.91),sheetLight*pocket*(.49+.51*wisps)*.30);
  return flash + cloud*(1.-flash.a);
}`,
};
const bodies = {...legacyFunctions, ...skyFunctions};
const dependencies = {
  caustics: ['causticLines'],
};
const diffuse = new Set(['overcast','fog','seamist','whiteout','shadows','golden','blue','candles','lantern','copper']);
const optical = new Set(['aurora','disco']);
const softDetail = new Set(['moonlight','storm','sunbeams','breaking','projector','prism']);
// Vertical screen extents where each localised shader can contribute even a single visible level.
const skyExtent = {moonlight:[0,.79], lantern:[0,.87], copper:[.02,.78], prism:[0,.70],
  overcast:[0,.72], aurora:[0,.48], fog:[.28,.78], sunbeams:[0,.83],storm:[0,.55],
  breaking:[0,.80],seamist:[.13,.96]};
function fragmentFor(key) {
  const name = functions[key];
  const range = skyExtent[key];
  const outside = range ? `if (uv.y < ${range[0].toFixed(2)} || uv.y > ${range[1].toFixed(2)}) { gl_FragColor = vec4(0.); return; }` : '';
  const helpers = (dependencies[key] || []).map(id => bodies[id]).join('\n');
  return `${common}
${helpers}
${bodies[name]}
void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  uv.y = 1. - uv.y;
  ${outside}
  vec4 sky = ${name}(uv);
  // One quantisation step of signed luminance dither prevents banding while keeping
  // smooth colour fields free of visible, grid-locked noise on a black canvas.
  float noiseFloor = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5) / 255.;
  sky.rgb += noiseFloor * smoothstep(0., .035, sky.a);
  sky *= amount;
  gl_FragColor = sky;
}`;
}

function createDiffuseAtmosphere(canvas, signal) {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power',
  });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  const vert = compile(gl.VERTEX_SHADER, vertex);
  if (!vert) return null;
  const programs = new Map();
  function getProgram(index) {
    if (programs.has(index)) return programs.get(index);
    const frag = compile(gl.FRAGMENT_SHADER,fragmentFor(looks[index]));
    if (!frag) return null;
    const program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.bindAttribLocation(program, 0, 'point');
    gl.linkProgram(program);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program); return null;
    }
    const uniforms = Object.fromEntries(['resolution','aspect','time','flow','sheetLight','amount']
      .map(name => [name, gl.getUniformLocation(program, name)]));
    const renderer = {program, uniforms};
    programs.set(index, renderer);
    return renderer;
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.ONE,gl.ONE);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  let wind = {direction: 'auto', strength: 'auto', gusts: 'steady'}, flow = 0;
  let intensity = .65, clock = 0, previousTick = 0, timer = 0, look = -1;
  let blendProgress = 1;
  const weights = new Float32Array(looks.length);
  const previous = new Float32Array(looks.length);
  // Fading the cached frame out lets a disabled look stop drawing immediately.
  function fadeCanvas() {
    canvas.style.transition = paused ? 'none' : 'opacity .52s ease';
    canvas.style.opacity = look < 0 || intensity === 0 ? '0' : '1';
  }
  function blend(dt) {
    // Progress advances only on a rendered tick. Pausing or hiding the preview
    // holds the exact last frame even halfway between two atmospheres.
    blendProgress = Math.min(1, blendProgress + dt / .68);
    const eased = blendProgress * blendProgress * (3 - 2 * blendProgress);
    for (let i = 0; i < weights.length; i++) {
      const target = i === look ? 1 : 0;
      weights[i] = previous[i] + (target - previous[i]) * eased;
    }
  }
  function draw() {
    if (look < 0 || intensity === 0 || document.hidden) return;
    const pulse = Math.min(1, Math.abs((clock % 18) - 8) / 1.4);
    const sheetLight = motion.matches ? 0 : .5 + .5 * Math.cos(pulse * Math.PI);
    let passes = 0;
    // One small program per look keeps inactive shaders off the GPU. During a
    // handoff, add only the contributing premultiplied frames in proportion.
    for (let i = 0; i < weights.length; i++) {
      if (weights[i] <= .001) continue;
      const {program,uniforms} = programs.get(i);
      gl.useProgram(program);
      if (passes === 1) gl.enable(gl.BLEND);
      gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);
      gl.uniform1f(uniforms.aspect,canvas.width / canvas.height);
      gl.uniform1f(uniforms.time, clock);
      gl.uniform1f(uniforms.flow, flow);
      gl.uniform1f(uniforms.sheetLight, sheetLight);
      gl.uniform1f(uniforms.amount, intensity * weights[i]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      passes++;
    }
    if (passes > 1) gl.disable(gl.BLEND);
  }
  function schedule() {
    const name = looks[look];
    const still = staticLooks.has(name) || (wind.strength === 'still' && windDriven.has(name))
      || (motion.matches && name === 'storm' && wind.strength === 'still');
    if (look >= 0 && !paused && !document.hidden && intensity > 0 && (blendProgress < 1 || !still)) {
      if (!timer) {
        const cadence = slowLight.has(name) ? 90 : name === 'aurora' || name === 'disco' ? 72 : 56;
        timer = setTimeout(tick, blendProgress < 1 ? 32 : cadence);
      }
      return;
    }
    clearTimeout(timer);
    timer = previousTick = 0;
  }
  function tick() {
    timer = 0;
    const now = performance.now();
    const dt = previousTick ? Math.min((now - previousTick) / 1000, .12) : 0;
    clock += dt;
    // Cloud drift is slower than near-field precipitation. Integrating offset lets
    // a change of wind direction reverse the motion without jumping the texture.
    flow += dt * (isNaturalWind(wind) ? 1 : windSpeed(wind) / 14);
    previousTick = now;
    const handingOff = blendProgress < 1;
    blend(dt);
    if (handingOff && blendProgress === 1) sizeBuffer();
    draw();
    schedule();
  }
  function sizeBuffer() {
    if (look < 0 && (!canvas.width || !canvas.height || Number(canvas.style.opacity) === 0)) {
      if (canvas.width !== 1 || canvas.height !== 1) canvas.width = canvas.height = 1;
      gl.viewport(0,0,1,1);
      return;
    }
    const onlyDiffuse = diffuse.has(looks[look]) && weights.every((weight,i) => weight <= .001 || diffuse.has(looks[i]));
    const onlySoft = softDetail.has(looks[look]) && weights.every((weight,i) => weight <= .001 || diffuse.has(looks[i]) || softDetail.has(looks[i]));
    const onlyOptical = optical.has(looks[look]) && weights.every((weight,i) => weight <= .001 || optical.has(looks[i]));
    const w = Math.max(1,canvas.clientWidth), h = Math.max(1,canvas.clientHeight);
    let scale = Math.min(.40,560/w,350/h);
    if (onlyDiffuse) scale = Math.min(.32,304/w,190/h);
    else if (onlySoft) scale = Math.min(.36,416/w,260/h);
    else if (onlyOptical) scale = Math.min(.40,480/w,300/h);
    const width = Math.max(1, Math.round(w * scale));
    const height = Math.max(1, Math.round(h * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
  }
  function resize() {
    sizeBuffer();
    draw();
  }
  motion.addEventListener('change', () => {
    draw();
    schedule();
  }, {signal});
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) draw();
    schedule();
  }, {signal});
  canvas.addEventListener('transitionend', event => {
    if (event.propertyName === 'opacity' && look < 0) sizeBuffer();
  }, {signal});
  fadeCanvas();
  resize();
  schedule();

  return {
    resize,
    destroy() {
      clearTimeout(timer);
      for (const {program} of programs.values()) gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      gl.deleteShader(vert);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
    setWind(value) { wind = value; schedule(); },
    setLook(name) {
      const next = looks.indexOf(name);
      if (next < 0 && name !== 'none') return false;
      if (look === next) return true;
      if (next >= 0 && !getProgram(next)) return false;
      previous.set(weights);
      const interpolate = look >= 0 && next >= 0 && !paused && !document.hidden && intensity > 0;
      look = next;
      blendProgress = interpolate ? 0 : 1;
      blend(0);
      if (look >= 0) sizeBuffer();
      fadeCanvas();
      if (look < 0 && paused) sizeBuffer();
      draw();
      schedule();
      return true;
    },
    setIntensity(value) {
      intensity = Math.max(0, Math.min(1, value));
      fadeCanvas();
      draw();
      schedule();
    },
    setPaused(value) {
      if (paused === value) return;
      paused = value;
      // Off/on uses compositor opacity. Its transition must hold mid-fade too.
      for (const fade of canvas.getAnimations()) {
        if (paused) fade.pause(); else fade.play();
      }
      schedule();
    },
  };
}


export function createAtmosphere(canvas, signal) {
  let diffuseSky, attempted = false;
  const night = createNightSky(canvas, signal);
  // CSS scales the existing frame during a sheet expansion. Resize the actual
  // drawing buffers once the presentation has reached its new dimensions.
  let resizeTimer;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { diffuseSky?.resize(); night.resize(); }, 100);
  }
  const bounds = new ResizeObserver(scheduleResize);
  bounds.observe(canvas.parentElement);
  window.addEventListener('resize', scheduleResize, {passive:true,signal});
  let wind = {direction:'auto', strength:'auto', gusts:'steady'}, paused = false, intensity = .65;
  return {
    setLook(name) {
      const diffuse = name !== 'none' && !isNightSky(name);
      if (!attempted && diffuse) {
        attempted = true;
        diffuseSky = createDiffuseAtmosphere(canvas, signal);
        diffuseSky?.setWind(wind);
        diffuseSky?.setPaused(paused);
        diffuseSky?.setIntensity(intensity);
      }
      night.setLook(name);
      const supported = diffuseSky?.setLook(diffuse ? name : 'none');
      const unsupported = diffuse && !supported ? name : undefined;
      if (unsupported) diffuseSky?.setLook('none');
      const host = canvas.parentElement;
      if (host.dataset.unsupportedLook !== unsupported) {
        if (unsupported) host.dataset.unsupportedLook = unsupported;
        else delete host.dataset.unsupportedLook;
        window.dispatchEvent(new Event('coast:seasonal-atmosphere-capability'));
      }
    },
    setWind(value) { wind = value; diffuseSky?.setWind(value); },
    setPaused(value) { paused = value; diffuseSky?.setPaused(value); night.setPaused(value); },
    setIntensity(value) { intensity = value; diffuseSky?.setIntensity(value); night.setIntensity(value); },
    destroy() { bounds.disconnect(); clearTimeout(resizeTimer); diffuseSky?.destroy(); night.destroy(); },
  };
}
