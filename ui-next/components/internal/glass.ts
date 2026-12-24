import { glassPresets, type GlassVariant, type GlassSurface } from '#lib/ui/materials/presets';
import { scrimMaskStops } from '#lib/ui/materials/black-fade.js';
import grainUrl from '#lib/ui/materials/grain.png';

const settingWatchers = new Set<() => void>();
let settingObserver: MutationObserver | undefined;
let appearancePreferences: MediaQueryList | undefined;
const refreshSurfaces = () => { for (const watcher of settingWatchers) watcher(); };
const pendingSurfaces = new Set<() => void>();
let surfaceFrame = 0;
function scheduleSurface(render: () => void) {
  pendingSurfaces.add(render);
  if (!surfaceFrame) surfaceFrame = requestAnimationFrame(() => {
    surfaceFrame = 0;
    const batch = [...pendingSurfaces];
    pendingSurfaces.clear();
    for (const update of batch) update();
  });
}
function watchSetting(update: () => void) {
  if (!settingWatchers.size) {
    appearancePreferences = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
    appearancePreferences.addEventListener('change', refreshSurfaces);
    const root = document.querySelector('[data-coast-glass]');
    if (root) {
      settingObserver = new MutationObserver(refreshSurfaces);
      settingObserver.observe(root, { attributes: true, attributeFilter: ['data-coast-glass'] });
    }
  }
  settingWatchers.add(update);
  return () => {
    settingWatchers.delete(update);
    if (!settingWatchers.size) {
      settingObserver?.disconnect(); settingObserver = undefined;
      appearancePreferences?.removeEventListener('change', refreshSurfaces); appearancePreferences = undefined;
    }
  };
}
const SVG_NS = 'http://www.w3.org/2000/svg';

export type LiquidGlassOptions = {
  variant?: GlassVariant;
  enabled?: boolean;
  surface?: Partial<GlassSurface>;
  renderer?: 'auto' | 'css';
  /** Preserve paint/lighting without sampling or filtering the backdrop. */
  optics?: boolean;
  /** UI reference previews are independent of the user's Liquid glass preference. */
  preview?: boolean;
};

