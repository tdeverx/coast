import { clamp, ledgePoint, markSurfaceGeometry, measureLedge, withinClip } from './surfaces.mjs';
import { createContactLayer } from './contact-layer.mjs';
import { windSpeed, isNaturalWind } from './wind.mjs';
import { brushInfluence } from './deposit-physics.mjs';
import { iceSprite, nearRainSprite, patterns, spraySprite } from './rain-art.mjs';

const range = (a, b) => a + Math.random() * (b - a);
const waterline = ['#a5bdcd', '#d0dee7', '#e6f3fb'];

export function usesSurfaceWater(mode) {
  return Object.hasOwn(patterns, mode) && mode !== 'hail' && mode !== 'graupel';
}

export function createRain(airCanvas, runoffCanvas) {
  let air;
  runoffCanvas.hidden = true;
  let faces = [];
  let parkedFaces = new WeakMap();
  const moving = new Set();
  const drops = [];
  const brightTips = [],
    ice = [],
    spray = [];
  const previousRunoff = [];
  let surfaceWater = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const interaction = { pointer: true };
  let amount = 1,
    lean = false,
    strain = 0;
  let warmSurfaces = false;
  // Stepped at physics time; prior input cannot leave a permanent wake after a tab change.
  let windClock = 0;
  const permitsInteraction = () => !paused && !document.hidden && !reducedMotion.matches && active();
  let lanes = [],
    surface = 'runoff',
    wind = { direction: 'auto', strength: 'auto', gusts: 'steady' },
    intensity = 0.65,
    load = 1;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0,
    height = 0,
    ratio = 0,
    airRatio = 0,
    geometryDirty = true;
  let request = 0,
    last = 0,
    seconds = 0;

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, lean ? 1 : 1.65, Math.sqrt(3700000 / (innerWidth * innerHeight)));
    const airDpr = Math.min(lean ? 0.76 : 1.1, dpr);
    if (width === innerWidth && height === innerHeight && ratio === dpr && airRatio === airDpr) return;
    width = innerWidth;
    height = innerHeight;
    ratio = dpr;
    airRatio = airDpr;
    airCanvas.width = Math.ceil(width * airDpr);
    airCanvas.height = Math.ceil(height * airDpr);
    air ??= airCanvas.getContext('2d');
    air.setTransform(airDpr, 0, 0, airDpr, 0, 0);
    updateSurfaceWater();
    markSurfaceGeometry(faces);
    geometryDirty = true;
  }

  function releaseInk(face) {
    face.ink?.destroy();
    face.ink = face.context = null;
    face.paintHeight = 0;
  }

  function updateSurfaceWater() {
    surfaceWater = active() && surface !== 'none' && lanes.some(lane => usesSurfaceWater(lane.mode));
    if (surfaceWater) return;
    runoffCanvas.hidden = true;
    if (runoffCanvas.width !== 1 || runoffCanvas.height !== 1) runoffCanvas.width = runoffCanvas.height = 1;
    previousRunoff.length = 0;
    parkedFaces = new WeakMap();
    for (const face of faces) {
      releaseInk(face);
      face.beads.length = face.splashes.length = 0;
    }
  }

  function measure(frame, force = false) {
    const ancestors = new WeakMap();
    for (const face of faces) {
      if (!force && face.ledge && !face.needsMeasure && !moving.has(face.element)) continue;
      face.needsMeasure = false;
      const ledge = measureLedge(face.element, frame, ancestors);
      const { box } = ledge;
      const inView =
        box.width > 0 &&
        box.height > 0 &&
        box.top < height + 35 &&
        box.bottom > -35 &&
        box.right > -35 &&
        box.left < width + 35 &&
        getComputedStyle(face.element).visibility !== 'hidden';
      face.visible = inView;
      face.needsPlacement ||= face.ink?.sibling || face.ledge?.box.width !== box.width
        || face.ledge?.box.height !== box.height || face.ratio !== ratio;
      face.ledge = ledge;
      if (!inView) continue;
      const shape = [
        box.width,
        box.height,
        ...ledge.left,
        ...ledge.right,
        ...ledge.bottomLeft,
        ...ledge.bottomRight,
      ].join('/');
      if (shape !== face.shape) {
        const clip = new Path2D();
        clip.roundRect(
          0,
          0,
          box.width,
          box.height,
          [ledge.left, ledge.right, ledge.bottomRight, ledge.bottomLeft].map(([x, y]) => ({ x, y })),
        );
        face.shape = shape;
        face.clip = clip;
      }
    }
    geometryDirty = false;
  }

  function population(lane) {
    const coverage =
      lane.mode === 'passing' ? 0.12 + 0.88 * (0.5 + 0.5 * Math.cos((seconds * Math.PI) / 12)) ** 2 : 1;
    const base = Math.min(310, Math.max(30, width * height * 0.000001 * lane.pattern.density));
    return (base * intensity * amount * coverage) / Math.max(load, lanes.length);
  }
  // Even a 4K, 300% double downpour has a finite shared population.
  const capacity = () =>
    Math.ceil(((340 + Math.max(0, amount - 1) * 165) * lanes.length) / Math.max(load, lanes.length, 1));
  function horizontal(drop, breeze, gust) {
    if (isNaturalWind(wind)) {
      const sway = drop.mode === 'spray' ? Math.sin(seconds * 0.8 + drop.phase) * 0.24 : 0;
      return drop.speed * (drop.slant + gust + drop.wind + sway);
    }
    const drag =
      drop.material === 'hail'
        ? 0.34
        : drop.material === 'graupel'
          ? 0.54
          : drop.material === 'pellet'
            ? 0.69
            : drop.mode === 'spray'
              ? 1.5
              : 1;
    return breeze * drag;
  }

  function spawn(lane, seed = false, breeze = windSpeed(wind)) {
    const { pattern, mode } = lane;
    const depth = Math.random();
    const material =
      mode === 'hail' || mode === 'graupel' ? mode : mode === 'sleet' && Math.random() < 0.58 ? 'pellet' : 'water';
    const speed = pattern.speed * (0.64 + depth * 0.68) * range(0.9, 1.1) * (material === 'pellet' ? 0.74 : 1);
    const drop = {
      speed,
      depth,
      material,
      mode,
      tier: Math.min(2, Math.floor(depth * 3)),
      length: pattern.length * (0.41 + depth * 0.98) * range(0.87, 1.14),
      slant: pattern.slant + range(-0.032, 0.032),
      wind: range(-0.02, 0.02),
      phase: range(0, 6.28),
      kickX: 0,
      kickY: 0,
    };
    const vx = horizontal(drop, breeze, 0);
    const y = seed ? range(-15, height) : range(-15, -2);
    const travel = (height - y) / speed;
    // Sample the swept width. A rightward wind needs births to the left of the screen and vice versa.
    const reach = vx * travel;
    const margin = wind.gusts !== 'steady' ? Math.min(60, Math.abs(vx) * 0.25) * travel : 0;
    drop.x = range(-20 - Math.max(reach, margin), width + 20 + Math.max(-reach, margin));
    drop.y = y;
    if (mode === 'passing' && !seed && Math.random() < 0.78) {
      // A rain shaft travels across the sky as the shower arrives and recedes.
      const shaft = 0.5 + 0.46 * Math.sin(seconds * 0.21);
      drop.x = width * (shaft + (Math.random() - Math.random()) * 0.36) - reach * 0.52;
    }
    drop.drift = vx / speed;
    if (mode === 'spray') drop.mistVariant = Math.floor(drop.phase * 3.7) % 4;
    drop.lane = lane;
    if (material !== 'water') {
      drop.radius =
        (material === 'hail' ? range(1.35, 3.1) : material === 'graupel' ? range(1.0, 2.15) : range(0.9, 1.85)) *
        (0.67 + depth * 0.56);
      drop.sprite = iceSprite(material, Math.floor(range(0, 3)));
      drop.bounces = 0;
    }
    drops.push(drop);
  }

  function hit(face, u, drop) {
    const { splashes, beads, ledge } = face;
    const edge = ledgePoint(ledge, u);
    const { mode, depth, material } = drop;
    const frozen = mode === 'freezing';
    const mist = mode === 'spray' || mode === 'drizzle';
    // The visible depth of a rounded top is small. Fine background drops pass behind it.
    if (splashes.length < (lean ? 5 : 9) && (!frozen || surface === 'splash')) {
      const size =
        (mode === 'drizzle' || mode === 'spray' || frozen ? 0.7 : mode === 'shower' ? 1.26 : 1.11) *
        (0.73 + depth * 0.4) *
        (material === 'pellet' ? 0.7 : 1);
      const flecks = Array.from({ length: mist ? 2 : mode === 'shower' ? 5 : 3 }, (_, i) => {
        const direction = i % 2 ? 1 : -1;
        return {
          vx: direction * range(13, 48) * size + Math.sin(edge.tilt) * 17,
          vy: -range(22, 64) * size,
          r: range(0.48, 1.04) * size,
        };
      });
      splashes.push({
        u,
        age: 0,
        life: mist ? range(0.11, 0.2) : range(0.2, 0.34),
        flecks,
        size,
        crown: !mist && !frozen,
        spread: range(0.7, 1.4),
      });
    }
    if (surface === 'splash') return;
    const nearby = beads.find(
      (b) => b.frozen === frozen && b.age < b.hold && Math.abs(u - b.u) * ledge.box.width < b.radius + 2,
    );
    if (nearby) {
      nearby.radius = Math.min(2.7, nearby.radius + 0.25);
      nearby.hold = Math.min(nearby.hold, nearby.age + 0.34);
      return;
    }
    if (
      beads.length >= Math.min(15, Math.max(5, Math.round(ledge.box.width / 33))) ||
      Math.random() > (frozen ? 0.65 : mist ? 0.33 : 0.24)
    )
      return;
    const runs = !frozen && surface === 'runoff' && Math.random() < 0.52;
    beads.push({
      u,
      frozen,
      age: 0,
      hold: frozen ? 5 : range(0.22, 1.5),
      life: frozen ? range(5, 9) : range(2.1, 5),
      distance: range(1, 3),
      length: 0,
      speed: range(48, 110),
      wobble: range(0.45, 1.65),
      phase: range(0, 6.28),
      radius: mist ? range(0.62, 1.45) : range(1.1, 2.45),
      facet: Math.floor(range(0, 4)),
      adhesion: range(0.65, 1.5),
      bend: range(0.025, 0.11),
      runs,
      reaching: 0,
      released: false,
    });
  }

  // Find the first top edge crossed during this step, including the slope of each rounded corner.
  function impact(drop, x, y, vx) {
    const ice = drop.material === 'hail' || drop.material === 'graupel';
    if (
      (!ice && surface === 'none') ||
      drop.depth < 0.18 ||
      drop.bounces >= (drop.material === 'graupel' ? 1 : 2) ||
      drop.vy < 0
    )
      return false;
    const radius = ice ? drop.radius : 0;
    let target,
      fraction,
      earliest = 2;
    for (const face of faces) {
      if (!face.visible) continue;
      const ledge = face.ledge,
        b = ledge.box;
      if (
        drop.y + radius < b.top ||
        y + radius > b.top + Math.max(ledge.left[1], ledge.right[1]) + 1 ||
        Math.min(x, drop.x) > b.right ||
        Math.max(x, drop.x) < b.left
      )
        continue;
      const before = y + radius - ledgePoint(ledge, (x - b.left) / b.width).y;
      const after = drop.y + radius - ledgePoint(ledge, (drop.x - b.left) / b.width).y;
      if (before > 0 || after < 0 || after <= before) continue;
      const t = -before / (after - before);
      const u = (x + (drop.x - x) * t - b.left) / b.width;
      if (u < 0 || u > 1 || t >= earliest || !withinClip(ledge.clip, x + (drop.x - x) * t, y + (drop.y - y) * t + radius)) continue;
      // Rain falls at different distances; some sheets miss a nearer ledge and hit one below.
      if (!drop.bounces && Math.random() > 0.65 + drop.depth * 0.19) continue;
      earliest = t;
      fraction = u;
      target = face;
    }
    if (!target) return false;
    if (ice) {
      const edge = ledgePoint(target.ledge, fraction);
      const nx = Math.sin(edge.tilt),
        ny = -Math.cos(edge.tilt);
      const vy = drop.vy ?? drop.speed;
      const normal = vx * nx + vy * ny;
      if (normal >= 0) return false;
      const impulse = Math.min(210, -normal * (drop.material === 'graupel' ? 0.22 : 0.34));
      const tangent = (vx * -ny + vy * nx) * 0.51 + range(-13, 13);
      drop.vx = nx * impulse - ny * tangent;
      drop.vy = ny * impulse + nx * tangent;
      drop.x = edge.x + nx * (radius + 0.3);
      drop.y = edge.y - radius - 0.45;
      drop.bounces++;
      return false;
    }
    hit(target, fraction, drop);
    return true;
  }

  function beadPoint(ledge, bead) {
    const edge = ledgePoint(ledge, bead.u);
    return { x: edge.x + meander(bead, bead.distance), y: edge.y + bead.distance };
  }
  function meander(bead, distance) {
    return bead.wobble * (Math.sin(distance * bead.bend + bead.phase) - Math.sin(bead.phase));
  }
  // A dislodged bead crosses the face in front of the artwork. It can hit lower ledges.
  function shed(ledge, at, bead, vx, vy) {
    if (drops.length >= capacity() + 12 || surface === 'none' || !bead || bead.released || !withinClip(ledge.clip, at.x, at.y)) return false;
    const speed = range(220, 330);
    const radius = bead.radius * 0.88;
    drops.push({
      x: at.x,
      y: at.y,
      speed,
      radius,
      length: radius * 2,
      drift: 0,
      depth: 1,
      tier: 2,
      mode: 'runoff',
      material: 'water',
      vx,
      vy,
      slant: 0,
      wind: 0,
      phase: 0,
      kickX: 0,
      kickY: 0,
    });
    return true;
  }
  function pushPointer(stroke) {
    if (!stroke || !interaction.pointer || !permitsInteraction()) return;
    if (geometryDirty) measure();
    for (const drop of drops) {
      const influence = brushInfluence(drop.x, drop.y, stroke);
      if (!influence) continue;
      const drag = drop.material === 'hail' ? 0.09 : 0.24;
      const dx = clamp(stroke.vx * drag, -190, 190) * influence;
      const dy = clamp(stroke.vy * drag, -160, 160) * influence;
      if (drop.mode === 'runoff' || drop.bounces) {
        drop.vx = clamp(drop.vx + dx, -320, 320);
        drop.vy = clamp(drop.vy + dy, -240, drop.speed);
      } else {
        drop.kickX = clamp(drop.kickX + dx, -320, 320);
        drop.kickY = clamp(drop.kickY + dy, -240, 240);
      }
    }
    for (const face of faces) {
      if (!face.visible || (stroke.modal && !stroke.modal.contains(face.element))) continue;
      for (const splash of face.splashes) {
        const point = ledgePoint(face.ledge, splash.u),
          influence = brushInfluence(point.x, point.y, stroke);
        if (influence && withinClip(face.ledge.clip, point.x, point.y))
          for (const fleck of splash.flecks) {
            fleck.vx = clamp(fleck.vx + stroke.vx * influence * 0.1, -118, 118);
            fleck.vy = clamp(fleck.vy + stroke.vy * influence * 0.06, -100, 70);
          }
      }
      let budget = 4;
      for (let i = face.beads.length - 1; i >= 0 && budget; i--) {
        const bead = face.beads[i];
        if (bead.frozen || bead.released) continue;
        const at = beadPoint(face.ledge, bead);
        if (!withinClip(face.ledge.clip, at.x, at.y)) continue;
        const influence = brushInfluence(at.x, at.y, stroke);
        if (influence * Math.hypot(stroke.vx, stroke.vy) < 100 * bead.adhesion) continue;
        if (shed(face.ledge, at, bead, clamp(stroke.vx * 0.28, -220, 220), clamp(stroke.vy * 0.25, -170, 170) - 16)) {
          face.beads.splice(i, 1);
          budget--;
        }
      }
    }
  }
  function advance(dt) {
    seconds += dt;
    const gust = Math.sin(seconds * 0.72) * 0.024 + Math.sin(seconds * 0.26) * 0.014;
    const breeze = windSpeed(wind);
    const limit = capacity();
    for (const lane of lanes) {
      lane.births += (dt * population(lane) * lane.pattern.speed) / height;
      const count = Math.floor(lane.births);
      lane.births -= count;
      for (let i = 0; i < count && drops.length < limit; i++) spawn(lane, false, breeze);
    }
    let kept = 0;
    for (const drop of drops) {
      const x = drop.x,
        y = drop.y;
      let vx = horizontal(drop, breeze, gust);
      if (drop.mode === 'runoff') {
        drop.vx += (breeze * 0.26 - drop.vx) * Math.min(1, dt * 1.4);
        drop.vy = Math.min(drop.speed, drop.vy + dt * 430);
        vx = drop.vx;
      } else if (drop.bounces) {
        // A stone loses energy on contact, then accelerates under gravity between hops.
        drop.vx += (vx - drop.vx) * Math.min(0.12, dt * 0.42);
        drop.vy = Math.min(drop.speed, drop.vy + 790 * dt);
        vx = drop.vx;
      } else if (drop.kickX || drop.kickY) {
        const decay = Math.max(0, 1 - dt * 5);
        drop.kickX *= decay;
        drop.kickY *= decay;
        if (Math.abs(drop.kickX) + Math.abs(drop.kickY) < 0.4) drop.kickX = drop.kickY = 0;
      }
      vx += drop.kickX;
      const vy = (drop.vy ?? drop.speed) + drop.kickY;
      drop.drift = vx / Math.max(45, vy);
      drop.x += dt * vx;
      drop.y += dt * vy;
      // Windward births can begin outside either edge; keep them for their bounded fall time.
      if (drop.y <= height + 20 && !impact(drop, x, y, vx)) drops[kept++] = drop;
    }
    drops.length = kept;
    windClock += dt;
    const scours = windClock >= 0.36 && Math.abs(breeze) > 92;
    if (windClock >= 0.36) windClock = 0;
    for (const face of faces) {
      kept = 0;
      for (const splash of face.splashes) {
        splash.age += dt;
        if (splash.age < splash.life) face.splashes[kept++] = splash;
      }
      face.splashes.length = kept;
      kept = 0;
      let windReleased = false;
      for (const bead of face.beads) {
        bead.age += dt;
        if (!face.visible) {
          // A quick scroll past a card leaves its attached beads intact; hidden water ages out.
          if (bead.age < bead.life) face.beads[kept++] = bead;
          continue;
        }
        if (!bead.runs && bead.age >= bead.life) continue;
        if (
          scours &&
          !windReleased &&
          !bead.frozen &&
          !bead.released &&
          bead.age > 0.5 &&
          Math.abs(breeze) * bead.radius > 230 * bead.adhesion &&
          Math.random() < 0.24
        ) {
          windReleased = shed(face.ledge, beadPoint(face.ledge, bead), bead, breeze * 0.65, range(-16, 18));
          if (windReleased) continue;
        }
        if (bead.runs && bead.age > bead.hold && !bead.released) {
          const top = ledgePoint(face.ledge, bead.u);
          const bottom = ledgePoint(face.ledge, bead.u, true);
          const previous = bead.distance;
          bead.distance = Math.min(
            bottom.y - top.y,
            bead.distance + dt * bead.speed * Math.min(1.8, 0.14 + (bead.age - bead.hold) * 2.6),
          );
          bead.length = Math.min(33 + bead.radius * 7, bead.length + bead.distance - previous);
          if (bead.distance >= bottom.y - top.y - 0.01) {
            bead.reaching += dt;
            if (bead.reaching > 0.15) {
              if (bottom.y < height)
                shed(
                  face.ledge,
                  { x: bottom.x + meander(bead, bead.distance), y: bottom.y + 2 },
                  bead,
                  range(-7, 7),
                  range(35, 70),
                );
              bead.released = true;
              bead.life = bead.age + 0.72;
            }
          }
        }
        if (!bead.released || bead.age < bead.life) face.beads[kept++] = bead;
      }
      face.beads.length = kept;
    }
  }

  function paintAir() {
    air.clearRect(0, 0, width, height);
    air.lineCap = 'round';
    brightTips.length = ice.length = spray.length = 0;
    for (const lane of lanes) for (const bucket of lane.streaks) bucket.length = 0;
    for (const drop of drops) {
      if (drop.mode === 'runoff' || drop.x < -28 || drop.x > width + 28 || drop.y < -5) continue;
      if (drop.sprite) {
        ice.push(drop);
        continue;
      }
      drop.lane.streaks[drop.tier].push(drop);
      if (drop.depth > 0.77) brightTips.push(drop);
      if (drop.mode === 'spray' && drop.phase < 1.25) spray.push(drop);
    }
    for (const lane of lanes) {
      for (const [tier, bucket] of lane.streaks.entries()) {
        if (!bucket.length) continue;
        const storm = lane.mode === 'shower';
        const exposure = storm ? 1 + .12 * Math.max(0, amount - 1) : 1;
        const color=(lane.pattern.colors || waterline)[tier];
        air.globalAlpha=(.27+tier*.17)*lane.pattern.opacity;
        air.beginPath();
        if (tier === 0) {
          air.strokeStyle=color;
          air.lineWidth=.60;
          for(const drop of bucket) {
            const l=drop.length*exposure;
            air.moveTo(drop.x-l*drop.drift,drop.y-l);air.lineTo(drop.x,drop.y);
          }
          air.stroke();
        } else {
          // At closer range the fast drop resolves into a tapered exposure, with
          // its widest and brightest section just behind the leading point.
          air.fillStyle=color;
          for(const drop of bucket) {
            const l=drop.length*exposure,dx=l*drop.drift;
            const r=(storm?1.06:.72)*(.53+drop.depth*.83);
            const x=drop.x,y=drop.y;
            air.moveTo(x-dx,y-l);
            air.quadraticCurveTo(x-dx*.30+r,y-l*.30,x+r,y-l*.08);
            air.quadraticCurveTo(x+r*.4,y+.23,x-r*.48,y);
            air.quadraticCurveTo(x-dx*.12-r,y-l*.12,x-dx,y-l);
            air.closePath();
          }
          air.fill();
        }
      }
    }
    if (brightTips.length) {
      air.strokeStyle='#f4fbff';
      air.lineWidth=1.05;
      air.globalAlpha=.52;
      air.beginPath();
      for(const drop of brightTips) {
        const start=.08, end=drop.mode==='freezing' ? .53 : .31;
        const l=drop.length, drift=l*drop.drift;
        air.moveTo(drop.x-drift*end+.17,drop.y-l*end);
        air.lineTo(drop.x-drift*start+.17,drop.y-l*start);
      }
      air.stroke();
    }
    for (const drop of brightTips) {
      if(drop.depth<.85 || (drop.mode!=='shower' && drop.mode!=='rain' && drop.mode!=='passing'))continue;
      const reach=drop.length*(drop.mode==='shower' ? 1.17+.12*Math.max(0,amount-1) : 1.04);
      const w=(drop.mode==='shower'?4.9:3.65)*(.8+drop.depth*.31);
      air.setTransform(airRatio,0,drop.drift*airRatio,airRatio,drop.x*airRatio,drop.y*airRatio);
      air.globalAlpha=.76+.18*Math.cos(drop.phase);
      air.drawImage(nearRainSprite(),-w*.5,-reach,w,reach);
    }
    air.setTransform(airRatio,0,0,airRatio,0,0);
    for (const drop of ice) {
      const r = drop.radius * 1.48;
      air.globalAlpha = 0.53 + drop.depth * 0.46;
      air.drawImage(drop.sprite, drop.x - r, drop.y - r, 2 * r, 2 * r);
    }
    if (spray.length) {
      for (const drop of spray) {
        const fan=spraySprite(drop.mistVariant);
        const airborne=.82+.18*Math.sin(seconds*1.7+drop.phase);
        const w=(8+drop.depth*18)*airborne,
          h=(4+drop.depth*7)*(1.18+.38*Math.cos(drop.phase));
        air.globalAlpha=.53+.36*drop.depth;
        // The dissipating tail is always above and behind its main droplet.
        if (drop.drift > 0) {
          air.save();
          air.translate(drop.x, drop.y);
          air.scale(-1, 1);
          air.drawImage(fan, 0, -h, w, h);
          air.restore();
        } else air.drawImage(fan, drop.x, drop.y - h, w, h);
      }
    }
    air.globalAlpha = 1;
  }

  function paintSplash(water, face, splash) {
    const { age, flecks, size } = splash;
    const edge = ledgePoint(face.ledge, splash.u);
    edge.x -= face.ledge.box.left;
    edge.y -= face.ledge.box.top;
    const fade = 1 - age / splash.life;
    water.globalAlpha = Math.sqrt(fade) * 0.84;
    water.strokeStyle = '#ecf7fa';
    water.lineWidth = 0.75;
    if (splash.crown) {
      water.beginPath();
      water.ellipse(
        edge.x,
        edge.y - 0.45,
        (0.8 + age * 22) * size * splash.spread,
        (0.35 + age * 3.6) * size,
        edge.tilt,
        Math.PI,
        Math.PI * 2,
      );
      water.stroke();
      // A fresh impact briefly raises a broken crown before only the spray remains.
      const crown=Math.max(0,1-age/.14);
      if(crown>0) {
        const lip=(1.0+age*20)*size*splash.spread, h=size*crown*(.85+2.4*Math.sin(age/.14*Math.PI));
        water.save();water.translate(edge.x,edge.y-.32);water.rotate(edge.tilt);
        water.beginPath();
        water.moveTo(-lip,0);water.lineTo(-lip*1.12,-h);water.quadraticCurveTo(-lip*.55,-h*.2,-lip*.22,-h*.77);
        water.moveTo(lip*.15,-h*.57);water.quadraticCurveTo(lip*.57,0,lip*.99,-h*.94);
        water.globalAlpha=fade*crown*.84;water.lineWidth=.72;water.stroke();water.restore();
      }
    }
    water.beginPath();
    for (const f of flecks) {
      const dy = f.vy * age + 145 * age * age;
      if (dy > 1 && age > 0.07) continue;
      const x = edge.x + f.vx * age,
        y = edge.y + dy - 0.5;
      const stretch = Math.min(0.8, Math.abs(f.vy + 290 * age) * 0.013);
      water.moveTo(x + f.r, y);
      water.ellipse(x, y, f.r, f.r + stretch, 0.2 * Math.sign(f.vx), 0, 2 * Math.PI);
    }
    water.fillStyle = '#e8f6fd';
    water.fill();
  }

  function paintBead(water, face, bead) {
    const { box } = face.ledge;
    const x = bead.u * box.width,
      top = ledgePoint(face.ledge, bead.u).y - box.top;
    const wobble = (d) => meander(bead, d);
    const y = top + bead.distance,
      dx = wobble(bead.distance);
    let opacity = bead.released ? clamp((bead.life - bead.age) / 0.72, 0, 1) : 1;
    if (!bead.runs) opacity *= Math.min(1, (bead.life - bead.age) / 0.7);
    if (bead.length > 1) {
      const start = Math.max(0, bead.distance - bead.length);
      const middle = start + bead.length * 0.34;
      function streak(from, to) {
        const p = new Path2D();
        p.moveTo(x + wobble(from), top + from);
        for (let d = from + 4; d < to; d += 4) p.lineTo(x + wobble(d), top + d);
        p.lineTo(x + wobble(to), top + to);
        return p;
      }
      const wet = streak(middle, bead.distance);
      water.lineWidth = bead.radius * 1.23;
      water.strokeStyle = '#0b1721';
      water.globalAlpha = opacity * 0.34;
      water.stroke(wet);
      water.strokeStyle = '#e8f4f8';
      water.translate(-0.42, 0);
      water.lineWidth = 0.6;
      water.globalAlpha = opacity * 0.15;
      water.stroke(streak(start, middle));
      water.lineWidth = 0.85;
      water.globalAlpha = opacity * 0.42;
      water.stroke(wet);
      water.translate(0.42, 0);
    }
    if (bead.released) return;
    if (bead.frozen) {
      const r=bead.radius*(1.23+bead.facet*.11), cx=x+dx, cy=y;
      const growth=clamp((bead.age-.2)/2.4,0,1);
      water.globalAlpha=opacity;
      // Freezing rain forms a clear glaze with small stress lines, rather than loose hail.
      water.beginPath();water.ellipse(cx,cy,r*1.15,r*.68,-.18,0,Math.PI*2);
      water.fillStyle='#597f956a';water.fill();
      water.lineWidth=.56;water.strokeStyle='#e7f8ffcb';
      water.beginPath();water.ellipse(cx,cy,r*1.15,r*.70,-.18,Math.PI*1.08,Math.PI*1.83);water.stroke();
      water.beginPath();
      for(let n=0;n<3;n++) {
        const dir=n%2 ? -1 : 1, reach=r*(1+bead.facet*.20+n*.24)*growth;
        const vx=cx+dir*r*.38,vy=cy-r*.21;
        water.moveTo(vx,vy);water.lineTo(vx+dir*reach*.39,vy-reach*.46);
        water.lineTo(vx+dir*reach,vy-reach*(.35+n*.12));
      }
      water.strokeStyle='#d2edfa9c';water.stroke();
      return;
    }
    const r=bead.radius;
    water.globalAlpha=opacity;
    water.fillStyle='#0e1e28ad';
    water.beginPath();
    if (bead.length>1) {
      const cx=x+dx, tip=y+r*1.25, neck=y-r*(1.35+Math.min(1,bead.reaching*5));
      water.moveTo(cx,neck);
      water.bezierCurveTo(cx+r*.32,y-r*.9,cx+r*1.35,y,cx+r*.74,y+r*.74);
      water.quadraticCurveTo(cx,tip+r*.64,cx-r*.78,y+r*.61);
      water.bezierCurveTo(cx-r*1.25,y-r*.17,cx-r*.25,y-r*.78,cx,neck);
    } else water.ellipse(x+dx,y,r,r*.92,0,0,2*Math.PI);
    water.fill();
    water.strokeStyle='#abdae4be';
    water.lineWidth=Math.min(.77,r*.34);
    water.beginPath();
    water.ellipse(x+dx,y,r*.88,r*(bead.length>0?1.31:.82),0,.12,2.47);
    water.stroke();
    water.fillStyle = '#effbffd9';
    water.beginPath();
    water.ellipse(x + dx - r * 0.27, y - r * 0.42, r * 0.5, r * 0.28, -0.38, 0, 2 * Math.PI);
    water.fill();
  }

  function paintFace(face) {
    if (!face.visible || (!face.beads.length && !face.splashes.length)) {
      if (face.ink && face.ink.canvas.style.visibility !== 'hidden') face.ink.canvas.style.visibility = 'hidden';
      return;
    }
    // The compositor scrolls this ink together with its card, even between JS frames.
    // Grow the wet strip in small steps as a drip runs down instead of reallocating each frame.
    const ledge = face.ledge, box = ledge.box;
    const crest = Math.max(ledge.left[1], ledge.right[1]);
    let lowest = crest + 5;
    for (const bead of face.beads) lowest = Math.max(lowest, crest + bead.distance + 7);
    const padX = 44, padTop = 28;
    const inkWidth = box.width + 2 * padX;
    const needed = Math.ceil((lowest + padTop) / 32) * 32;
    const paintHeight = Math.min(Math.ceil(box.height + padTop + 8), Math.max(face.paintHeight || 0, needed));
    if (face.needsPlacement || !face.ink || face.paintHeight !== paintHeight) {
      face.ink ??= createContactLayer(face.element, 'water', ledge);
      face.context = face.ink.fit(ledge, -padX, -padTop, inkWidth, paintHeight, ratio);
      face.paintHeight = paintHeight;
      face.ratio = ratio;
      face.needsPlacement = false;
    }
    const water = face.context;
    if (face.ink.canvas.style.visibility) face.ink.canvas.style.visibility = '';
    water.clearRect(0, 0, inkWidth, face.paintHeight);
    water.save();
    water.translate(padX, padTop);
    if (face.beads.length) {
      water.save();
      water.clip(face.clip);
      water.lineCap = 'round';
      for (const bead of face.beads) paintBead(water, face, bead);
      water.restore();
    }
    for (const splash of face.splashes) paintSplash(water, face, splash);
    water.restore();
  }

  function paintWater() {
    if (!surfaceWater) return;
    for (const face of faces) paintFace(face);
    // Only free-falling drops that have left a ledge need the viewport layer.
    if (!drops.some(drop => drop.mode === 'runoff')) {
      runoffCanvas.hidden = true;
      return;
    }
    const w = Math.ceil(width * ratio), h = Math.ceil(height * ratio);
    if (runoffCanvas.width !== w || runoffCanvas.height !== h) {
      runoffCanvas.width = w;
      runoffCanvas.height = h;
      previousRunoff.length = 0;
    }
    const water = runoffCanvas.getContext('2d');
    water.setTransform(ratio, 0, 0, ratio, 0, 0);
    runoffCanvas.hidden = false;
    for (const box of previousRunoff) water.clearRect(box.x, box.y, box.w, box.h);
    previousRunoff.length = 0;
    for (const drop of drops) {
      if (drop.mode !== 'runoff') continue;
      const r = drop.radius,
        x = drop.x,
        y = drop.y;
      const angle = -Math.atan2(drop.vx, Math.max(20, drop.vy));
      water.beginPath();
      water.ellipse(x, y, r * 0.78, r * 1.5, angle, 0, Math.PI * 2);
      water.fillStyle = '#9bbac9be';
      water.fill();
      water.beginPath();
      water.arc(x - r * 0.22, y - r * 0.4, Math.max(0.38, r * 0.34), 0, Math.PI * 2);
      water.fillStyle = '#f3ffffce';
      water.fill();
      previousRunoff.push({
        x: Math.floor(x - r * 2 - 2),
        y: Math.floor(y - r * 2 - 2),
        w: Math.ceil(r * 4 + 6),
        h: Math.ceil(r * 4 + 6),
      });
    }
  }

  function active() {
    return lanes.length > 0 && intensity > 0 && amount > 0;
  }
  function queue() {
    if (!active() || document.hidden || (paused && !geometryDirty && !moving.size)) return;
    if (!request) request = requestAnimationFrame(tick);
  }
  function tick(t) {
    request = 0;
    if (!active() || document.hidden) return;
    if (last && t - last < (lean ? 31 : 1000 / 66) && !geometryDirty) {
      queue();
      return;
    }
    if (last && !paused && !geometryDirty) {
      const gap = t - last;
      // Downshift lengthy handoffs on software compositors. Hysteresis avoids resize churn.
      if (!lean) strain = gap > 37 ? strain + 1 : Math.max(0, strain - 2);
      else strain = gap < 36 ? strain + 1 : Math.max(0, strain - 8);
      if ((!lean && strain >= 14) || (lean && strain >= 125)) {
        lean = !lean;
        strain = 0;
        fit();
      }
    }
    if (geometryDirty || moving.size) measure(t);
    if (!paused) {
      advance(last ? Math.min((t - last) / 1000, 0.045) : 1 / 60);
      last = t;
      paintAir();
    }
    paintWater();
    queue();
  }
  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    last = 0;
  }
  function clear() {
    parkedFaces = new WeakMap();
    warmSurfaces = false;
    let kept = 0;
    for (const drop of drops) if (drop.mode !== 'runoff') drops[kept++] = drop;
    drops.length = kept;
    for (const f of faces) {
      releaseInk(f);
      f.beads.length = 0;
      f.splashes.length = 0;
    }
    paintWater();
  }
  function rescaleField(scale) {
    if (!active()) return;
    if (scale > 1) {
      for (const lane of lanes) {
        const extra = Math.round(population(lane) * (1 - 1 / scale));
        for (let i = 0; i < extra && drops.length < capacity(); i++) spawn(lane, true);
      }
    } else {
      // Thin uniformly across depth and both lanes; keep dislodged surface water.
      let kept = 0,
        reserve = 0;
      for (const drop of drops) {
        if (drop.mode !== 'runoff') {
          reserve += scale;
          if (reserve < 1) continue;
          reserve--;
        }
        drops[kept++] = drop;
      }
      drops.length = kept;
    }
    if (paused) {
      paintAir();
      paintWater();
    }
  }
  function restart() {
    stop();
    drops.length = 0;
    for (const lane of lanes) lane.births = 0;
    clear();
    airCanvas.hidden = !active();
    runoffCanvas.hidden = true;
    if (!active()) {
      surfaceWater = false;
      width = height = 0;
      airCanvas.width = airCanvas.height = runoffCanvas.width = runoffCanvas.height = 1;
      return;
    }
    fit();
    updateSurfaceWater();
    measure(undefined, true);
    for (const lane of lanes)
      for (let i = 0; i < Math.round(population(lane)) && drops.length < capacity(); i++) spawn(lane, true);
    // Real page surfaces arrive asynchronously from IntersectionObserver. Leave
    // the still field ready to seed its first water contacts when they arrive.
    warmSurfaces = paused && !faces.length && surfaceWater;
    if (!warmSurfaces) for (let i = 0; i < 35; i++) advance(1 / 30);
    paintAir();
    paintWater();
    queue();
  }
  function invalidate(root) {
    if (markSurfaceGeometry(faces, root) || !root) geometryDirty = true;
    queue();
  }
  restart();
  return {
    usesSurfaces: () => active() && lanes.some(lane => surface !== 'none' || lane.mode === 'hail' || lane.mode === 'graupel'),
    setSurfaces(elements) {
      if (elements.length === faces.length && elements.every((element,index) => element === faces[index].element)) return;
      const retained = new Map(faces.map(face => [face.element, face]));
      faces = elements.map(element => {
        if (retained.has(element)) {
          const face = retained.get(element);
          retained.delete(element);
          return face;
        }
        const face = parkedFaces.get(element);
        if (!face) return {element, ledge:null, clip:null, visible:false, beads:[], splashes:[]};
        parkedFaces.delete(element);
        face.needsMeasure = true;
        const away = seconds - face.lastSeen;
        for (const drops of [face.beads, face.splashes]) {
          for (const drop of drops) drop.age += away;
          let count = 0;
          for (const drop of drops) if (drop.age < drop.life) drops[count++] = drop;
          drops.length = count;
        }
        return face;
      });
      for (const [element, face] of retained) {
        releaseInk(face);
        if (!face.beads.length && !face.splashes.length) continue;
        face.lastSeen = seconds;
        parkedFaces.set(element, face);
      }
      for (const element of moving) if (!elements.includes(element)) moving.delete(element);
      if (warmSurfaces && elements.length && paused && active()) {
        warmSurfaces = false;
        measure();
        for (let i = 0; i < 35; i++) advance(1 / 30);
        paintAir(); paintWater();
      }
      geometryDirty = true;
      queue();
    },
    geometryChanged: invalidate,
    resize() { if (active()) { fit(); invalidate(); if (paused) paintAir(); } },
    motionChanged(element, active) { if (active) moving.add(element); else moving.delete(element); invalidate(element); },
    visibilityChanged() { if (document.hidden) stop(); else invalidate(); },
    destroy() { stop(); for (const face of faces) releaseInk(face); },
    setModes(first, second) {
      const keys = [...new Set([first, second])].filter((key) => Object.hasOwn(patterns, key));
      if (keys.length === lanes.length && keys.every((key, i) => key === lanes[i].mode)) return;
      const previous = lanes;
      lanes = keys.map(
        (mode) =>
          previous.find((lane) => lane.mode === mode) || {
            mode,
            pattern: patterns[mode],
            births: 0,
            streaks: [[], [], []],
          },
      );
      if (!previous.length || !lanes.length || paused) {
        restart();
        return;
      }
      updateSurfaceWater();
      // Leave water and existing drops in the retained lane in place while editing the second.
      let kept = 0;
      for (const drop of drops) {
        if (keys.includes(drop.mode) || (drop.mode === 'runoff' && surfaceWater)) drops[kept++] = drop;
      }
      drops.length = kept;
      for (const lane of lanes)
        if (!previous.includes(lane))
          for (let i = 0; i < Math.round(population(lane)) && drops.length < capacity(); i++) spawn(lane, true);
      paintAir();
      queue();
    },
    setLoad(count) {
      const next = Math.max(1, count);
      if (load === next) return;
      const previous = load;
      load = next;
      rescaleField(previous / next);
    },
    setWind(next) {
      wind = next;
      if (active() && paused) {
        const breeze = windSpeed(wind);
        for (const drop of drops) drop.drift = (drop.bounces ? drop.vx : horizontal(drop, breeze, 0)) / drop.speed;
        paintAir();
      }
    },
    setSurface(next) {
      if (next === surface || !['none', 'splash', 'beads', 'runoff'].includes(next)) return;
      surface = next;
      updateSurfaceWater();
      if (paused && active() && next !== 'none') {
        restart();
        return;
      }
      if (next === 'none' || next === 'splash') {
        parkedFaces = new WeakMap();
        for (const f of faces) f.beads.length = 0;
      }
      if (next === 'none') clear();
      if (next === 'beads')
        for (const f of faces) {
          for (const b of f.beads) {
            b.runs = false;
            b.released = false;
            b.length = 0;
            b.life = b.age + 1;
          }
        }
      paintWater();
    },
    setIntensity(value) {
      const previous = intensity;
      intensity = clamp(Number(value) || 0, 0, 1);
      if (previous === intensity) return;
      if (!lanes.length) return;
      if (!previous || !intensity) restart();
      else rescaleField(intensity / previous);
    },
    setAmount(value) {
      const next = clamp(Number(value) || 0, 0, 3);
      if (next === amount) return;
      const previous = amount;
      amount = next;
      if (!lanes.length) return;
      if (!previous || !amount) restart();
      else rescaleField(amount / previous);
    },
    setInteraction(value) {
      interaction.pointer = value.pointer;
    },
    pushPointer,
    setPaused(value) {
      paused = value;
      if (!paused && active()) measure(undefined, true);
      stop();
      queue();
    },
    clear,
  };
}
