import { clearLayers, rainLayers, defaultAmounts } from './defaults.js';

/** Option IDs are shared with the seasonal renderer and saved per profile. */
export type EffectOption = { id: string; label: string; group?: string };

const paletteNames = {
  auto: 'Original', warm: 'Warm', cool: 'Cool', gold: 'Champagne gold', pastel: 'Pastel',
  rose: 'Rose', marigold: 'Marigold', redgold: 'Red & gold', rainbow: 'Rainbow', trans: 'Trans pride',
  bi: 'Bi pride', pan: 'Pan pride',
};

const effectGroups = {
  rain: {
    '': {off: 'Off'},
    Rain: {drizzle: 'Drizzle', rain: 'Steady rain', shower: 'Downpour', passing: 'Passing shower', spray: 'Wind-carried spray'},
    Snow: {flurries: 'Flurries', snow: 'Steady snow', flakes: 'Large soft flakes'},
    Ice: {sleet: 'Sleet', hail: 'Hail', graupel: 'Snow pellets', diamond: 'Diamond dust', freezing: 'Freezing drizzle'},
  },
  material: {
    '': {none: 'Off'},
    Nature: {leaves: 'Autumn leaves', petals: 'Blossom petals', seeds: 'Dandelion seeds', fireflies: 'Fireflies',
      maple: 'Maple seeds', needles: 'Pine needles', pollen: 'Pollen', flowers: 'Flower heads', moths: 'Moths', butterflies: 'Butterflies'},
    Celebration: {confetti: 'Confetti', streamers: 'Curling streamers', stars: 'Foil stars', hearts: 'Paper hearts', flowerpaper: 'Flower confetti', bubbles: 'Soap bubbles'},
    'Coast & cinema': {embers: 'Rising embers', foam: 'Sea foam flecks', dust: 'Projector dust', tickets: 'Ticket stubs', pixels: 'Arcade pixels'},
  },
  look: {
    '': {none: 'Off'},
    'Weather & daylight': {fog: 'Rolling fog', overcast: 'Rain haze', sunbeams: 'Sunbeams', storm: 'Storm clouds', shadows: 'Passing cloud shadows',
      breaking: 'Breaking sunshine', golden: 'Golden hour', blue: 'Blue hour', heat: 'Heat shimmer', seamist: 'Sea mist', whiteout: 'Whiteout'},
    'Night & celebration': {moonlight: 'Moonlight', lantern: 'Lantern glow', aurora: 'Aurora', starsky: 'Star field', meteors: 'Meteor shower', fireworks: 'Distant fireworks', candles: 'Candlelit dusk'},
    Themed: {copper: 'Copper mist', prism: 'Prism', caustics: 'Underwater caustics', projector: 'Projector beam', disco: 'Disco-ball sweep'},
  },
  finish: {
    '': {none: 'Off'},
    'Weathered glass': {dew: 'Morning dew', frost: 'Fern frost', misted: 'Misted edges', salt: 'Sea-salt rims', rime: 'Rime crystals', ice: 'Ice glaze', wet: 'Wet sheen'},
    Themed: {web: 'Cobweb corners', pollen: 'Pollen dusting', foam: 'Foam edge', gold: 'Gold leaf', foil: 'Iridescent foil'},
  },
  header: {
    '': {none: 'Off'},
    'Winter & lights': {festive: 'Festive lights', fairy: 'Fairy lights', icicles: 'Icicles', evergreen: 'Evergreen & baubles', evergreenlights: 'Evergreen & lights', candles: 'Candle lights'},
    'Garden & harvest': {blossoms: 'Blossom branches', daisies: 'Daisy chain', harvest: 'Harvest garland'},
    Celebration: {pennants: 'Pride bunting', lanterns: 'Paper lanterns', papel: 'Papel picado', crescent: 'Crescent & stars', diyas: 'Diya lamps', ribbons: 'Curled ribbons'},
    Themed: {bats: 'Roosting bats', pumpkins: 'Pumpkin lights', flags: 'Nautical signal flags', marquee: 'Marquee bulbs', pixelhearts: 'Pixel hearts'},
  },
};

