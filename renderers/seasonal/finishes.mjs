import { paletteColors } from './palette.mjs';

const modes = new Set(['dew','frost','misted','salt','rime','ice','wet','web','pollen','foam','gold','foil']);
const position = index => (index * 100 / 3) + '%';
const films = {
  misted: 'linear-gradient(180deg, #c5d9de29, #c5d9de08 12px, transparent 26px)',
  wet: 'linear-gradient(165deg, #effcff17, transparent 24%, transparent 82%, #d4eef70c)',
  ice: 'linear-gradient(173deg, #cfecff1c, transparent 15%, transparent 82%, #a6dbfc0b)',
};
const rims = {
  ice: 'inset 0 1px 0 #e5faff9c, inset 0 -1px 0 #9dd9ff60',
  wet: 'inset 0 1px 0 #e6fbff7d, inset 0 -1px 0 #aeccd237',
  misted: 'inset 0 0 9px #d1e6ed1b',
  salt: 'inset 0 1px 0 #e6ebd135',
  foil: 'inset 0 1px 0 #c5dbea3a',
};

export function createFinishes() {
  const mounted = new Map();
  let elements = [], mode = 'none', palette = 'auto', intensity = .65;
  function render(updateExisting = false) {
    const active = modes.has(mode) && intensity > 0;
    for (const [element, layer] of mounted) {
      if (active && elements.includes(element)) continue;
      layer.remove(); mounted.delete(element);
    }
    if (!active) return;
    const key = mode === 'foil' && paletteColors(palette)
      ? mode + '-' + palette : mode;
    const url = `/seasonal/finishes/${key}.webp`;
    for (const [index, element] of elements.entries()) {
      let layer = mounted.get(element);
      if (layer && !updateExisting) continue;
      if (!layer) {
        layer = document.createElement('span');
        layer.className = 'coast-seasonal-finish';
        layer.setAttribute('aria-hidden', 'true');
        layer.style.setProperty('--finish-lpos', position(index % 4));
        layer.style.setProperty('--finish-rpos', position((index + 1 + Math.floor(index / 4) % 3) % 4));
        element.append(layer);
        mounted.set(element, layer);
      }
      layer.style.setProperty('--finish-atlas', `url("${url}")`);
      layer.style.background = films[mode] || 'transparent';
      layer.style.boxShadow = rims[mode] || 'none';
      layer.style.opacity = String(intensity);
    }
  }
  return {
    setSurfaces(next) { elements = next; render(); },
    setMode(next, color) { mode = next; palette = color; render(true); },
    setIntensity(value) { intensity = value; render(true); },
    destroy() { for (const layer of mounted.values()) layer.remove(); mounted.clear(); },
  };
}
