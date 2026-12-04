// Diffuse light and cloud fields share the low-resolution atmosphere buffer.
export const extraLooks = {
  shadows: 'passingShadows', breaking: 'breakingSun', golden: 'goldenHour', blue: 'blueHour',
  heat: 'heatMirage', seamist: 'seaMist', whiteout: 'whiteout',
  candles: 'candleDusk',
  caustics: 'underwater', projector: 'projectorBeam', disco: 'discoSweep',
};

export const skyFunctions = {
  passingShadows: `
vec4 passingShadows(vec2 uv) {
  vec2 p=vec2(uv.x*aspect,uv.y*1.8);
  float broad=noise(p*2.4+vec2(-flow*.062,.31));
  float folds=noise(p*4.8+vec2(-flow*.087,1.39)+broad*1.08);
  float lace=noise(p*10.9+vec2(-flow*.130,.53)+folds*.93);
  float coverage=.51*broad+.34*folds+.15*lace;
  float shade=smoothstep(.30,.71,coverage);
  // A bright, fine crescent catches the opening edge of the moving cloud shadow.
  float fringe=beam(coverage-.40,.072)*smoothstep(.37,.74,folds)*(.024+.037*lace);
  vec4 sun=light(vec3(.94,.90,.74),fringe);
  return sun+light(mix(vec3(.042,.081,.137),vec3(.095,.15,.20),broad),shade*.44*(1.-sun.a));
}`,

  breakingSun: `
vec4 breakingSun(vec2 uv) {
  float x=(uv.x-.34)*aspect;
  float cloud=noise(vec2(uv.x*aspect*3.4-flow*.055,uv.y*6.3+.58));
  float detail=noise(vec2(uv.x*aspect*8.8-flow*.093,uv.y*17.6+1.41)+1.12*cloud);
  float aperture=beam(x+.035*(cloud-.5),.31);
  float shelf=.125+.142*(cloud-.20)+.043*(detail-.5);
  float ceiling=(1.-smoothstep(shelf-.064,shelf+.04,uv.y))*(1.-.85*aperture);
  float theta=(x+.006*sin(flow*.053))/(uv.y+.19);
  float slots=noise(vec2(theta*6.2-flow*.029,.82));
  float slivers=noise(vec2(theta*14.6-flow*.060,2.74)+.60*slots);
  float fan=smoothstep(.27,.78,.64*slots+.36*slivers)*beam(theta-.09,.83);
  float fall=(1.-smoothstep(.13,.78,uv.y))*(.32+.68*detail);
  float rim=beam(uv.y-shelf,.022+.016*detail)*aperture*(.27+.73*detail);
  vec4 shafts=light(vec3(1.,.87,.57),.40*fan*fall+.30*rim);
  return shafts+light(mix(vec3(.13,.19,.27),vec3(.36,.43,.47),cloud),.39*ceiling*(1.-shafts.a));
}`,

  goldenHour: `
vec4 goldenHour(vec2 uv) {
  // Raking light from beyond the frame works even when the artwork already contains a sun.
  vec2 p = (uv - vec2(1.015,.32)) * vec2(aspect, 1.);
  float horizon = beam(p.y + p.x * .09, .124 + .047 * smoothstep(-1.,0.,p.x));
  float halo = beam(length(p * vec2(.74,1.)),.37);
  vec4 glow = light(mix(vec3(1.,.52,.16), vec3(1.,.91,.64), halo),
                    .255 * horizon + .35 * halo);
  return glow + light(vec3(.32,.12,.15), .13 * smoothstep(.48,.94,uv.y) * (1. - glow.a));
}`,

  blueHour: `
vec4 blueHour(vec2 uv) {
  float band = beam(uv.y - .425 + .035 * (uv.x - .5), .078) * (.65 + .35 * uv.x);
  float zenith = 1. - smoothstep(.04,.54,uv.y);
  vec4 rose = light(vec3(.86,.55,.61), band * .27);
  return rose + light(mix(vec3(.18,.29,.54),vec3(.075,.10,.29),zenith),
                      (.13 + .30 * zenith) * (1. - rose.a));
}`,

  heatMirage: `
vec4 heatMirage(vec2 uv) {
  vec2 p = vec2(uv.x * aspect, uv.y);
  float noiseA = noise(vec2(p.x * 19. + flow*.16, p.y*4.6-time*.27));
  float turbulence = noise(vec2(p.x * 12. + noiseA*.7, p.y*17.-time*.7));
  float air = smoothstep(.35,.61,uv.y) * (1.-smoothstep(.74,.99,uv.y));
  float bend = uv.y + .018 * noiseA + .012 * turbulence;
  float bands = pow(.5 + .5*cos(bend*154.+noiseA*2.), 5.);
  return light(vec3(1.,.84,.64), air*(.032 + .14*bands)*(.35+.65*turbulence));
}`,

  seaMist: `
vec4 seaMist(vec2 uv) {
  vec2 p=vec2(uv.x*aspect,uv.y);
  float bank=noise(p*vec2(3.1,7.2)+vec2(-flow*.055,.62));
  float swell=noise(p*vec2(5.9,13.)+vec2(-flow*.093,1.45)+1.22*bank);
  float eddy=noise(p*vec2(13.4,35.)+vec2(-flow*.14,.39)+1.52*swell);
  float shelf=.484+.059*(bank-.5)+.029*sin(p.x*8.-flow*.043+.88*swell);
  float sheet=beam(uv.y-shelf,.038+.073*swell)*(.36+.64*bank);
  float crest=beam(uv.y-shelf+.021+.026*(eddy-.5),.016+.009*swell)*swell;
  float lower=beam(uv.y-.61-.052*(swell-.5),.077)*(.19+.81*eddy);
  vec3 salt=mix(vec3(.35,.59,.65),vec3(.85,.93,.87),.21+.45*swell+.28*eddy);
  return light(salt,.27*sheet+.19*crest+.12*lower);
}`,

  whiteout: `
vec4 whiteout(vec2 uv) {
  // Blowing snow first veils the distance, then passes close in softer spindrift.
  vec2 p = vec2(uv.x * aspect, uv.y);
  float bank = noise(p * vec2(1.9,3.7) + vec2(-flow*.081,.62));
  vec2 drift = vec2(p.x - flow*.095, p.y + .13*p.x + .055*bank);
  float body = noise(drift*vec2(3.4,7.5)+2.13);
  float plume = smoothstep(.24,.81,.65*bank+.35*body);
  float curled = drift.y + .058*(body-.5) + .012*sin(p.x*8.-flow*.07);
  float filament = noise(vec2(p.x*7.2-flow*.23,curled*31.+2.1*bank));
  float spindrift = smoothstep(.52,.85,filament) * (.18+.82*plume);
  float lightSource = beam(length((uv-vec2(.43,.30))*vec2(aspect*.80,1.)),.46);
  float distant = beam(uv.y-.47+.055*(bank-.5),.23);
  vec3 frost = mix(vec3(.57,.67,.76),vec3(.94,.97,1.),.32+.46*plume+.20*lightSource);
  return light(frost,.13+.19*distant+.24*plume+.072*spindrift+.095*lightSource);
}`,

  candleDusk: `
vec4 candleDusk(vec2 uv) {
  // Local candlelight rises from beyond the lower corners into pooled, still air.
  vec2 p=vec2(uv.x*aspect,uv.y);
  float smoke=noise(p*vec2(4.,7.)+vec2(2.1,-time*.052));
  float slow=.93+.05*sin(time*.91)+.025*sin(time*2.17+.81);
  vec2 left=(uv-vec2(-.014,.80))*vec2(aspect,1.);
  vec2 right=(uv-vec2(1.034,.71))*vec2(aspect,1.);
  float nearGlow=beam(length(left*vec2(1.,.71)),.185)+.76*beam(length(right*vec2(1.,.80)),.164);
  float spill=beam(left.x+left.y*.11-.025*(smoke-.5),.105)*beam(left.y+.145,.31);
  float air=beam(right.x-right.y*.18,.092)*beam(right.y+.14,.26);
  vec4 flame=light(mix(vec3(.87,.32,.10),vec3(1.,.69,.32),clamp(nearGlow,0.,1.)),
                   slow*(.50*nearGlow+.14*spill*(.47+.53*smoke)+.12*air));
  return flame+light(vec3(.19,.080,.12),(.12+.13*(1.-smoothstep(.07,.73,uv.y)))*(1.-flame.a));
}`,

  causticLines: `
float causticLines(vec2 p) {
  // Where neighbouring rays converge, the projected water surface makes a fold.
  // Crossing swells give weighted, interrupted light instead of polygon borders.
  vec2 u = vec2(.91,.415), v = vec2(-.36,.93), w = vec2(.61,-.79);
  float a = .94*cos(dot(p,u)*1.73 + time*.37);
  float b = .83*cos(dot(p,v)*2.13 - time*.28 + .56);
  float c = .55*cos(dot(p,w)*2.87 + time*.44 - 1.21);
  float xx = 1. + a*u.x*u.x + b*v.x*v.x + c*w.x*w.x;
  float yy = 1. + a*u.y*u.y + b*v.y*v.y + c*w.y*w.y;
  float xy = a*u.x*u.y + b*v.x*v.y + c*w.x*w.y;
  float fold = xx*yy - xy*xy;
  return .72*beam(fold,.078)+.28*beam(fold,.21);
}`,

  underwater: `
vec4 underwater(vec2 uv) {
  vec2 p=vec2(uv.x*aspect,uv.y);
  vec2 water=p*vec2(14.1,16.9)+vec2(flow*.029,time*.05);
  water += .44*vec2(sin(water.y*.93+water.x*.38-time*.15),cos(water.x*.72-water.y*.41+time*.16));
  float caustic=causticLines(water);
  float focus=.53+.47*sin(water.y*.49+1.2*sin(water.x*.72-time*.17));
  float depth=1.-smoothstep(.20,1.06,uv.y);
  float a=caustic*(.26+.65*focus)*(.36+.64*depth);
  vec4 glow=light(mix(vec3(.26,.73,.83),vec3(.89,1.,.79),.30+.70*focus),.62*a);
  return glow + light(mix(vec3(.025,.14,.23),vec3(.035,.35,.40),depth),(.18+.13*depth)*(1.-glow.a));
}`,

  projectorBeam: `
vec4 projectorBeam(vec2 uv) {
  vec2 p = vec2((uv.x+.06)*aspect,uv.y-.47);
  float angle = (p.y + p.x*.098)/max(p.x,.002);
  if (abs(angle)>.32) return vec4(0.);
  float aperture = 1.-smoothstep(.102,.185,abs(angle));
  float scatter = noise(vec2(p.x*3.2-flow*.065,angle*17.+1.96));
  float plumes = noise(vec2(p.x*6.9-flow*.10,angle*42.+scatter*1.26+time*.052));
  float lamp = 1./(1.+p.x*.98);
  float barrel = beam(angle+.012,.079);
  float core = (.21+.45*scatter+.18*plumes)*aperture*(.56+.44*barrel);
  float penumbra = beam(angle+.012,.197)*.075;
  // Sparse dust catches the projected light only as it crosses the cone.
  vec2 dust=p*vec2(42.,51.)+vec2(time*.14,-time*.23);
  vec2 tile=floor(dust);
  float seed=hash(tile+4.21);
  vec2 grain=fract(dust)-(.19+.62*vec2(hash(tile-3.1),hash(tile+7.7)));
  float speck=beam(length(grain),.095+.021*seed)*smoothstep(.80,.98,seed)*aperture;
  vec3 tone=mix(vec3(.72,.56,.39),vec3(1.,.92,.74),.38+.37*scatter+.21*barrel);
  return light(tone, lamp*(.57*core+penumbra)+.37*speck*lamp);
}`,

  discoSweep: `
vec4 discoSweep(vec2 uv) {
  vec2 p=vec2(uv.x*aspect,uv.y);
  float reach=1.-smoothstep(.55,.92,uv.y);
  if (reach<.002) return vec4(0.);
  // Reflected mirror facets form interrupted curved rows as a ball turns.
  float phase=time*.115;
  float sweep=.20*sin(phase);
  float angle=p.x*1.6+phase*.62;
  vec2 field=vec2(p.x+.18*p.y+sweep,p.y-.20+.086*sin(angle)+.018*sin(angle*2.9));
  vec2 grid=field*vec2(8.6,15.);
  grid.x+=.41*floor(grid.y);
  vec2 cell=floor(grid),local=fract(grid)-.5;
  float seed=hash(cell+12.8);
  local-=.12*vec2(hash(cell+1.7)-.5,hash(cell-2.2)-.5);
  float tilt=.32*sin(angle+cell.y*.24);
  local=vec2(local.x-tilt*local.y,local.y+tilt*local.x);
  vec2 facet=abs(local)/vec2(.20,.12)*(.82+.65*seed);
  float core=1.-smoothstep(.49,1.16,max(facet.x,facet.y));
  float bloom=beam(length(local*vec2(.85,1.4)),.28);
  float curtains=beam(field.y+.028*sin(angle*2.),.16)+.39*beam(field.y-.24,.091);
  float strength=smoothstep(.29,.88,seed)*curtains*reach;
  float tint=.55+.37*sin(angle+cell.y*.26+seed*.16);
  vec3 color=.66+.34*cos(6.283185*(tint+vec3(.00,.68,.42)));
  vec4 lit=light(mix(color,vec3(1.,.98,.92),.22+.42*core),strength*(.63*core+.22*bloom));
  return lit+light(color,.033*curtains*reach*(1.-lit.a));
}`,
};
