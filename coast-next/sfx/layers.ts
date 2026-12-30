import type { EffectInk } from '../../coastal';

/**
 * The system that is being tried: three layers by where something is, and the same six controls for all that is in them.
 * To try another split, move lines here. The page follows by itself.
 */
export type Values = {
  on: boolean;
  /** 0 to 100. */
  amount: number;
  colours: EffectInk[];
  /** -100 to 100, to the left below 0. */
  wind: number;
  timing: 'steady' | 'bursts';
  builds: boolean;
  reacts: boolean;
};
export type Control = Exclude<keyof Values, 'on'>;
export type ItemName = 'light' | 'fog' | 'clouds' | 'rain' | 'snow' | 'leaves' | 'confetti' | 'fireworks' | 'frost' | 'drops' | 'settled' | 'lights';
/** `has`: what it can be set to. The rest makes no sense for it, and is not shown. */
type Item = { id: ItemName; label: string; has: Control[]; usual?: Partial<Values> };

export const layers: { id: string; label: string; says: string; items: Item[] }[] = [
  { id: 'atmosphere', label: 'Atmosphere', says: 'Behind and around everything', items: [
    { id: 'light', label: 'Light', has: ['amount', 'colours', 'timing', 'reacts'], usual: { colours: ['orange', 'gold'] } },
    { id: 'fog', label: 'Fog', has: ['amount', 'colours', 'wind', 'reacts'], usual: { colours: ['silver'] } },
    { id: 'clouds', label: 'Clouds', has: ['amount', 'wind'] },
  ] },
  { id: 'particles', label: 'Particles', says: 'Moving through', items: [
    { id: 'rain', label: 'Rain', has: ['amount', 'wind', 'timing', 'builds'] },
    { id: 'snow', label: 'Snow', has: ['amount', 'wind', 'timing', 'builds', 'reacts'] },
    { id: 'leaves', label: 'Leaves', has: ['amount', 'colours', 'wind', 'timing', 'builds', 'reacts'], usual: { colours: ['orange', 'gold', 'red'], wind: 30 } },
    { id: 'confetti', label: 'Confetti', has: ['amount', 'colours', 'wind', 'timing', 'builds', 'reacts'], usual: { colours: ['gold', 'pink', 'blue', 'teal', 'violet'], timing: 'bursts' } },
    { id: 'fireworks', label: 'Fireworks', has: ['amount', 'colours', 'wind', 'timing', 'reacts'], usual: { colours: ['gold', 'silver', 'blue', 'red', 'violet'], timing: 'bursts' } },
  ] },
  { id: 'dressing', label: 'Dressing', says: 'On Coast itself', items: [
    { id: 'frost', label: 'Frost', has: ['amount', 'builds', 'reacts'] },
    { id: 'drops', label: 'Drops', has: ['amount', 'builds', 'reacts'] },
    { id: 'settled', label: 'Settled snow', has: ['amount', 'builds', 'reacts'] },
    { id: 'lights', label: 'Hanging lights', has: ['amount', 'colours', 'wind', 'timing', 'reacts'], usual: { colours: ['gold', 'red', 'green', 'blue'] } },
  ] },
];
export const items = layers.flatMap((layer) => layer.items);
export type All = Record<ItemName, Values>;

const plain: Values = { on: false, amount: 60, colours: ['silver'], wind: 0, timing: 'steady', builds: true, reacts: true };
export const usualOf = (id: ItemName): Values => ({ ...plain, ...items.find((item) => item.id === id)!.usual });

/** What an idea turns on, and where that differs from the usual. */
export const starts: Record<string, { label: string; on: Partial<Record<ItemName, Partial<Values>>> }> = {
  empty: { label: 'Nothing', on: {} },
  storm: { label: 'Storm', on: { light: { colours: ['blue'], timing: 'bursts', amount: 65 }, clouds: { amount: 70, wind: 40 }, rain: { amount: 90, wind: 60 } } },
  christmas: { label: 'Christmas', on: { light: { amount: 40 }, snow: { amount: 55 }, frost: { amount: 45 }, lights: {} } },
  newYear: { label: 'New Year', on: { light: { colours: ['violet', 'blue'], amount: 35 }, confetti: { amount: 45 }, fireworks: {} } },
  autumn: { label: 'Autumn', on: { light: { amount: 45 }, fog: { amount: 35 }, leaves: {} } },
};
export const startWith = (name: string): All => Object.fromEntries(items.map(({ id }) => { const set = starts[name]!.on[id]; return [id, { ...usualOf(id), ...set, on: !!set }]; })) as All;