function groupedOptions(groups: Record<string, Record<string, string>>): EffectOption[] {
  return Object.entries(groups).flatMap(([group, labels]) =>
    Object.entries(labels).map(([id, label]) => ({ id, label, group: group || undefined }))
  );
}

const singleGroups = {
  direction: {auto: 'Natural', left: 'Left', right: 'Right', variable: 'Variable'},
  strength: {auto: 'Natural', still: 'Still', light: 'Light air', breeze: 'Breeze', brisk: 'Brisk', strong: 'Strong', gale: 'Gale'},
  gusts: {steady: 'Steady', occasional: 'Occasional', frequent: 'Frequent'},
  surface: {none: 'Off', splash: 'Splashes', beads: 'Splashes & beads', runoff: 'Full runoff'},
  palette: paletteNames,
} as const;

export const effectOptions = {
  rain: groupedOptions(effectGroups.rain),
  material: groupedOptions(effectGroups.material),
  look: groupedOptions(effectGroups.look),
  finish: groupedOptions(effectGroups.finish),
  header: groupedOptions(effectGroups.header),
  direction: groupedOptions({ '': singleGroups.direction }),
  strength: groupedOptions({ '': singleGroups.strength }),
  gusts: groupedOptions({ '': singleGroups.gusts }),
  surface: groupedOptions({ '': singleGroups.surface }),
  palette: groupedOptions({ '': singleGroups.palette }),
};

const paletteEffects = {
  material: new Set(['petals','flowers','confetti','streamers','stars','hearts','flowerpaper','pixels','butterflies','tickets']),
  header: new Set(['festive','fairy','evergreen','evergreenlights','blossoms','daisies','pennants','lanterns','papel','ribbons','marquee','pixelhearts']),
  finish: new Set(['foil']),
};
export function hasPalette(channel: keyof typeof paletteEffects, kind: string) {
  return paletteEffects[channel].has(kind);
}

export type LayerField = keyof typeof clearLayers;
export type SeasonalLayers = Record<LayerField, string>;

export const layerFields = Object.keys(clearLayers) as LayerField[];
export const layerCatalogue: Record<LayerField, keyof typeof effectOptions> = {
  rain: 'rain', rain2: 'rain', material: 'material', second: 'material', look: 'look',
  header: 'header', finish: 'finish', direction: 'direction', strength: 'strength', gusts: 'gusts', surface: 'surface',
  materialPalette: 'palette', secondPalette: 'palette', finishPalette: 'palette', headerPalette: 'palette',
};

