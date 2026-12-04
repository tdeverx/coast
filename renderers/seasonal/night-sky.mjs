import { drawFireworkSky } from './firework-sky.mjs';
import { drawStarSky, drawMeteorSky } from './stellar-sky.mjs';

const painters = { starsky: drawStarSky, meteors: drawMeteorSky, fireworks: drawFireworkSky };
export const isNightSky = name => Object.hasOwn(painters, name);

// Point light and narrow trails need screen detail. Clouds and soft light keep
// their smaller WebGL buffer. The star exposure stays on screen between meteors.
export function createNightSky(anchor, signal) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const host = document.createElement('div');
  host.className = 'seasonal-night-sky';
  host.setAttribute('aria-hidden', 'true');
  anchor.after(host);

  const layers = new Map();
  let amount = .65, paused = motion.matches, frame = 0, previousTick = 0;
  host.style.opacity = String(amount);

  function paint(layer) {
    const { ctx, name, width, height, visibleHeight } = layer;
    ctx.clearRect(0, 0, width, visibleHeight);
    if (name === 'starsky') drawStarSky(ctx, width, height, 1);
    else painters[name](ctx, width, height, layer.time, 1);
  }

  function size(layer) {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    const visibleHeight = Math.ceil(height * .76);
    const scale = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(4_000_000 / (width * visibleHeight)));
    const bw = Math.max(1, Math.round(width * scale)), bh = Math.max(1, Math.round(visibleHeight * scale));
    const { canvas, ctx } = layer;
    if (width === layer.width && height === layer.height && canvas.width === bw && canvas.height === bh) return;
    canvas.width = bw;
    canvas.height = bh;
    ctx.setTransform(bw / width, 0, 0, bh / visibleHeight, 0, 0);
    Object.assign(layer, { width, height, visibleHeight });
    paint(layer);
  }

  function create(name) {
    const canvas = document.createElement('canvas');
    canvas.dataset.night = name;
    const ctx = canvas.getContext('2d');
    const layer = { name, canvas, ctx, time: name === 'fireworks' ? 1.3 : 1.25, active: false, fade: null };
    canvas.style.opacity = '0';
    if (name === 'starsky') host.prepend(canvas);
    else host.append(canvas);
    layers.set(name, layer);
    size(layer);
    return layer;
  }

  function release(layer) {
    layer.canvas.remove();
    layer.canvas.width = layer.canvas.height = 1;
    layers.delete(layer.name);
  }

  function show(layer, active) {
    if (layer.active === active) return;
    const opacity = getComputedStyle(layer.canvas).opacity;
    layer.fade?.cancel();
    layer.fade = null;
    layer.active = active;
    layer.canvas.style.opacity = active ? '1' : '0';
    if (paused || motion.matches || document.hidden || !amount) {
      if (!active) release(layer);
      return;
    }
    const fade = layer.canvas.animate([{ opacity }, { opacity: layer.canvas.style.opacity }],
      { duration: 520, easing: 'ease-in-out' });
    layer.fade = fade;
    fade.onfinish = () => {
      if (layer.fade !== fade) return;
      layer.fade = null;
      if (!layer.active) release(layer);
      schedule();
    };
  }

  function schedule() {
    const moving = layers.get('fireworks')?.active || layers.get('meteors')?.active;
    if (moving && !paused && !motion.matches && !document.hidden && amount > 0) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      previousTick = frame = 0;
    }
  }

  function tick(now) {
    frame = 0;
    // Fast displays can composite at native refresh without redrawing the
    // distant sparks more than sixty times a second.
    const delta = previousTick ? now - previousTick : 0;
    if (!previousTick || delta >= 1000 / 60 - 1) {
      previousTick = now;
      for (const layer of layers.values()) {
        if (layer.name === 'starsky') continue;
        layer.time += Math.min(delta, 100) / 1000;
        paint(layer);
      }
    }
    schedule();
  }

  document.addEventListener('visibilitychange', schedule, {signal});
  motion.addEventListener('change', schedule, {signal});

  return {
    resize() { for (const layer of layers.values()) size(layer); },
    destroy() {
      cancelAnimationFrame(frame);
      for (const layer of layers.values()) { layer.fade?.cancel(); release(layer); }
      host.remove();
    },
    setLook(name) {
      for (const key of Object.keys(painters)) {
        const active = name === key || (name === 'meteors' && key === 'starsky');
        const layer = layers.get(key) || (active && create(key));
        if (layer) show(layer, active);
      }
      schedule();
    },
    setIntensity(value) {
      amount = value;
      host.style.opacity = String(value);
      schedule();
    },
    setPaused(value) {
      paused = value;
      for (const layer of layers.values()) {
        if (layer.fade) { if (paused) layer.fade.pause(); else layer.fade.play(); }
      }
      schedule();
    },
  };
}
