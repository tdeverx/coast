import { brushInfluence, makeCatchment, maxCatchmentDepth, restingPhysics, seedPosition } from './deposit-physics.mjs';
import {createContactLayer} from './contact-layer.mjs';
import { clamp, ledgePoint, markSurfaceGeometry, measureLedge, withinClip } from './surfaces.mjs';
import { windSpeed, isNaturalWind } from './wind.mjs';
import { catalogSprite } from './particle-art.mjs';
import { paletteColors } from './palette.mjs';
import { headerStyles, createSegmentTrims, drawPiece, emberSprite, glowSprite, pieceSprite, snowSprite } from './decorations.mjs';

import { snowAggregate } from './rain-art.mjs';

// Shallow deposits keep their shape. Deep pockets keep growing more slowly,
// so two nearby pockets can form a broad heap without producing a tall spire.
function pileHeight(depth) {
  if (depth <= 12) return depth;
  const excess = depth - 12;
  return 12 + 20 * excess / (20 + excess);
}

const snowHeight = 15;
// Packed snow may start a little deeper than its falling-snow cap.
const maxSnowBed = Math.ceil(pileHeight(snowHeight * maxCatchmentDepth * 1.2));
const materials = {
  snow: {
    kind: 'snow', colors: ['#ecf9ff', '#c7e1f7', '#b2d0e4', '#f5fbff'],
    fall: 42, spawn: 58, drift: 22, height: snowHeight, sizes: [.8, 3.1],
  },
  leaves: {
    kind: 'leaves', colors: ['#f6b445', '#ed873c', '#ce572b', '#d04b32', '#ba653c', '#e9aa68', '#a25738'],
    fall: 48, spawn: 34, drift: 46, height: 42, sizes: [3.9, 8.7],
  },
  confetti: {
    kind: 'confetti', colors: ['#ff637b', '#ff9b58', '#ffd867', '#80e39e', '#8ebfff', '#c398f9', '#fa9ed4'],
    fall: 77, spawn: 51, drift: 38, height: 36, sizes: [2.5, 5.8],
  },
  petals: {
    kind: 'petals', colors: ['#f9d5dc', '#edabc1', '#f7c2ce', '#eaa1b6', '#ffe7e0'],
    fall: 35, spawn: 29, drift: 47, height: 18, sizes: [3.8, 7.8],
  },
  seeds: {
    kind: 'seeds', colors: ['#fffaedde', '#e6e2d2e8'], fall: 23, spawn: 8,
    drift: 35, height: 9, sizes: [5.2, 8.6],
  },
  fireflies: { kind: 'fireflies' },
  embers: { kind: 'embers' },
};

// Loose pieces share the existing ledge solver. Fleeting motes have no accumulation beds.
const catalog = {
  maple:     { colors: ['#bb7848','#ac5239','#c79960'], fall: 45, spawn: 15, drift: 31, height: 40, sizes: [5,9], motion: 'spin', drag: .88 },
  needles:   { colors: ['#87985b','#688359','#a9a66d'], fall: 68, spawn: 19, drift: 19, height: 10, sizes: [3.3,6.2], motion: 'needle', drag: .54 },
  flowers:   { colors: ['#f59c74','#fad38b','#e7b0ce'],fall: 43, spawn: 14, drift: 29, height: 18, sizes: [4.6,7.8], motion: 'flower', drag: .84 },
  streamers: { colors: ['#f6a3c4','#ecc87d','#7bcbec'],fall: 49, spawn: 15, drift: 39, height: 22, sizes: [6.1,10.7], motion: 'ribbon', drag: 1.12 },
  stars:     { colors: ['#ffe9a0','#efb574','#ffddbd'],fall: 54, spawn: 18, drift: 30, height: 15, sizes: [3.7,6.7], motion: 'foil', drag: .85 },
  hearts:    { colors: ['#ed638b','#ffb6c6','#da577e'],fall: 55, spawn: 18, drift: 35, height: 17, sizes: [4.2,7.1], motion: 'flower', drag: 1.05 },
  flowerpaper:{colors: ['#a7bdf4','#f2b0b1','#fff0a3'],fall: 50, spawn: 25, drift: 43, height: 33, sizes: [3.2,5.7], motion: 'paper', drag: 1.13 },
  tickets:   { colors: ['#ebc887','#e79e88','#e6cf9c'],fall: 66, spawn: 11, drift: 32, height: 20, sizes: [6.9,10.5], motion: 'paper', drag: .84 },
  pixels:    { colors: ['#d184fc','#6fe6dc','#ffa3cf'],fall: 61, spawn: 23, drift: 25, height: 16, sizes: [3.5,6.8], motion: 'pixel', drag: .8 },
  pollen:    { colors: ['#e9bc6d','#f6d185'],flight: 'pollen', sizes:[2.3,4.5], speed:[2,6], life:[9,17], area:13000, drag:1.25 },
  dust:      { colors: ['#fff3ca','#edd7bf'],flight: 'dust', sizes:[1.8,4.2], speed:[.8,3], life:[9,18], area:8500, drag:1.18 },
  diamond:   { colors: ['#e8f9ff','#cbe6fc'],flight: 'diamond', sizes:[2.2,4.3], speed:[13,25], life:[9,17], area:10000, drag:.9 },
  bubbles:   { colors: ['#ace9f1'],flight: 'bubbles', sizes:[5.3,13.5], speed:[23,43], life:[7,14], area:35000, drag:.69 },
  moths:     { colors: ['#c6b9a4','#dfcfaa'],flight:'moths', sizes:[5.1,7.2], speed:[13,28], life:[9,17], area:69000, drag:.36 },
  butterflies:{colors: ['#ffc37c','#db997c','#b7b3fc'],flight:'butterflies', sizes:[6.8,10.5], speed:[9,22], life:[8,15], area:62000, drag:.5 },
  foam:      { colors: ['#d3eeeacf','#f5f6e8c9'],flight:'foam', sizes:[3.8,7.2], speed:[14,29], life:[5,11], area:27000, drag:1.04 },
};
for (const [kind, def] of Object.entries(catalog)) materials[kind] = {...def, kind, catalog: true};
const snowTypes = {
  snow: {fall:42,spawn:58,weight:1,sizes:[.8,3.1]},
  flurries: {fall:28,spawn:18,weight:.5,sizes:[.7,2]},
  flakes: {fall:32,spawn:29,weight:.72,sizes:[2,5.4]},
};
const windResponse = {snow:.70, leaves:1.1, confetti:.82, petals:1.04, seeds:1.3, fireflies:.38, embers:.66};
const stripPadding = 31;
const slots = 96;
const random = (min, max) => min + Math.random() * (max - min);
const slotAt = fraction => clamp(Math.floor(fraction * slots), 0, slots - 1);