function preset(name: string, mix: Partial<SeasonalLayers>, group: string,
  amounts: { precipitation?: number; particles?: number } = {}) {
  return { name, group, mix: { ...clearLayers, ...mix }, ...defaultAmounts, ...amounts };
}
const weather = 'Weather', seasons = 'Seasons', celebrations = 'Celebrations', originals = 'Coast originals';
export const presets = {
  clear: preset('Clear', {}, ''),
  rain: preset('Lakeside rain', rainLayers, weather),
  sunshower: preset('Sunshower', {rain: 'drizzle', look: 'breaking', finish: 'wet'}, weather),
  firstfrost: preset('First frost', {rain: 'diamond', strength: 'still', finish: 'rime', look: 'blue'}, weather, {precipitation: 65}),
  blizzard: preset('Blizzard', {rain: 'snow', rain2: 'flakes', direction: 'left', strength: 'gale', gusts: 'frequent', look: 'whiteout'}, weather, {precipitation: 145}),
  seabreeze: preset('Sea breeze', {rain: 'spray', direction: 'right', strength: 'brisk', finish: 'salt', look: 'seamist', header: 'flags'}, weather),
  squall: preset('Coastal squall', {rain: 'hail', direction: 'right', strength: 'breeze', gusts: 'frequent', look: 'storm'}, weather, {precipitation: 125}),
  pass: preset('Mountain sleet', {rain: 'sleet', direction: 'left', strength: 'breeze', finish: 'frost', look: 'overcast'}, weather),
  mist: preset('Morning fog', {finish: 'dew', look: 'fog'}, weather),
  winter: preset('Winter', {rain: 'snow', look: 'moonlight'}, seasons),
  blossom: preset('Spring shower', {rain: 'drizzle', material: 'petals', look: 'overcast'}, seasons),
  meadow: preset('Meadow breeze', {direction: 'right', strength: 'breeze', material: 'seeds', look: 'sunbeams'}, seasons, {particles: 85}),
  garden: preset('Spring garden', {material: 'petals', second: 'butterflies', strength: 'light', header: 'daisies', look: 'shadows'}, seasons),
  midsummer: preset('Midsummer', {material: 'fireflies', look: 'lantern', header: 'fairy'}, seasons),
  aurora: preset('Northern lights', {rain: 'snow', look: 'aurora'}, seasons),
  evening: preset('Fireside evening', {strength: 'still', material: 'embers', look: 'lantern'}, seasons),
  christmas: preset('Christmas', {rain: 'snow', look: 'lantern', header: 'festive'}, celebrations),
  windows: preset('Christmas windows', {rain: 'flakes', header: 'evergreenlights', look: 'lantern', finish: 'frost'}, celebrations),
  halloween: preset('Halloween', {material: 'leaves', look: 'copper'}, celebrations),
  porch: preset('Halloween porch', {material: 'leaves', direction: 'variable', strength: 'light', look: 'shadows', finish: 'web', header: 'bats'}, celebrations),
  pride: preset('Pride', {material: 'confetti', look: 'prism', header: 'pennants'}, celebrations),
  parade: preset('Pride parade', {material: 'streamers', second: 'confetti', materialPalette: 'rainbow', secondPalette: 'rainbow', header: 'pennants', headerPalette: 'rainbow', look: 'prism'}, celebrations, {particles: 125}),
  valentine: preset('Valentine’s matinee', {material: 'hearts', header: 'marquee', headerPalette: 'rose', look: 'projector'}, celebrations),
  lunar: preset('Lunar New Year', {material: 'confetti', materialPalette: 'gold', look: 'lantern', header: 'lanterns', headerPalette: 'redgold'}, celebrations, {particles: 55}),
  diwali: preset('Diwali evening', {header: 'diyas', look: 'fireworks', material: 'dust'}, celebrations, {particles: 65}),
  eid: preset('Eid night', {look: 'starsky', header: 'crescent', strength: 'still'}, celebrations),
  muertos: preset('Día de Muertos', {look: 'candles', material: 'petals', materialPalette: 'marigold', header: 'papel'}, celebrations),
  newyear: preset('New Year’s Eve', {look: 'fireworks', material: 'stars', materialPalette: 'gold', second: 'streamers', secondPalette: 'cool'}, celebrations, {particles: 120}),
  premiere: preset('Film premiere', {look: 'projector', material: 'dust', header: 'marquee', headerPalette: 'gold'}, originals, {particles: 70}),
  ocean: preset('Deep ocean', {look: 'caustics', material: 'bubbles', finish: 'foam'}, originals),
  arcade: preset('Arcade night', {look: 'disco', material: 'pixels', header: 'pixelhearts'}, originals),
  bookshop: preset('Bookshop after hours', {look: 'candles', rain: 'drizzle', material: 'dust', header: 'fairy', finish: 'wet', strength: 'still'}, originals, {precipitation: 80, particles: 45}),
};

export type PresetId = keyof typeof presets;
export const presetIds = Object.keys(presets) as PresetId[];
export const presetOptions: EffectOption[] = presetIds.map(id => ({ id, label: presets[id].name, group: presets[id].group || undefined }));

// Only calendar-based themes participate in automatic scheduling. All presets are available to the mixer.
export const themeGroups = [seasons, celebrations].map(label => ({
  label, themes: presetOptions.filter(option => option.group === label),
}));
export const themeIds = themeGroups.flatMap(group => group.themes.map(theme => theme.id));
