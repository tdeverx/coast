// A narrow band of displaced scanlines follows the hero's real object-fit crop.
// Drawing the already loaded image also works with cross-origin artwork because
// the renderer never reads or exports its pixels.
const hero = '[data-seasonal-hero]';
const art = `${hero} .art`;
const selector = `${art}:not(.video-visible) .artwork > img:not(.poster-art)`;

export function createHeroHeat(stage, change) {
  const controller = new AbortController();
  const {signal} = controller;
  const images = new Map();
  let amount = .65, paused = true, time = 0, timer = 0, active = false;
  function size(layer) {
    const img = layer.img;
    const width = img.clientWidth, height = img.clientHeight;
    if (!width || !height || !img.naturalWidth) return false;
    const ratio = Math.min(1, 820 / width);
    const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
    const position = getComputedStyle(img).objectPosition;
    if (img.currentSrc === layer.src && layer.width === w && layer.height === h && layer.position === position) return true;
    layer.src = img.currentSrc; layer.width = w; layer.height = h; layer.position = position;
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale;
    const [x,y] = position.split(' ').map(p => p.endsWith('%') ? Number.parseFloat(p) / 100 : .5);
    layer.sample.width = w; layer.sample.height = Math.ceil(.40*h) + 6;
    layer.sample.getContext('2d').drawImage(img,(w-iw)*x, (h-ih)*y-.30*h+3,iw,ih);
    layer.canvas.width = w; layer.canvas.height = Math.max(1,Math.round(h*.40));
    return true;
  }
  function paint(layer) {
    if (layer.dirty) {
      if (!size(layer)) return;
      layer.dirty = false;
    }
    const {canvas,sample,ctx} = layer, w = canvas.width, h = canvas.height;
    ctx.clearRect(0,0,w,h);
    for (let y=0; y<h; y+=2) {
      const v = .30 + .40*y/h, envelope = Math.exp(-((v-.505)**2)/(.086**2));
      const turbulence = .5 + .5*Math.sin(v*42+time*.42+Math.cos(v*17-time*.26));
      const bend = Math.sin(v*158 + time*1.2 + turbulence*8);
      ctx.globalAlpha = amount * envelope * (.23 + .37*turbulence);
      const dx = bend * layer.height * (.0024+.0021*turbulence) * envelope;
      ctx.drawImage(sample, 0, y+3+.0016*layer.height*(turbulence-.5)*envelope, w, 2, dx, y, w, 2);
    }
  }
  function draw(advance = false) {
    clearTimeout(timer); timer = 0;
    const shown = [...images.values()].filter(layer => layer.visible && layer.img.naturalWidth);
    if (active !== !!shown.length) { active = !!shown.length; change(active); }
    if (!active || !amount || document.hidden) return;
    if (advance) time += .056;
    for (const layer of shown) paint(layer);
    if (!paused) timer = setTimeout(() => draw(true),56);
  }
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const layer = images.get(entry.target);
      if (layer) layer.visible = entry.isIntersecting;
    }
    draw();
  });
  const bounds = new ResizeObserver(entries => {
    for (const entry of entries) { const layer = images.get(entry.target); if (layer) layer.dirty = true; }
    draw();
  });
  function discover() {
    const root = stage();
    observer.disconnect();
    if (root) observer.observe(root,{childList:true,subtree:true});
    // Only the real hero switches to video or changes its artwork crop. Large
    // shelves can mount hundreds of unrelated images during a page handoff.
    for (const el of root?.querySelectorAll(art) ?? []) {
      observer.observe(el,{attributes:true,attributeFilter:['class'],childList:true,subtree:false});
      for (const img of el.querySelectorAll('.artwork > img'))
        observer.observe(img,{attributes:true,attributeFilter:['src','class','style']});
    }
    const current = new Set(root?.querySelectorAll(selector));
    for (const [img, layer] of images) if (!current.has(img)) {
      layer.canvas.remove(); images.delete(img); io.unobserve(img); bounds.unobserve(img);
    }
    for (const img of current) {
      if (images.has(img)) continue;
      const canvas = document.createElement('canvas');
      canvas.className = 'coast-seasonal-heat';
      canvas.setAttribute('aria-hidden','true');
      img.closest(hero).append(canvas);
      images.set(img,{img,canvas,ctx:canvas.getContext('2d'),sample:document.createElement('canvas'),visible:false,dirty:true});
      io.observe(img); bounds.observe(img);
    }
    draw();
  }
  const observer = new MutationObserver(records => {
    let changed = false;
    for (const record of records) {
      if (record.type === 'attributes') {
        const layer = images.get(record.target);
        if (layer) layer.dirty = true;
        changed = true;
      } else if (!changed) {
        changed = !!record.target.closest(art) || [...record.addedNodes,...record.removedNodes].some(node =>
          node instanceof Element && (node.matches(hero) || node.querySelector(hero) ||
          (record.target.matches(hero) && node.matches('.art'))));
      }
    }
    if (changed) discover();
  });
  document.addEventListener('load',event=>{ const layer = images.get(event.target); if (layer) { layer.dirty = true; draw(); } },{capture:true,signal});
  document.addEventListener('visibilitychange',()=>draw(),{signal});
  discover();
  return {
    get active() { return active; },
    refresh:discover,
    configure(intensity, still) { amount = intensity; paused = still; draw(); },
    destroy() {
      clearTimeout(timer);
      controller.abort(); observer.disconnect(); bounds.disconnect(); io.disconnect();
      for (const layer of images.values()) layer.canvas.remove();
      images.clear();
    },
  };
}