export function createWeather(canvas, airCanvas) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let ctx, air;
  let surfaces = [], decorated = [], header;
  const trims = createSegmentTrims();
  let decoration = 'none', headerPalette = 'auto', load = 1;
  let layers = [];
  let snowLayer;
  let width = 0, height = 0, dpr = 1, geometryDirty = true;
  const oldFlights = new Float32Array(4 * 128 * 4);
  let oldFlightCount = 0;
  let airScale = 1;
  let animation = 0, lastTime = 0, elapsed = 0, edgesDirty = true, allEdgesDirty = true, airDirty = true;
  const moving = new Set();
  const pendingStrokes = [];
  const interaction = {pointer: true};
  const amounts = {precipitation: 1, particles: 1};
  const settings = { wind: {direction:'auto',strength:'auto',gusts:'steady'}, intensity: 0.65, accumulate: true, paused: reducedMotion.matches };

  function invalidate(root) {
    if (markSurfaceGeometry(surfaces, root)) geometryDirty = true;
  }
  function measure(frame, force = false) {
    const ancestors = new WeakMap();
    const topRoom = layers.reduce((room, layer) => Math.max(room, layer.topRoom), stripPadding);
    for (const surface of surfaces) {
      if (!force && surface.ledge && !surface.needsMeasure && !moving.has(surface.element)) continue;
      surface.needsMeasure = false;
      const ledge = measureLedge(surface.element, frame, ancestors);
      const box = ledge.box;
      const displayed = box.width > 0 && box.height > 0 && (surface.element.checkVisibility
        ? surface.element.checkVisibility({visibilityProperty:true})
        : getComputedStyle(surface.element).visibility !== 'hidden');
      const visible = displayed && box.bottom >= -stripPadding && box.top <= height + topRoom
        && box.right >= -stripPadding && box.left <= width + stripPadding;
      if (surface.displayed !== displayed || surface.visible !== visible || (visible && (surface.ledge?.box.left !== box.left || surface.ledge?.box.top !== box.top))) {
        edgesDirty = true;
      }
      surface.displayed = displayed;
      surface.visible = visible;
      const key = [dpr, ledge.box.width, ledge.box.height, ...ledge.left, ...ledge.right,
        ...ledge.bottomLeft, ...ledge.bottomRight].join('/');
      if (key !== surface.geometryKey) {
        surface.geometryKey = key;
        edgesDirty = true;
      }
      surface.ledge = ledge;
      surface.placementDirty = true;
    }
    geometryDirty = false;
  }

  function fitLayer(target, context, enabled, scale) {
    const w = enabled ? Math.max(1, Math.round(width * scale)) : 1;
    const h = enabled ? Math.max(1, Math.round(height * scale)) : 1;
    target.hidden = !enabled;
    if (enabled && !context) context = target.getContext('2d', {alpha:true});
    if (target.width === w && target.height === h) return context;
    target.width = w;
    target.height = h;
    context?.setTransform(scale, 0, 0, scale, 0, 0);
    return context;
  }

  function fitCanvases() {
    allEdgesDirty = true;
    // Static trim and finishes need no transparent, full-screen airborne backing store.
    airScale = Math.min(dpr, load > 2 ? 1 : 1.35, Math.sqrt(1850000 / Math.max(1, width * height)));
    air = fitLayer(airCanvas, air, layers.some(layer => layer.amount() > 0), airScale);
  }

  function resize() {
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (window.innerWidth === width && window.innerHeight === height && nextDpr === dpr) return;
    dpr = nextDpr;
    width = window.innerWidth;
    height = window.innerHeight;
    fitCanvases();
    edgesDirty = airDirty = true;
    invalidate();
    render();
  }

  function createLayer(kind, palette = 'auto', snowfall = []) {
    const theme = materials[kind];
    const particles = [];
    const loose = [];
    const precipitation = kind === 'snow' || kind === 'diamond';
    const amount = () => settings.intensity * (precipitation ? amounts.precipitation : amounts.particles);
    const physics = restingPhysics(kind);
    const deepPile = ['leaves','maple','confetti','flowerpaper'].includes(kind);
    let erosionBudget = Math.random() * .65;
    const colors = paletteColors(palette) || theme.colors;
    let snowModes = snowfall;
    const share = () => (kind === 'snow' ? snowModes.length : 1) / load;
    function snowType() {
      if (snowModes.length === 1) return snowTypes[snowModes[0]];
      const a=snowTypes[snowModes[0]], b=snowTypes[snowModes[1]];
      return Math.random() * (a.spawn+b.spawn) < a.spawn ? a : b;
    }
    function rate(prop) {
      if (kind !== 'snow') return theme[prop];
      return snowModes.reduce((sum, k) => sum + snowTypes[k][prop],0)/snowModes.length;
    }
    const fluttering = kind === 'leaves' || kind === 'petals' || theme.motion === 'ribbon' || theme.motion === 'paper' || theme.motion === 'flower';
    const firefly = kind === 'fireflies';
    const ember = kind === 'embers';
    const airborneOnly = firefly || ember || !!theme.flight;
    // CSS-pixel headroom for the crown plus the furthest corner of a turning sprite.
    // Snow grains can ride slightly above the ridge. Loose material can sit on snow.
    const dryRoom = airborneOnly ? 0 : kind === 'snow' ? Math.ceil(maxSnowBed * 1.16 + 3)
      : Math.ceil(pileHeight(theme.height * maxCatchmentDepth) + theme.sizes[1] * 1.44 * 1.38 * Math.SQRT2 + 3);
    const topRoom = () => dryRoom + (dryRoom && kind !== 'snow' && snowLayer ? maxSnowBed : 0);
    const makeBed = location => ({
      location, mass: new Float32Array(slots), grain: Array.from({length: slots}, () => random(.65, 1.5)),
      catchment: makeCatchment(slots, kind !== 'snow'), packed: 0,
      items: [], landings: [], strip: document.createElement('canvas'),
      count: 0, dirty: true, geometryKey: '', snowRevision: -1,
    });
    let beds = airborneOnly ? [] : surfaces.map(makeBed);
    let parkedBeds = new WeakMap();
    let prefillNewBeds = true;
    let budget = 0, total = 0;
    function snowUnder(location, fraction) {
      if (kind === 'snow' || !snowLayer) return 0;
      return snowLayer.snowDepth(location.index, fraction) * ledgePoint(location.ledge, fraction).grip;
    }

    function samplePiece(depth = Math.random()) {
      const color = Math.floor(Math.random() * colors.length);
      const type = Math.floor(random(0, 3));
      const snow = theme.kind === 'snow';
      const profile = snow ? snowType() : theme;
      const resolvedFlake = snow && ((profile === snowTypes.flakes && depth>.34) || (depth>.72 && type===2));
      const focalType = depth>.8 ? 1 : 0;
      return {
        depth, color, type,
        size: random(...profile.sizes) * (.50 + depth * .94), fallSpeed: profile.fall,
        resolvedFlake,
        sprite: snow ? (resolvedFlake ? snowAggregate(type) : snowSprite(focalType)) : theme.catalog ? catalogSprite(kind,type,colors[color]) : pieceSprite(theme.kind,type,colors[color]),
        angle: kind === 'seeds' ? -Math.PI / 2 + random(-.48, .48) : random(-Math.PI, Math.PI),
        opacity: (snow ? random(.45, .96) : random(.70, 1)) * (.57 + depth * .43),
      };
    }

    // Balance top/bottom entry against the horizontal particle flow across the upwind edge.
    function spawnPoint(initial, crosswind, fall) {
      if (!initial && crosswind) {
        const lateral = Math.abs(crosswind) * height;
        if (Math.random() < lateral / (lateral + Math.max(1, fall) * width)) {
          return {x: crosswind > 0 ? random(-14, -2) : width + random(2, 14), y: random(0, height)};
        }
      }
      if (firefly) return {x: random(0, width), y: random(height * .23, height * .94)};
      if (ember) return {x: random(0, width), y: initial ? random(height * .15, height) : height + random(2, 12)};
      return {x: random(-16, width + 16), y: initial ? random(-30, height) : random(-38, -3)};
    }

    function spawn(initial = false, crosswind = 0) {
      if (airborneOnly) {
        if (theme.flight) {
          const rising = kind === 'bubbles' || kind === 'butterflies';
          const distributed = !['bubbles','foam','diamond'].includes(kind);
          const speed = random(...theme.speed), size = random(...theme.sizes);
          const point = spawnPoint(initial,crosswind,speed);
          if (distributed || initial) { point.x=random(0,width); point.y=random(height*.10,height); }
          else if (rising && point.y<0) point.y=height+8;
          const phase=random(0,Math.PI*2), rate=random(.56,1.45);
          const lit = header?.visible && kind === 'moths' && Math.random()<.6;
          if (lit) {
            point.x=header.ledge.box.left+header.ledge.box.width*random(.08,.92);
            point.y=header.ledge.box.bottom+random(7,82);
          }
          particles.push({...point,speed,size,x0:point.x,y0:point.y,phase,rate,life:random(...theme.life),
            age:initial?random(1.2,4):0,drift:random(-8,12),angle:0,face:1,opacity:1,popping:0,
            sprite:catalogSprite(kind,Math.floor(random(0,3)),colors[Math.floor(random(0,colors.length))])});
          return;
        }
        const age = initial ? random(1.4, 5) : 0;
        const speed = ember ? random(31, 67) : 9;
        particles.push({
          ...spawnPoint(initial, crosswind, speed), age, speed,
          size: ember ? random(3.8, 8.6) : random(4.7, 10.6), phase: random(0, Math.PI * 2),
          rate: random(.52, 1.15), life: ember ? random(6.5, 12.5) : random(7, 15), drift: random(-8, 10),
        });
        return;
      }
      const item = samplePiece();
      const fall = item.fallSpeed * random(.74, 1.39) * (.52 + item.depth * .70);
      particles.push({
        ...item, ...spawnPoint(initial, crosswind, fall), fall,
        drift: random(-.23, .35) * theme.drift,
        phase: random(0, Math.PI * 2), rate: random(.75, 1.62),
        spin: random(.7, 2.3) * (Math.random() < .5 ? -1 : 1),
        face: 1,
      });
    }

    function sparseCount() {
      if (theme.flight) return clamp(width * height / theme.area, 3, 92);
      return firefly ? clamp(width * height / 19000, 12, 62) : clamp(width * height / 36000, 7, 34);
    }

    // Shelter along each edge leaves drifts and small islands after long runtimes.
    function shelter(surface, fraction) {
      return surface.catchment.depth[slotAt(fraction)];
    }

    function depositSnow(surface, fraction, piece, grip) {
      const slot = slotAt(fraction);
      const center = Math.min(2.4, piece.size * .63) * surface.grain[slot];
      const radius = clamp(Math.ceil((5 + piece.size * 1.8) * slots / surface.location.ledge.box.width), 2, 9);
      let gained = 0;
      for (let offset = -radius; offset <= radius; offset++) {
        const index = slot + offset;
        if (index < 0 || index >= slots) continue;
        const shoulder = Math.cos((offset / (radius + .35)) * Math.PI * .5);
        const bump = center * shoulder * shoulder * grip;
        const limit = pileHeight(theme.height * shelter(surface, (index + .5) / slots));
        const previous = surface.mass[index];
        surface.mass[index] = Math.min(limit, previous + bump);
        gained += surface.mass[index] - previous;
      }
      if (gained < .02) return false;
      surface.packed += gained;
      if (Math.random() < .35) {
        if (surface.items.length === 95) surface.items.shift();
        surface.items.push({ x: fraction, size: Math.min(2.7, piece.size * .61), color: piece.color, lift: random(.77, 1.16) });
      }
      surface.location.snowRevision++;
      return true;
    }

    function depositPiece(surface, fraction, piece, grip, tilt, animate) {
      const width = surface.location.ledge.box.width;
      const capacity = pileHeight(theme.height * shelter(surface, fraction)) * grip;
      const maxPieces = kind === 'seeds' ? clamp(Math.round(width * .16), 12, 56) : clamp(Math.round(width * .69), 48, 220);
      if (surface.items.length >= maxPieces) return false;

      const orientation = Math.cos(piece.angle) < 0 ? Math.PI : 0;
      const angle = orientation + tilt * .69 + random(-physics.tilt, physics.tilt);
      const aspect = clamp(physics.aspect * random(.68, 1.23), .33, 1);
      const breadth = piece.size * .76;
      const depth = piece.size * aspect * (theme.kind === 'leaves' ? .57 : .41);
      const halfWidth = Math.abs(Math.cos(angle)) * breadth + Math.abs(Math.sin(angle)) * depth;
      const halfHeight = Math.abs(Math.sin(angle)) * breadth + Math.abs(Math.cos(angle)) * depth;

      const elevation = restingHeight(surface, fraction, halfWidth, halfHeight, width);
      if (elevation + halfHeight * .64 > capacity) return false;
      const item = { size: piece.size, color: piece.color, sprite: piece.sprite, opacity: Math.min(1, piece.opacity + .17),
        x: fraction, elevation, angle, aspect, halfWidth, halfHeight, landing: animate };
      if (kind === 'streamers' && Math.random() < .44) {
        item.tail = {length: piece.size * random(.9, 1.8), curl: random(-.55,.55) * piece.size,
          width: random(.9,1.7), color:colors[piece.color]};
      }
      surface.items.push(item);
      if (animate) {
        const rotation = Math.atan2(Math.sin(piece.angle - angle), Math.cos(piece.angle - angle));
        surface.landings.push({ item, rotation, face: piece.face, started: elapsed, duration: random(.18, .32) });
      }

      addSupport(surface, item, width);
      return true;
    }

    function deposit(surface, fraction, piece, animate = false) {
      const point = ledgePoint(surface.location.ledge, fraction);
      if (point.grip < (theme.kind === 'snow' ? .15 : .32)) return false;
      const settled = theme.kind === 'snow'
        ? depositSnow(surface, fraction, piece, point.grip)
        : depositPiece(surface, fraction, piece, point.grip, point.tilt, animate);
      if (settled) {
        edgesDirty = true;
        if (!animate || theme.kind === 'snow') surface.dirty = true;
        const count = kind === 'snow' ? Math.ceil(surface.packed / 3) : surface.items.length;
        total += count - surface.count;
        surface.count = count;
      }
      return settled;
    }

    function signedDistance(surface, x, y, piece) {
      const fraction = clamp((x - surface.location.ledge.box.left) / surface.location.ledge.box.width, 0, 1);
      const point = ledgePoint(surface.location.ledge, fraction);
      const mass = surface.mass[slotAt(fraction)];
      const ridge = (kind === 'snow' ? mass * point.grip : mass) + snowUnder(surface.location, fraction);
      const support = piece.size * (theme.kind === 'snow' ? .43 : .35);
      return y - (point.y - ridge - support + .8);
    }

    function collision(piece, oldX, oldY) {
      if (!settings.accumulate) return false;
      let firstSurface, firstFraction, firstTime = Infinity;
      const headroom = topRoom();
      for (const surface of beds) {
        if (!surface.location.visible || (piece.origin === surface.location && piece.freeAge < .48)) continue;
        const { box, left, right } = surface.location.ledge;
        if (box.width <= 0 || Math.max(piece.y,oldY) < box.top - headroom
          || oldY > box.top + Math.max(left[1], right[1]) + 2
          || Math.max(oldX, piece.x) < box.left || Math.min(oldX, piece.x) > box.right) continue;
        const previous = signedDistance(surface, oldX, oldY, piece);
        const next = signedDistance(surface, piece.x, piece.y, piece);
        if (previous > 0 || next < 0 || next === previous) continue;
        const crossing = -previous / (next - previous);
        const x = oldX + crossing * (piece.x - oldX);
        if (crossing >= firstTime || x < box.left || x > box.right
          || !withinClip(surface.location.ledge.clip, x, oldY + crossing * (piece.y - oldY))) continue;
        firstSurface = surface;
        firstFraction = (x - box.left) / box.width;
        firstTime = crossing;
      }
      return firstSurface ? deposit(firstSurface, firstFraction, piece, true) : false;
    }

    function applyImpulse(piece, dt) {
      if (!piece.pushX && !piece.pushY) return;
      const dx = piece.pushX * dt, dy = piece.pushY * dt;
      piece.x += dx; piece.y += dy;
      // Moths orbit a moving centre; moving just the currently drawn wing position snaps back.
      if (kind === 'moths') { piece.x0 += dx; piece.y0 += dy; }
      const fade = Math.exp(-3.8 * dt);
      piece.pushX = Math.abs(piece.pushX) > 1 ? piece.pushX * fade : 0;
      piece.pushY = Math.abs(piece.pushY) > 1 ? piece.pushY * fade : 0;
    }

    function brush(stroke) {
      for (const field of [particles, loose]) {
        for (const p of field) {
          const weight = brushInfluence(p.x, p.y, stroke);
          if (!weight || p.popping) continue;
          const force = weight * .32 * physics.drag;
          const dx = clamp(stroke.vx * force, -310, 310);
          const dy = clamp(stroke.vy * force - weight * 13, -220, 220);
          if (field === loose) {
            p.vx = clamp(p.vx + dx, -430, 430);
            p.vy = clamp(p.vy + dy, -330, 360);
          } else {
            p.pushX = clamp((p.pushX || 0) + dx, -340, 340);
            p.pushY = clamp((p.pushY || 0) + dy, -240, 240);
          }
        }
      }
      if (!settings.accumulate) return;
      for (const bed of beds) {
        if (!bed.count || !bed.location.visible || (stroke.modal && !stroke.modal.contains(bed.location.element))) continue;
        const {box, left, right} = bed.location.ledge;
        if (box.left > stroke.right || box.right < stroke.left || box.top - topRoom() > stroke.bottom
          || box.top + Math.max(left[1],right[1]) + stripPadding < stroke.top) continue;
        const dx = clamp(stroke.vx * .25, -230, 230);
        const dy = clamp(stroke.vy * .19 - 39, -170, 125);
        if (kind === 'snow') {
          const lo = slotAt((stroke.left - box.left) / box.width);
          const hi = slotAt((stroke.right - box.left) / box.width);
          const step = Math.max(1, Math.ceil((hi - lo + 1) / 11));
          for (let i = lo; i <= hi; i += step) {
            if (bed.mass[i] < .32) continue;
            const u = (i + .5) / slots, pt = ledgePoint(bed.location.ledge, u);
            const y = pt.y - bed.mass[i] * pt.grip;
            if (!withinClip(bed.location.ledge.clip, pt.x, y)) continue;
            const w = brushInfluence(pt.x, y, stroke);
            if (w > .12) liftSnow(bed, i, dx, dy, w);
          }
        } else {
          let taken = 0;
          for (let i = bed.items.length - 1; i >= 0 && taken < 12; i--) {
            const item = bed.items[i], pt = ledgePoint(bed.location.ledge, item.x);
            const y = pt.y - item.elevation - snowUnder(bed.location,item.x);
            if (!withinClip(bed.location.ledge.clip, pt.x, y)) continue;
            const w = brushInfluence(pt.x, y, stroke);
            if (w > .12 && Math.random() < .19 + .80 * w && liftItem(bed,i,dx,dy)) taken++;
          }
          if (taken) rebuildSupport(bed);
        }
      }
    }

    function restingHeight(bed, u, halfWidth, halfHeight, width) {
      // A leaf or sheet can overlap at the tip. Its central span carries the load.
      const radius = halfWidth * .72;
      const reach = radius / width;
      const start = slotAt(u - reach), end = slotAt(u + reach);
      let support = 0;
      for (let i=start; i<=end; i++) {
        const gap = Math.max(0,Math.abs(u - (i+.5)/slots) * width - width/(2*slots));
        support = Math.max(support,bed.mass[i] * (1 - .46 * clamp(gap/radius,0,1)));
      }
      return support + Math.max(0, halfHeight * .36 - .42);
    }

    function addSupport(bed, item, width) {
      const reach = item.halfWidth / width;
      const start = slotAt(item.x-reach), end = slotAt(item.x+reach);
      const top = item.elevation + item.halfHeight * .68;
      for (let i=start; i<=end; i++) {
        const distance = Math.max(0,Math.abs(item.x - (i+.5)/slots) * width - width/(2*slots));
        const weight = 1 - clamp((distance / item.halfWidth - .25) / .75, 0, 1);
        bed.mass[i] = Math.max(bed.mass[i],top*weight);
      }
    }

    function rebuildSupport(bed) {
      // Repack the remaining visible pieces onto their actual neighbours. Collision
      // reads this same field. Removing the bottom sheet must also remove its support.
      bed.mass.fill(0);
      const w = bed.location.ledge.box.width;
      for (const item of bed.items) {
        item.elevation = Math.min(item.elevation,restingHeight(bed,item.x,item.halfWidth,item.halfHeight,w));
        addSupport(bed,item,w);
      }
      bed.dirty = edgesDirty = true;
    }

    function launch(bed, u, yOffset, piece, vx, vy) {
      const pt = ledgePoint(bed.location.ledge, u);
      loose.push({...piece, x: pt.x, y: pt.y - yOffset, vx: vx * random(.77,1.14) + random(-9,9),
        vy: vy + random(-13, 9), spin: random(-4,4), origin: bed.location, freeAge: 0});
      edgesDirty = true;
    }

    const looseCap = () => Math.max(22, Math.round(94 / Math.max(load,layers.length)));
    function liftItem(bed, index, vx, vy) {
      if (loose.length >= looseCap()) return false;
      const item = bed.items[index];
      const offset = item.elevation + snowUnder(bed.location, item.x);
      const point = ledgePoint(bed.location.ledge, item.x);
      if (!withinClip(bed.location.ledge.clip, point.x, point.y - offset)) return false;
      launch(bed, item.x, offset, {
        size: item.size, sprite: item.sprite, color: item.color, angle: item.angle, face: item.aspect, opacity: item.opacity,
      }, vx, vy);
      if (item.landing) bed.landings = bed.landings.filter(l => l.item !== item);
      bed.items.splice(index, 1);
      bed.count--; total--;
      return true;
    }

    function liftSnow(bed, slot, vx, vy, force) {
      if (loose.length >= looseCap() || bed.mass[slot] < .26) return false;
      const u = (slot + .5) / slots, pt = ledgePoint(bed.location.ledge,u);
      const depth = bed.mass[slot] * pt.grip;
      if (!withinClip(bed.location.ledge.clip, pt.x, pt.y - depth)) return false;
      const spread = clamp(Math.ceil((3 + force * 4) * slots / bed.location.ledge.box.width), 1, 5);
      let removed = 0;
      for (let i=Math.max(0,slot-spread); i<=Math.min(slots-1,slot+spread); i++) {
        const falloff = 1 - Math.abs(i-slot) / (spread + .3);
        const amount = Math.min(bed.mass[i], falloff * (.65 + force * 4.2));
        bed.mass[i] -= amount;
        removed += amount;
      }
      if (removed < .02) return false;
      bed.packed = Math.max(0,bed.packed - removed);
      const count = Math.ceil(bed.packed / 3);
      total += count - bed.count; bed.count = count;
      bed.dirty = true;
      bed.location.snowRevision++;
      const size = clamp(Math.sqrt(removed) * .79,1.15,3.9);
      launch(bed,u,depth,{size, sprite:snowSprite(size > 2 ? 1 : 0), angle:0,
        face:random(.66,1),color:0,opacity:random(.70,.95)}, vx,vy);
      return true;
    }

    function nudge(bed, vx, vy, force) {
      if (!bed.count || !bed.location.visible || loose.length >= looseCap()) return false;
      if (kind === 'snow') {
        let best = 0, slot = -1;
        for (let i=0; i<7; i++) {
          const s = Math.floor(Math.random() * slots);
          const exposed = bed.mass[s] * random(.55, 1.35);
          if (exposed > best) { best = exposed; slot = s; }
        }
        return slot >= 0 && liftSnow(bed,slot,vx,vy,force);
      }
      // Highest loose pieces catch the air first. Sampling bounds the cost on broad ledges.
      let candidate = -1, best = -Infinity;
      for (let i=0; i<5; i++) {
        const j = Math.floor(Math.random() * bed.items.length);
        const item = bed.items[j];
        if (!item || item.landing) continue;
        const score = item.elevation + item.halfHeight + random(-3,3);
        if (score > best) {best = score; candidate = j;}
      }
      if (candidate < 0 || !liftItem(bed,candidate,vx,vy)) return false;
      rebuildSupport(bed);
      return true;
    }

    function erode(dt, wind) {
      if (!total || !settings.accumulate) return;
      const speed = Math.abs(wind);
      if (speed <= physics.adhesion) return;
      erosionBudget = Math.min(4, erosionBudget + dt * Math.min(13, (speed - physics.adhesion) * .067) * share());
      const count = Math.floor(erosionBudget);
      erosionBudget -= count;
      for (let i=0; i<count; i++) {
        const start = Math.floor(Math.random() * beds.length);
        for (let j=0; j<beds.length; j++) {
          if (nudge(beds[(start+j) % beds.length], wind * random(.38,.77),
            -random(15,56) * physics.drag, Math.min(1,speed / 210))) break;
        }
      }
    }

    function advanceReleased(dt, wind) {
      if (!loose.length) return;
      edgesDirty = true;
      const drift = wind * physics.drag;
      const terminal = kind === 'snow' ? 88 : theme.fall * 1.65;
      let retained = 0;
      for (const p of loose) {
        const oldX = p.x, oldY = p.y;
        p.freeAge += dt;
        p.vx += (drift - p.vx) * Math.min(.5,dt * 1.18);
        p.vy += (terminal - p.vy) * Math.min(.5,dt * 2.45);
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.angle += dt * p.spin;
        p.face = .52 + .45 * Math.abs(Math.cos(p.freeAge * 3 + p.angle));
        if (p.freeAge < 7 && p.x >= -30 && p.x <= width+30 && p.y < height+26
          && (p.vy <= 0 || !collision(p,oldX,oldY))) loose[retained++] = p;
      }
      loose.length = retained;
    }

    function drawReleased() {
      for (const p of loose) {
        const alpha = p.opacity * clamp((7 - p.freeAge) * 1.4,0,1);
        if (kind === 'snow') {
          const r = p.size * 1.38;
          ctx.globalAlpha = alpha;
          ctx.drawImage(p.sprite,p.x-r,p.y-r,2*r,2*r);
        } else drawPiece(ctx,p,p.x,p.y,p.angle,p.face,alpha);
      }
      ctx.globalAlpha = 1;
    }

    function advance(dt, t, wind) {
      const portion = share();
      const densityControl = amount();
      advanceReleased(dt,wind);
      erode(dt, wind);
      if (!densityControl) return;
      const natural = isNaturalWind(settings.wind);
      const crosswind = natural ? 0 : wind * (theme.drag ?? windResponse[kind]);
      if (airborneOnly) {
        const target = Math.round(sparseCount() * densityControl * portion);
        if (particles.length > target) particles.length = target;
        while (particles.length < target) spawn(false, crosswind);
        let retained = 0;
        for (const mote of particles) {
          applyImpulse(mote, dt);
          mote.age += dt;
          const phase = mote.age * mote.rate + mote.phase;
          if (theme.flight) {
            fly(mote,dt,phase,natural ? mote.drift : crosswind);
            if (mote.age < mote.life && mote.x > -32 && mote.x < width+32 && mote.y > -32 && mote.y < height+40) particles[retained++]=mote;
            continue;
          }
          mote.x += dt * ((natural ? mote.drift : crosswind) + (ember ? 8 : 11) * Math.sin(phase * .85));
          mote.y += dt * (ember ? -mote.speed + 5 * Math.cos(phase) : 8 * Math.cos(phase * 1.16) - 2);
          if (mote.age < mote.life && mote.x > -20 && mote.x < width + 20 && mote.y > -12) particles[retained++] = mote;
        }
        particles.length = retained;
        return;
      }
      const density = kind === 'snow' ? rate('spawn') / snowTypes.snow.spawn : 1;
      const baseCap = kind === 'seeds' ? clamp(width / 12, 18, 82) : clamp(width / 3.8, 85, 370);
      const cap = Math.min(Math.round(560 * portion), Math.round(baseCap * (.10 + densityControl * .90) * density * portion));
      if (particles.length > cap) particles.length = cap;
      budget += dt * densityControl * rate('spawn') * clamp(width / 1150, .55, 1.65) * portion;
      const births = Math.floor(budget);
      budget -= births;
      for (let i = 0; i < births && particles.length < cap; i++) spawn(false, crosswind);
      const naturalWind = Math.sin(t * .30) * .48 + Math.sin(t * .67 + .8) * .34;
      let retained = 0;
      for (const piece of particles) {
        const oldX = piece.x;
        const oldY = piece.y;
        applyImpulse(piece, dt);
        const wave = t * piece.rate + piece.phase;
        const flutter = Math.sin(wave);
        const gust = naturalWind + .28 * Math.sin(t * .61 + piece.y / 145);

        const localSway = flutter * (fluttering ? 1.2 : .52) * theme.drift;
        const exposure = .28 + piece.depth * .78;
        const breeze = natural ? piece.drift + gust * theme.drift * exposure : crosswind * (.56 + .44 * piece.depth);
        piece.x += (breeze + localSway * exposure) * dt;
        const drop = fluttering ? 1 + .29 * Math.cos(wave * 2) : 1 + flutter * .08;
        piece.y += piece.fall * dt * drop;
        if (kind === 'snow') {
          piece.angle += piece.spin * dt * .43;
          piece.face = .83 + .17 * flutter;
        } else if (theme.motion === 'spin') {
          piece.x += Math.cos(wave * 9) * 19 * dt;
          piece.angle = .3 + .25 * flutter;
          piece.face = .24 + .76 * Math.abs(Math.cos(wave * 9));
        } else if (theme.motion === 'needle') {
          piece.angle = 1.08 + .45 * flutter - .25 * Math.tanh(breeze/65);
          piece.face = .8;
        } else if (theme.motion === 'pixel') {
          piece.angle = 0; piece.face = 1;
        } else if (theme.motion === 'ribbon') {
          piece.angle = .6 * flutter + piece.spin * t * .5;
          piece.face = .60 + .4 * Math.cos(wave * 2.5);
        } else if (kind === 'hearts') {
          piece.angle = .32 * flutter + Math.sin(wave*.53)*.30;
          piece.face = .42 + .58 * Math.abs(Math.cos(wave * 1.27));
        } else if (kind === 'flowers') {
          piece.angle += piece.spin * dt * .48;
          piece.face = .70 + .30 * Math.cos(wave * 1.25);
        } else if (kind === 'stars') {
          piece.angle += piece.spin * dt * 1.4;
          piece.face = .24 + .76 * Math.abs(Math.cos(wave * 2));
        } else if (kind === 'seeds') {
          // The floating crown faces upward, turning gently around its heavier trailing fruit.
          piece.angle = -Math.PI / 2 + .47 * flutter + .36 * Math.tanh(breeze / 50);
          piece.face = .83 + .17 * Math.cos(wave * .7);
        } else {
          piece.angle += piece.spin * (fluttering ? .30 + Math.cos(wave) * .95 : 1 + .34 * flutter) * dt;
          piece.face = .18 + .82 * Math.abs(Math.cos(wave * 1.54 + piece.angle * .46));
        }
        if (piece.y < height + 14 && piece.x >= -48 && piece.x <= width + 48
          && !collision(piece, oldX, oldY)) particles[retained++] = piece;
      }
      particles.length = retained;
    }

    // A bubble widens into a ring on contact with the underside of glass, or as its film expires.
    function fly(m,dt,phase,breeze) {
      const y=m.y;
      if(kind==='moths'){
        m.x0 += breeze*dt; m.y0 += Math.sin(phase*.4)*dt*2;
        m.x=m.x0+Math.cos(phase*2.1)*m.speed; m.y=m.y0+Math.sin(phase*3.9)*m.speed*.56;
        m.angle=Math.cos(phase*2.1)*.8;m.face=.28+.72*Math.abs(Math.sin(phase*14));
      }else if(kind==='butterflies'){
        const glide = .5+.5*Math.sin(phase*.73);
        m.x+=dt*(breeze+Math.sin(phase*1.2)*(19+13*glide));
        m.y+=dt*(-m.speed*.58+Math.cos(phase*1.65)*(12+11*glide));
        m.face=glide>.87 ? .86 : .24+.76*Math.abs(Math.sin(phase*7.7));m.angle=.62*Math.cos(phase*1.2);
      }else if(kind==='bubbles'){
        if(!m.popping){
          m.x+=dt*(breeze+Math.sin(phase*1.5)*12);m.y-=dt*m.speed;
          const r=m.size*.82;
          for(const s of surfaces){
            if(!s.visible)continue;
            const b=s.ledge.box;
            if(m.x<b.left || m.x>b.right || y-r < b.bottom-Math.max(s.ledge.bottomLeft[1],s.ledge.bottomRight[1])-2 || m.y-r>b.bottom) continue;
            const u=(m.x-b.left)/b.width;
            const edge=ledgePoint(s.ledge,u,true).y;
            if(y-r>=edge && m.y-r<=edge && withinClip(s.ledge.clip,m.x,edge)){m.popping=.001;break;}
          }
          if(!m.popping && m.age>=m.life-.2)m.popping=.001;
        }else {m.popping+=dt;if(m.popping>.20)m.age=m.life;}
      }else{
        m.x+=dt*(breeze+Math.sin(phase*.94)*(kind==='foam'?18:6));
        m.y+=dt*(m.speed + Math.cos(phase*1.2)*(kind==='dust'?4:2));
        m.angle=kind==='diamond' ? .12+.24*Math.sin(phase) : .22*phase;
        if(kind==='foam')m.face=.74+.24*Math.cos(phase);
      }
    }
    // Airborne sprites need no nested state stack or per-piece shadow pass.
    function paintFlying(p, opacity) {
      const r = p.size * 1.38, angle = p.angle;
      air.globalAlpha = opacity;
      if (Math.abs(angle) < .003) {
        air.drawImage(p.sprite,p.x-r,p.y-r*p.face,r*2,r*p.face*2);
      } else {
        const cos = Math.cos(angle)*airScale, sin = Math.sin(angle)*airScale;
        air.setTransform(cos,sin,-sin,cos,p.x*airScale,p.y*airScale);
        air.drawImage(p.sprite,-r,-r*p.face,r*2,r*p.face*2);
        air.setTransform(airScale,0,0,airScale,0,0);
      }
    }

    function drawParticle(piece) {
      if(theme.flight){
        const envelope=clamp(Math.min(piece.age/.65,(piece.life-piece.age)/1.1),0,1);
        if(kind==='bubbles' && piece.popping){
          const u=Math.min(1,piece.popping/.2);
          air.globalAlpha=(1-u)*.67;air.lineWidth=.75;air.strokeStyle='#d5f2ff';air.beginPath();
          for(let i=0;i<4;i++){const a=i*Math.PI/2+.3;const r=piece.size*(.8+u*.49);
            air.moveTo(piece.x+Math.cos(a)*r,piece.y+Math.sin(a)*r);
            air.arc(piece.x,piece.y,r,a,a+.8*(1-u));}
          air.stroke();return;
        }
        const glint=kind==='diamond'? .12+.88*Math.pow(.5+.5*Math.sin(piece.age*2.5+piece.phase),4) :
          kind==='dust'? .43+.24*Math.sin(piece.age*.8+piece.phase) : kind==='foam' ? .82 : .91;
        paintFlying(piece,envelope*glint);
        return;
      }
      if (ember) {
        const envelope = clamp(Math.min(piece.age / .8, (piece.life - piece.age) / 1.8), 0, 1);
        const pulse = .78 + .13 * Math.sin(piece.age * 3.6 * piece.rate + piece.phase)
          + .06 * Math.sin(piece.age * 6.7 + piece.phase);
        air.globalAlpha = envelope * pulse;
        const r = piece.size * (1.1 + .07 * Math.sin(piece.phase + piece.age * 2));
        air.drawImage(emberSprite(), piece.x - r, piece.y - r * 1.40, r * 2, r * 2.80);
        return;
      }
      if (firefly) {
        const envelope = clamp(Math.min(piece.age, piece.life - piece.age) / 1.25, 0, 1);
        const breath = piece.age * 1.45 * piece.rate + piece.phase;
        const pulse = .5 + .5 * Math.sin(breath + .33 * Math.sin(breath * .58));
        air.globalAlpha = (.13 + pulse * pulse * .87) * envelope;
        air.drawImage(glowSprite(), piece.x - piece.size, piece.y - piece.size, piece.size * 2, piece.size * 2);
        return;
      }
      const opacity = piece.opacity * (.66 + settings.intensity * .34);
      if (theme.kind === 'snow') {
        if (piece.resolvedFlake) paintFlying(piece,opacity);
        else {
          const r = piece.size * 1.72;
          air.globalAlpha = opacity;
          air.drawImage(piece.sprite,piece.x-r,piece.y-r,2*r,2*r);
        }
        return;
      }
      paintFlying(piece,opacity);
    }

    function drawSnow(ctx, surface, ledge) {
      const { mass, items, grain } = surface;
      const box = ledge.box;
      if (surface.outlineKey !== surface.location.geometryKey) {
        surface.edge = Array.from({length: slots + 1}, (_, i) => ledgePoint(ledge, i/slots));
        // The middle is level; the two quarter ellipses each have their own
        // distance to the rim. Keep these ramps with the cached strip geometry.
        const colors = ['#f8fcff','#e5f2fc','#cfdfed','#afc6d9','#869fb6'];
        const stops = [0,.36,.7,.9,1];
        const high = theme.height + 1, low = 2.5;
        const flat = ctx.createLinearGradient(0,box.top-high,0,box.top+low);
        for (let i=0; i<stops.length; i++) flat.addColorStop(stops[i],colors[i]);
        surface.snowFill = flat;
        surface.shoulders = [];
        for (const [side, radii] of [[-1,ledge.left],[1,ledge.right]]) {
          const [rx,ry] = radii;
          if (!rx || ry <= low) continue;
          const cx = side < 0 ? box.left + rx : box.left + box.width - rx;
          const cy = box.top + ry;
          const radial = ctx.createRadialGradient(0,0,ry-low,0,0,ry+high);
          for (let i=stops.length-1; i>=0; i--) radial.addColorStop(1-stops[i],colors[i]);
          surface.shoulders.push({cx,cy,rx,ry,side,radial});
        }
        surface.outlineKey = surface.location.geometryKey;
      }
      ctx.fillStyle = surface.snowFill;
      ctx.globalAlpha = .93;
      const edge = surface.edge;
      const ridge = i => {
        const j = Math.min(i, slots-1), depth = mass[j] * edge[i].grip;
        return edge[i].y - depth - (depth > .9 ? grain[j] * Math.min(1.05,depth*.23) : 0);
      };
      // Draw separate islands, with soft shoulders that actually end at bare glass.
      const depthAt = i => mass[Math.min(i,slots-1)] * edge[i].grip;
      const base = i => edge[i].y + Math.min(1.65,depthAt(i)*.38);
      let at = 0;
      ctx.beginPath();
      while (at < slots) {
        if (depthAt(at) < .09) { at++; continue; }
        const start = Math.max(0,at-1);
        while (at < slots && depthAt(at) >= .09) at++;
        const end = at;
        ctx.moveTo(edge[start].x,ridge(start));
        for (let i=start;i<end;i++) {
          const next=edge[i+1], y=ridge(i), yNext=ridge(i+1);
          ctx.quadraticCurveTo(edge[i].x,y,(edge[i].x+next.x)*.5,(y+yNext)*.5);
        }
        ctx.lineTo(edge[end].x,ridge(end));
        ctx.lineTo(edge[end].x,base(end));
        // Follow the same curve on the underside. A straight closing chord
        // otherwise leaves a sliver of snow where the steep lip cannot hold it.
        for (let i=end;i>start;i--) {
          const prev=edge[i-1], y=base(i), yPrev=base(i-1);
          ctx.quadraticCurveTo(edge[i].x,y,(edge[i].x+prev.x)*.5,(y+yPrev)*.5);
        }
        ctx.lineTo(edge[start].x,base(start));
        ctx.closePath();
      }
      ctx.fill();
      // Recolour only existing snow in each corner. The centre and every
      // antialiased edge retain their original opacity, including bare patches.
      for (const {cx,cy,rx,ry,side,radial} of surface.shoulders) {
        ctx.save();
        ctx.translate(cx,cy);
        ctx.scale(rx/ry,1);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = 1;
        ctx.fillStyle = radial;
        ctx.fillRect(side < 0 ? -ry : 0,-ry-maxSnowBed-4,ry,ry+maxSnowBed+8);
        ctx.restore();
      }
      // A few sun-facing grains catch the light; the cold underside holds a thin contact shadow.
      for (let i = 1; i < slots; i++) {
        const point = edge[i];
        const depth = mass[i] * point.grip;
        if (depth < 1.7) continue;
        ctx.globalAlpha = Math.min(.44, depth * .052);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(point.x, point.y - depth + grain[i] * .6, grain[i] + .2, .7);
        ctx.globalAlpha = Math.min(.26, depth * .034);
        ctx.fillStyle = '#172e45';
        const next = edge[i+1], inset = Math.min(1.2,depth*.15);
        if (next.y === point.y) ctx.fillRect(point.x,point.y+inset,next.x-point.x,.65);
        else {
          ctx.beginPath();
          ctx.moveTo(point.x,point.y+inset);
          ctx.lineTo(next.x,next.y+inset);
          ctx.lineTo(next.x,next.y+inset+.65);
          ctx.lineTo(point.x,point.y+inset+.65);
          ctx.fill();
        }
      }
      ctx.globalAlpha = .75;
      for (const grain of items) {
        const point = ledgePoint(ledge, grain.x);
        if (mass[slotAt(grain.x)] < .5) continue;
        ctx.fillStyle = theme.colors[grain.color];
        ctx.beginPath();
        ctx.arc(point.x, point.y - mass[slotAt(grain.x)] * grain.lift * point.grip, grain.size * .72, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawRibbonTail(ink, item, x, y, amount = 1) {
      const tail = item.tail;
      if (!tail || amount <= 0) return;
      const len = tail.length * amount;
      const bend = tail.curl * amount;
      ink.save();
      ink.globalAlpha = item.opacity * .92;
      ink.strokeStyle = tail.color;
      ink.lineWidth = tail.width;
      ink.lineCap = 'round';
      ink.beginPath();
      ink.moveTo(x, y);
      ink.bezierCurveTo(x + bend, y + len * .23, x - bend, y + len * .50, x + bend * .32, y + len * .75);
      ink.quadraticCurveTo(x + bend * .75, y + len * .94, x + bend * .23, y + len);
      ink.stroke();
      ink.globalAlpha *= .52;
      ink.strokeStyle = '#fff2e2';
      ink.lineWidth = .54;
      ink.beginPath();
      ink.moveTo(x, y);
      ink.quadraticCurveTo(x + bend * .35, y + len * .13, x + bend * .24, y + len * .29);
      ink.stroke();
      ink.restore();
    }

    function paintStrip(surface, ctx) {
      const { location, strip, items } = surface;
      const { ledge, geometryKey, snowRevision } = location;
      const box = ledge.box;
      const headroom = topRoom();
      if (surface.dirty || surface.geometryKey !== geometryKey || surface.snowRevision !== snowRevision) {
        const w = Math.ceil(box.width + stripPadding * 2);
        const h = Math.ceil(headroom + stripPadding + Math.max(ledge.left[1], ledge.right[1]));
        if (strip.width !== Math.ceil(w * dpr)) strip.width = Math.ceil(w * dpr);
        if (strip.height !== Math.ceil(h * dpr)) strip.height = Math.ceil(h * dpr);
        const ink = strip.getContext('2d');
        ink.setTransform(dpr, 0, 0, dpr, 0, 0);
        ink.clearRect(0, 0, w, h);
        const local = { ...ledge, box: { left: stripPadding, top: headroom,
          width: box.width, bottom: headroom + box.height } };
        if (theme.kind === 'snow') drawSnow(ink, surface, local);
        else for (const item of items) {
          if (item.landing) continue;
          const point = ledgePoint(local, item.x);
          const y = point.y - item.elevation - snowUnder(location, item.x);
          if (item.tail) drawRibbonTail(ink, item, point.x, y);
          drawPiece(ink, item, point.x, y,
            item.angle, item.aspect, item.opacity, true);
        }
        surface.geometryKey = geometryKey;
        surface.snowRevision = snowRevision;
        surface.dirty = false;
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(strip, box.left - stripPadding, box.top - headroom, strip.width / dpr, strip.height / dpr);
    }

    function drawPile(surface, ctx) {
      const { location, landings } = surface;
      const ledge = location.ledge;
      surface.paintedCount = surface.count;
      if (!settings.accumulate || !surface.count) return;
      let active = 0;
      for (const landing of landings) {
        if (elapsed - landing.started < landing.duration) landings[active++] = landing;
        else {
          landing.item.landing = false;
          surface.dirty = true;
        }
      }
      landings.length = active;
      paintStrip(surface, ctx);
      for (const { item, rotation, face, started, duration } of landings) {
        const remaining = (1 - clamp((elapsed - started) / duration, 0, 1)) ** 2;
        const p = ledgePoint(ledge, item.x);
        const bounce = Math.sin(remaining * Math.PI) * Math.min(1.8, item.size * .22);
        const y = p.y - item.elevation - bounce - snowUnder(location, item.x);
        if (item.tail) drawRibbonTail(ctx, item, p.x, y, 1 - remaining);
        drawPiece(ctx, item, p.x, y,
          item.angle + rotation * remaining, item.aspect + (face - item.aspect) * remaining, item.opacity, true);
      }
    }
    function preloadSnow(bed, density) {
      // The warm-start bed represents older, packed snow. Its long lee slope and
      // level crown remain visible behind the fresh, smaller grains that land later.
      const catchment = bed.catchment.depth;
      const undulation = random(0,Math.PI*2);
      const height = Math.min(1.2,density) * snowHeight * random(.62,.93);
      for (let i=0; i<slots; i++) {
        const u = (i+.5)/slots;
        const packed = pileHeight(Math.max(0, catchment[i]-.135) * height
          * (.96 + .055*Math.sin(u*18+undulation) + .034*Math.sin(u*43-undulation)));
        bed.mass[i] = packed;
        bed.packed += packed;
        if (packed > .5 && Math.random() < .29) {
          bed.items.push({x:u, size:random(.45,1.25), color:Math.floor(random(0,theme.colors.length)), lift:random(.78,1.02)});
        }
      }
      bed.count = Math.ceil(bed.packed / 3);
      total += bed.count;
      bed.dirty = edgesDirty = true;
      bed.location.snowRevision++;
    }
    function seedPiles(targets = beds) {
      for (const surface of targets) {
        if (!surface.location.ledge?.box.width || !surface.location.ledge.box.height) continue;
        const w = surface.location.ledge.box.width;
        if (kind === 'snow') {
          preloadSnow(surface, Math.sqrt(amount()) * Math.sqrt(share()) * rate('weight'));
          continue;
        }
        let density = Math.min(w / 3.8, 96);
        if (deepPile) density = Math.min(w / 1.8, 160);
        if (kind === 'seeds') density = Math.min(w / 18, 20);
        const number = Math.round(density * Math.min(1.3, amount()) * share());
        for (let i = 0; i < number; i++) {
          const fraction = seedPosition(surface.catchment);
          deposit(surface, fraction, samplePiece());
        }
      }
    }

    function seedAir() {
      const initialCount = airborneOnly ? sparseCount() : kind === 'seeds' ? clamp(width / 19,16,55) : clamp(width / 7,34,160);
      const density = kind === 'snow' ? rate('spawn') / snowTypes.snow.spawn : theme.catalog && !airborneOnly ? theme.spawn / 34 : 1;
      const target = Math.round(initialCount * amount() * share() * density);
      if (particles.length > target) particles.length = target;
      while (particles.length < target) spawn(true);
    }
    return {
      kind, palette, particles, airborneOnly, get beds() { return beds; }, loose, amount,
      updateSurfaces() {
        if (airborneOnly) return;
        const retained = new Map(beds.map(bed => [bed.location.element, bed]));
        const added = [];
        beds = surfaces.map(location => {
          const el = location.element;
          const bed = retained.get(el) || parkedBeds.get(el);
          if (bed) {
            retained.delete(el);
            parkedBeds.delete(el);
            bed.location = location;
            return bed;
          }
          const fresh = makeBed(location);
          added.push(fresh);
          return fresh;
        });
        // Keep the physical pile on its element between visits. Offscreen ledges
        // release their canvas buffers; removed elements and their beds can be collected.
        for (const [el, bed] of retained) {
          bed.strip.width = bed.strip.height = 1;
          bed.dirty = true;
          parkedBeds.set(el, bed);
        }
        total = beds.reduce((sum, bed) => sum + bed.count, 0);
        if (prefillNewBeds && amount() && settings.accumulate) seedPiles(added);
      }, drawParticle, drawPile, drawReleased, advance, seedAir, brush,
      weight: () => kind === 'snow' ? snowModes.length : 1,
      setSnowModes(modes) {
        if (modes.length === snowModes.length && modes.every(mode => snowModes.includes(mode))) return;
        snowModes = modes;
        particles.length = 0;
        seedAir();
      },
      get total() { return total; },
      get topRoom() { return topRoom(); },
      snowDepth(index, fraction) { return beds[index].mass[slotAt(fraction)]; },
      seed() {
        if (!amount()) return;
        seedAir();
        if (settings.accumulate) seedPiles();
      },
      clear() {
        parkedBeds = new WeakMap();
        prefillNewBeds = false;
        total = 0;
        loose.length = 0;
        erosionBudget = 0;
        for (const bed of beds) {
          bed.catchment = makeCatchment(slots, kind !== 'snow');
          bed.packed = 0;
          bed.count = bed.landings.length = bed.items.length = 0;
          bed.mass.fill(0);
          bed.dirty = true;
          if (kind === 'snow') bed.location.snowRevision++;
        }
      },
    };
  }

  function updateTrim() {
    trims.update(decorated, decoration, headerPalette, dpr, settings);
  }

  function paintContact(surface) {
    const {ledge} = surface;
    let headroom = 0, dirty = allEdgesDirty || !surface.contact;
    for (const layer of layers) {
      const bed = layer.beds[surface.index];
      if (!bed) continue;
      if (bed.count) headroom = Math.max(headroom, layer.topRoom);
      if (bed.count !== (bed.paintedCount || 0) || bed.count && (bed.dirty || bed.landings.length
        || bed.geometryKey !== surface.geometryKey || bed.snowRevision !== surface.snowRevision)) dirty = true;
    }
    if (!headroom || !settings.accumulate || !settings.intensity || !surface.displayed) {
      surface.contact?.destroy();
      surface.contact = null;
      return;
    }
    if (!dirty && !(surface.placementDirty && surface.contact.sibling)) return;
    surface.placementDirty = false;
    surface.contact ??= createContactLayer(surface.element, 'buildup', ledge);
    const w = Math.ceil(ledge.box.width + 2 * stripPadding);
    const h = Math.ceil(headroom + stripPadding + Math.max(ledge.left[1],ledge.right[1]));
    const ink = surface.contact.fit(ledge,-stripPadding,-headroom,w,h,dpr);
    if (!dirty) return;
    ink.clearRect(0,0,w,h);
    ink.save();
    ink.translate(stripPadding - ledge.box.left,headroom - ledge.box.top);
    for (const layer of layers) {
      const bed = layer.beds[surface.index];
      if (bed) layer.drawPile(bed,ink);
    }
    ink.restore();
  }

  function render() {
    if (!width || !height) return;
    if (geometryDirty && surfaces.length && (layers.length || decoration !== 'none')) measure();
    if (edgesDirty) {
      updateTrim();
      for (const surface of surfaces) paintContact(surface);
      // Only pieces that have physically left the surface use a viewport canvas.
      const released = layers.some(layer => layer.loose.length > 0);
      ctx = fitLayer(canvas,ctx,released,dpr);
      if (released) {
        for (let i=0;i<oldFlightCount;i+=4) ctx.clearRect(oldFlights[i],oldFlights[i+1],oldFlights[i+2],oldFlights[i+3]);
        oldFlightCount = 0;
        for (const layer of layers) {
          for (const p of layer.loose) {
            const r = Math.ceil(p.size * 2.1)+2;
            oldFlights[oldFlightCount++] = Math.floor(p.x-r);
            oldFlights[oldFlightCount++] = Math.floor(p.y-r);
            oldFlights[oldFlightCount++] = 2*r+2;
            oldFlights[oldFlightCount++] = 2*r+2;
          }
          layer.drawReleased();
        }
      } else oldFlightCount = 0;
      edgesDirty = allEdgesDirty = false;
    }
    if (airDirty && !airCanvas.hidden) {
      air.clearRect(0, 0, width, height);
      for (const layer of layers) for (const piece of layer.particles) layer.drawParticle(piece);
      airDirty = false;
    }
    const total = layers.reduce((count, layer) => count + layer.total, 0);
    if (canvas.dataset.settled !== String(total)) canvas.dataset.settled = String(total);
  }

  function motionActive() {
    return !settings.paused && settings.intensity > 0 && layers.some(layer => layer.amount() > 0 || layer.loose.length
      || (layer.total && settings.wind.strength !== 'still' && !isNaturalWind(settings.wind)));
  }
  function frame(time) {
    animation = 0;
    if (lastTime && time - lastTime < 1000/74 && !pendingStrokes.length && !geometryDirty && !moving.size) {
      schedule(); return;
    }
    const dt = lastTime ? Math.min((time - lastTime) / 1000, .065) : .016;
    lastTime = time;
    if (geometryDirty || moving.size) measure(time);
    if (motionActive()) {
      elapsed += dt;
      for (const stroke of pendingStrokes) for (const layer of layers) layer.brush(stroke);
      pendingStrokes.length = 0;
      const wind = windSpeed(settings.wind);
      for (const layer of layers) layer.advance(dt, elapsed, wind);
      airDirty = true;
      if (layers.some(layer => layer.beds.some(bed => bed.location.visible && bed.landings.length))) edgesDirty = true;
    }
    render();
    schedule();
  }

  function schedule() {
    if (document.hidden || (!motionActive() && !moving.size)) {
      cancelAnimationFrame(animation);
      animation = 0;
      lastTime = 0;
      return;
    }
    if (!animation) animation = requestAnimationFrame(frame);
  }

  function clear() {
    pendingStrokes.length = 0;
    for (const layer of layers) layer.clear();
    edgesDirty = true;
    fitCanvases();
    render();
  }

  function setLayers(primary, secondary, firstRain, secondRain, primaryPalette='auto', secondaryPalette='auto') {
    const snowfall = [...new Set([firstRain, secondRain])].filter(k=>Object.hasOwn(snowTypes,k));
    const specs = snowfall.length ? [['snow','auto']] : [];
    if (firstRain==='diamond' || secondRain==='diamond') specs.push(['diamond','auto']);
    for (const [kind,palette] of [[primary,primaryPalette],[secondary,secondaryPalette]]) {
      if (Object.hasOwn(materials,kind) && !specs.some(([key])=>key===kind)) specs.push([kind,palette]);
    }
    const old = layers;
    const oldSnow = snowLayer;
    layers = specs.map(([kind,palette]) => old.find(layer=>layer.kind===kind && layer.palette===palette) ?? createLayer(kind,palette,snowfall));
    fitCanvases();
    snowLayer=layers.find(layer=>layer.kind==='snow');
    snowLayer?.setSnowModes(snowfall);
    if (snowLayer !== oldSnow) for (const surface of surfaces) surface.snowRevision++;
    if (layers.length) measure(undefined, true);
    for (const layer of layers) {
      if (!old.includes(layer)) layer.seed();
      else if (settings.paused) layer.seedAir();
    }
    edgesDirty=airDirty=true;
    render();schedule();
  }

  function setDecoration(next,palette='auto') {
    if (!headerStyles.has(next) || next===decoration && palette===headerPalette) return;
    decoration=next;headerPalette=palette;
    fitCanvases();
    edgesDirty=true;render();
  }

  function geometryChanged(root) {
    invalidate(root);
    if (!animation && !document.hidden) { render(); schedule(); }
  }

  function setSurfaces(elements, trimElements) {
    if (trimElements.length === decorated.length && trimElements.every((element,i) => decorated[i].element === element)
        && elements.length === surfaces.length &&
        elements.every((element,index) => element === surfaces[index].element)) return;
    const retained = new Map(surfaces.map(surface => [surface.element, surface]));
    surfaces = elements.map((element, index) => {
      const surface = retained.get(element) || {element, ledge:null, visible:false, geometryKey:'', snowRevision:0};
      surface.index = index;
      return surface;
    });
    decorated = surfaces.filter(surface => trimElements.includes(surface.element));
    header = decorated.find(surface => surface.element.closest('[data-seasonal-header]'));
    for (const element of moving) if (!elements.includes(element)) moving.delete(element);
    for (const [element, old] of retained) {
      if (elements.includes(element)) continue;
      old.contact?.destroy();
      old.contact = null;
    }
    edgesDirty = true;
    measure();
    for (const layer of layers) layer.updateSurfaces();
    render(); schedule();
  }
  resize();

  return {
    setLayers, setDecoration, setSurfaces, clear, settings, resize,
    usesSurfaces: () => layers.some(layer => layer.kind === 'bubbles' || (settings.accumulate && !layer.airborneOnly)),
    geometryChanged,
    motionChanged(element, active) {
      if (active) {
        if (!decorated.some(surface => surface.element === element) && !layers.some(layer => layer.beds.length)) return;
        moving.add(element);
      } else moving.delete(element);
      geometryChanged(element);
    },
    visibilityChanged() { pendingStrokes.length = 0; updateTrim(); schedule(); },
    destroy() { for (const surface of surfaces) surface.contact?.destroy(); cancelAnimationFrame(animation); trims.destroy(); },
    setLoad(count) { load = Math.max(1,count); },
    setWind(config) { settings.wind = config; updateTrim(); schedule(); },
    setAmounts(precipitation, particles) {
      if (amounts.precipitation === precipitation && amounts.particles === particles) return;
      Object.assign(amounts, {precipitation: clamp(precipitation,0,3), particles: clamp(particles,0,2)});
      if (!precipitation && !particles) pendingStrokes.length = 0;
      for (const layer of layers) {
        if (!layer.amount()) layer.particles.length = 0;
        else if (settings.paused) layer.seedAir();
      }
      airDirty = true;
      fitCanvases(); render(); schedule();
    },
    setInteraction(next) {
      interaction.pointer = next.pointer;
      if (!interaction.pointer) pendingStrokes.length = 0;
    },
    pushPointer(stroke) {
      if (!stroke || !interaction.pointer || reducedMotion.matches || settings.paused || !settings.intensity || document.hidden) return;
      if (decorated.length) {
        if (geometryDirty) measure();
        trims.brush(stroke);
      }
      if (!layers.some(layer => layer.amount() || layer.total || layer.loose.length)) return;
      if (pendingStrokes.length === 6) pendingStrokes.shift();
      pendingStrokes.push(stroke);
      if (!animation && layers.some(layer => layer.total)) {
        if (geometryDirty) measure();
        for (const layer of layers) layer.brush(stroke);
        pendingStrokes.length = 0;
      }
      schedule();
    },
    setIntensity(value) {
      if (settings.intensity === value) return;
      settings.intensity = value;
      if (!value) pendingStrokes.length = 0;
      edgesDirty = true;
      fitCanvases();
      for (const layer of layers) {
        if (value === 0) layer.particles.length = 0;
        else if (settings.paused) layer.seedAir();
      }
      airDirty = true;
      render();
      schedule();
    },
    toggleAccumulation(enabled) {
      if (settings.accumulate === enabled) return;
      settings.accumulate = enabled;
      if (!enabled) clear();
      else fitCanvases();
    },
    setPaused(paused) { settings.paused = paused; pendingStrokes.length = 0; updateTrim(); schedule(); },
  };
}