let filterSequence = 0;
const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));
function smoothstep(edge0: number, edge1: number, value: number) {
  const amount = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return amount * amount * (3 - 2 * amount);
}
function svgElement<TagName extends keyof SVGElementTagNameMap>(name: TagName) {
  return document.createElementNS(SVG_NS, name);
}
function displacementMap(
  width: number,
  height: number,
  padding: number,
  radius: number,
  depth: number
) {
  const canvas = document.createElement('canvas');
  canvas.width = width + padding * 2;
  canvas.height = height + padding * 2;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(canvas.width, canvas.height);
  const halfWidth = width / 2,
    halfHeight = height / 2;
  const edgeBand = Math.min(depth / 2, height * 0.3);
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const index = (y * canvas.width + x) * 4;
      const localX = x - padding - halfWidth,
        localY = y - padding - halfHeight;
      let red = 128,
        blue = 128;
      if (x >= padding && x <= width + padding && y >= padding && y <= height + padding) {
        const cornerX = Math.abs(localX) - (halfWidth - radius);
        const cornerY = Math.abs(localY) - (halfHeight - radius);
        const distance =
          Math.hypot(Math.max(cornerX, 0), Math.max(cornerY, 0)) +
          Math.min(Math.max(cornerX, cornerY), 0) -
          radius;
        if (distance <= 0) {
          const strength = 1 - smoothstep(0, edgeBand, -distance);
          const nx = localX / Math.max(halfWidth, 1),
            ny = localY / Math.max(halfHeight, 1);
          const magnitude = Math.hypot(nx, ny) || 1;
          red = 128 + (nx / magnitude) * 112 * strength;
          blue = 128 + (ny / magnitude) * 112 * strength;
        }
      }
      image.data[index] = clamp(Math.round(red), 0, 255);
      image.data[index + 1] = 128;
      image.data[index + 2] = clamp(Math.round(blue), 0, 255);
      image.data[index + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

const displacementMaps = new WeakMap<Document, Map<string, string>>();
function cachedDisplacementMap(key: string, ...geometry: Parameters<typeof displacementMap>) {
  let maps = displacementMaps.get(document);
  if (!maps) displacementMaps.set(document, maps = new Map());
  const cached = maps.get(key);
  if (cached) {
    maps.delete(key);
    maps.set(key, cached);
    return cached;
  }

  const url = displacementMap(...geometry);
  // Small controls recur across drawers and menus. Bound retained images by both size and count.
  if (url && url.length <= 32 * 1024) {
    const oldest = maps.keys().next().value;
    if (maps.size >= 48 && oldest !== undefined) maps.delete(oldest);
    maps.set(key, url);
  }
  return url;
}

function addChannel(filter: SVGFilterElement, input: string, result: string, matrix: string) {
  const channel = svgElement('feColorMatrix');
  channel.setAttribute('in', input);
  channel.setAttribute('type', 'matrix');
  channel.setAttribute('values', matrix);
  channel.setAttribute('result', result);
  filter.append(channel);
}
function supported() {
  const declaresSvgBackdrop =
    CSS.supports('backdrop-filter', 'url("#coast-liquid-glass-support-test")') ||
    CSS.supports('-webkit-backdrop-filter', 'url("#coast-liquid-glass-support-test")');
  if (!declaresSvgBackdrop) return false;

  // Syntax acceptance does not prove SVG displacement is painted. WebKit bug
  // 245510 and Gecko bug 1961378 affect this exact feImage/displacement pipeline.
  // Limit the optical enhancement to Blink; every engine keeps CSS blur.
  return /(?:Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent) && !/iPad|iPhone|iPod/.test(navigator.userAgent);
}

/** The hard-pinned Coast SVG backdrop material. Unsupported browsers retain stylesheet frost. */
export function liquidGlass(node: HTMLElement, requested: boolean | LiquidGlassOptions = true) {
  const nativeSupported = supported();
  const schedule = () => scheduleSurface(render);
  let resize: ResizeObserver | undefined;
  let stopSetting: (() => void) | undefined;
  const filterId = `coast-liquid-glass-${Date.now()}-${++filterSequence}`;
  let definition: SVGSVGElement | null = null;
  let definitionKey: string | undefined;
  let grain: HTMLSpanElement | undefined;
  let mapCache: { key: string; url: string | null } | undefined;
  const materialProperties = new Set<string>();
  let appliedSurface: Readonly<GlassSurface> | undefined;
  function applySurface(variant: GlassVariant, surface: Readonly<GlassSurface>) {
    // A resize can rebuild the optical map without repainting every preset property.
    if (appliedSurface === surface && node.dataset.coastGlassVariant === variant) return;
    appliedSurface = surface;
    node.dataset.coastGlassVariant = variant;
    if (surface.noiseOpacity > 0) {
      if (!grain) {
        grain = document.createElement('span');
        grain.className = 'coast-glass-grain';
        grain.setAttribute('aria-hidden', 'true');
        grain.style.backgroundImage = `url("${grainUrl}")`;
        node.prepend(grain);
      }
      grain.style.opacity = `${surface.noiseOpacity / 100}`;
      grain.style.backgroundSize = `${128 * surface.noiseScale}px ${128 * surface.noiseScale}px`;
      grain.style.backgroundColor = surface.noiseColor;
      grain.style.mixBlendMode = surface.noiseBlend;
      grain.style.backgroundBlendMode = surface.noiseTintBlend;
      const mask = surface.noiseCoverage === 'edges'
        ? `radial-gradient(closest-side, ${scrimMaskStops(undefined, surface.noiseEdgeStart)})`
        : 'none';
      grain.style.setProperty('-webkit-mask-image', mask);
      grain.style.maskImage = mask;
    } else {
      grain?.remove();
      grain = undefined;
    }
    const outerStroke = surface.strokeAlignment === 'external' ? surface.strokeWidth : 0;
    // A fractional, zero-blur outer spread can snap to one side of the box.
    // Paint a whole-pixel ring and preserve the requested coverage in its alpha.
    const outerPaintWidth = Math.ceil(outerStroke);
    const outerPaintOpacity = outerPaintWidth ? surface.strokeOpacity * outerStroke / outerPaintWidth : 0;
    const values = {
      fill: `color-mix(in srgb, ${surface.tint} ${surface.fillOpacity}%, transparent)`,
      'solid-fill': variant === 'glassLight' ? 'var(--white)' : variant === 'glassProminent' ? 'var(--accent)' : 'var(--surface-hover)',
      filter: `blur(${surface.blur}px) saturate(${surface.saturation}%) brightness(${surface.brightness}%)`,
      stroke: surface.strokeColor,
      'stroke-opacity': `${surface.strokeOpacity}%`,
      'stroke-blend': surface.strokeBlend,
      'stroke-inner-width': `${surface.strokeAlignment === 'internal' ? surface.strokeWidth : 0}px`,
      'stroke-outer-width': `${outerPaintWidth}px`,
      'stroke-outer-opacity': `${outerPaintOpacity}%`,
      'top-inner-color': surface.topInnerColor,
      'top-inner-depth': `${surface.topInnerWidth}px`,
      'top-inner-opacity': `${surface.topInnerOpacity}%`,
      'top-inner-softness': `${surface.topInnerSoftness}px`,
      'top-inner-x': `${surface.topInnerOffsetX}px`,
      'top-inner-spread': `${surface.topInnerSpread}px`,
      'bottom-inner-color': surface.bottomInnerColor,
      'bottom-inner-depth': `${surface.bottomInnerWidth}px`,
      'bottom-inner-opacity': `${surface.bottomInnerOpacity}%`,
      'bottom-inner-softness': `${surface.bottomInnerSoftness}px`,
      'bottom-inner-x': `${surface.bottomInnerOffsetX}px`,
      'bottom-inner-spread': `${surface.bottomInnerSpread}px`,
      'left-inner-color': surface.leftInnerColor,
      'left-inner-depth': `${surface.leftInnerWidth}px`,
      'left-inner-opacity': `${surface.leftInnerOpacity}%`,
      'left-inner-softness': `${surface.leftInnerSoftness}px`,
      'left-inner-y': `${surface.leftInnerOffsetY}px`,
      'left-inner-spread': `${surface.leftInnerSpread}px`,
      'right-inner-color': surface.rightInnerColor,
      'right-inner-depth': `${surface.rightInnerWidth}px`,
      'right-inner-opacity': `${surface.rightInnerOpacity}%`,
      'right-inner-softness': `${surface.rightInnerSoftness}px`,
      'right-inner-y': `${surface.rightInnerOffsetY}px`,
      'right-inner-spread': `${surface.rightInnerSpread}px`,
      shadow: `${surface.shadowPosition === 'inner' ? 'inset ' : ''}${surface.shadowOffsetX}px ${surface.shadowOffsetY}px ${surface.shadowBlur}px ${surface.shadowSpread}px color-mix(in srgb, ${surface.shadowColor} ${surface.shadowOpacity}%, transparent)`,
    };
    for (const [key, value] of Object.entries(values)) {
      const property = `--coast-glass-${key}`;
      node.style.setProperty(property, value);
      materialProperties.add(property);
    }
  }
  function clearNative(state: string, variant: GlassVariant, surface: Readonly<GlassSurface>) {
    node.dataset.coastGlassRenderer = state;
    applySurface(variant, surface);
    // Literal values also avoid Safari 18/Sonoma's backdrop CSS-variable bug (297620).
    const filter = typeof requested!=='boolean'&&requested.optics===false?'none':node.style.getPropertyValue('--coast-glass-filter');
    node.style.setProperty('-webkit-backdrop-filter', filter);
    node.style.setProperty('backdrop-filter', filter);
    definition?.remove();
    definition = null;
    definitionKey = undefined;
  }
  function applyNativeSurface(variant: GlassVariant, material: Readonly<GlassSurface>) {
    const value = `url("#${filterId}") saturate(${material.saturation / 100}) brightness(${material.brightness / 100})`;
    node.style.setProperty('-webkit-backdrop-filter', value);
    node.style.setProperty('backdrop-filter', value);
    applySurface(variant, material);
    node.dataset.coastGlassRenderer = 'original-svg-backdrop';
  }
  function render() {
    const options = typeof requested === 'boolean' ? { enabled: requested } : requested;
    // CSS surfaces have no size-dependent map and follow accessibility settings in CSS.
    const needsNative = nativeSupported && options.optics !== false && options.enabled !== false && options.renderer !== 'css' && options.surface?.refraction !== 0;
    if (needsNative && !resize) {
      resize = new ResizeObserver(schedule);
      resize.observe(node);
      stopSetting = watchSetting(schedule);
    } else if (!needsNative && resize) {
      resize.disconnect();
      resize = undefined;
      stopSetting?.();
      stopSetting = undefined;
    }
    if (options.enabled === false) {
      node.dataset.coastGlassRenderer = 'disabled';
      delete node.dataset.coastGlassVariant;
      node.style.removeProperty('-webkit-backdrop-filter');
      node.style.removeProperty('backdrop-filter');
      for (const property of materialProperties) node.style.removeProperty(property);
      materialProperties.clear();
      appliedSurface = undefined;
      grain?.remove();
      grain = undefined;
      mapCache = undefined;
      definition?.remove();
      definition = null;
      definitionKey = undefined;
      return;
    }
    const variant = options.variant === 'glassDark' && (node.getAttribute('role') === 'menu' || node.hasAttribute('data-coast-dialog')) ? 'glassDark' : 'clear';
    const preset = glassPresets.materials[variant];
    const material = options.surface ? { ...preset, ...options.surface } : preset;
    const enabled =
      nativeSupported &&
      options.optics !== false &&
      !appearancePreferences?.matches &&
      options.renderer !== 'css' &&
      material.refraction > 0 &&
      (options.preview || document.querySelector('[data-coast-glass="on"]'));
    if (!enabled) {
      clearNative(options.renderer === 'css' || !nativeSupported || material.refraction === 0 ? 'css' : 'disabled', variant, material);
      return;
    }
    const width = Math.round(node.offsetWidth),
      height = Math.round(node.offsetHeight);
    if (!width || !height) {
      // Retained panels can stay mounted while hidden. Their resize owner will
      // rebuild on return; no native filter or encoded map is needed meanwhile.
      mapCache = undefined;
      clearNative('hidden', variant, material);
      return;
    }
    const scale = -(material.depth * 2 * material.refraction);
    const dispersion = material.depth * material.dispersion;
    const padding = Math.ceil((Math.abs(scale) + dispersion) / 2) + 8;
    const computedRadius = Number.parseFloat(getComputedStyle(node).borderTopLeftRadius);
    const radius = Math.min(
      Number.isFinite(computedRadius) ? computedRadius : height / 2,
      width / 2,
      height / 2
    );
    const mapKey = `${width}:${height}:${padding}:${radius}:${material.depth}`;
    if (mapCache?.key !== mapKey)
      mapCache = { key: mapKey, url: cachedDisplacementMap(mapKey, width, height, padding, radius, material.depth) };
    const mapUrl = mapCache.url;
    if (!mapUrl) {
      clearNative('css', variant, material);
      return;
    }
    const nextDefinitionKey = `${mapKey}:${scale}:${dispersion}:${material.blur}`;
    if (definition?.isConnected && definitionKey === nextDefinitionKey) {
      applyNativeSurface(variant, material);
      return;
    }
    definition?.remove();
    const svg = svgElement('svg');
    Object.assign(svg.style, { position: 'fixed', width: '0', height: '0', pointerEvents: 'none' });
    svg.setAttribute('aria-hidden', 'true');
    const filter = svgElement('filter');
    filter.id = filterId;
    for (const [key, value] of Object.entries({
      filterUnits: 'objectBoundingBox',
      primitiveUnits: 'userSpaceOnUse',
      x: '-50%',
      y: '-50%',
      width: '200%',
      height: '200%',
      'color-interpolation-filters': 'sRGB',
    }))
      filter.setAttribute(key, value);
    const image = svgElement('feImage');
    for (const [key, value] of Object.entries({
      href: mapUrl,
      x: `${-padding}`,
      y: `${-padding}`,
      width: `${width + padding * 2}`,
      height: `${height + padding * 2}`,
      preserveAspectRatio: 'none',
      result: 'map',
    }))
      image.setAttribute(key, value);
    filter.append(image);
    ['red', 'green', 'blue'].forEach((channel, index) => {
      const displacement = svgElement('feDisplacementMap');
      for (const [key, value] of Object.entries({
        in: 'SourceGraphic',
        in2: 'map',
        scale: `${scale + [0, dispersion / 2, dispersion][index]}`,
        xChannelSelector: 'R',
        yChannelSelector: 'B',
        result: `${channel}-displaced`,
      }))
        displacement.setAttribute(key, value);
      filter.append(displacement);
    });
    addChannel(filter, 'red-displaced', 'red', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0');
    addChannel(filter, 'green-displaced', 'green', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0');
    addChannel(filter, 'blue-displaced', 'blue', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0');
    const rg = svgElement('feBlend');
    rg.setAttribute('in', 'red');
    rg.setAttribute('in2', 'green');
    rg.setAttribute('mode', 'screen');
    rg.setAttribute('result', 'red-green');
    filter.append(rg);
    const composite = svgElement('feBlend');
    composite.setAttribute('in', 'red-green');
    composite.setAttribute('in2', 'blue');
    composite.setAttribute('mode', 'screen');
    composite.setAttribute('result', 'composite');
    filter.append(composite);
    const blur = svgElement('feGaussianBlur');
    blur.setAttribute('in', 'composite');
    blur.setAttribute('stdDeviation', `${material.blur}`);
    filter.append(blur);
    svg.append(filter);
    document.body.append(svg);
    definition = svg;
    definitionKey = nextDefinitionKey;
    applyNativeSurface(variant, material);
  }
  render();
  return {
    update(next: boolean | LiquidGlassOptions = true) {
      requested = next;
      schedule();
    },
    destroy() {
      pendingSurfaces.delete(render);
      resize?.disconnect();
      stopSetting?.();
      grain?.remove();
      grain = undefined;
      node.style.removeProperty('-webkit-backdrop-filter');
      node.style.removeProperty('backdrop-filter');
      delete node.dataset.coastGlassRenderer;
      delete node.dataset.coastGlassVariant;
      for (const property of materialProperties) node.style.removeProperty(property);
      const stale = definition;
      definition = null;
      definitionKey = undefined;
      if (stale) setTimeout(() => requestAnimationFrame(() => stale.remove()), 500);
    },
  };
}
