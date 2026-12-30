import type { EffectInk, IconName } from '../../coastal';

/**
 * The system that is being tried: three layers by where something is, and the same few controls for all that is in them.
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
type Item = { id: ItemName; label: string; icon: IconName; has: Control[]; usual?: Partial<Values> };

/**
 * Two ways to make it simpler that are being tried. Either one set to `false` brings back how it was, sidebar and all.
 * `oneWind`: one wind for everything, instead of one for each effect.
 * `leftBehind`: drops and settled snow are what rain and snow leave when they build up, instead of effects of their own.
 */
export const tried = { oneWind: true, leftBehind: true };

/** Always in this order, whatever is picked. */
const order: Control[] = ['amount', 'colours', 'wind', 'timing', 'builds', 'reacts'];
const all: { id: string; label: string; items: Item[] }[] = [
  { id: 'atmosphere', label: 'Atmosphere', items: [
    { id: 'light', label: 'Light', icon: 'sun', has: ['amount', 'colours', 'timing', 'reacts'], usual: { colours: ['orange', 'gold'] } },
    { id: 'fog', label: 'Fog', icon: 'fog', has: ['amount', 'colours', 'wind', 'reacts'], usual: { colours: ['silver'] } },
    { id: 'clouds', label: 'Clouds', icon: 'cloud', has: ['amount', 'wind'] },
  ] },
  { id: 'particles', label: 'Particles', items: [
    { id: 'rain', label: 'Rain', icon: 'rain', has: tried.leftBehind ? ['amount', 'wind', 'timing', 'builds', 'reacts'] : ['amount', 'wind', 'timing', 'builds'] },
    { id: 'snow', label: 'Snow', icon: 'snow', has: ['amount', 'wind', 'timing', 'builds', 'reacts'] },
    { id: 'leaves', label: 'Leaves', icon: 'leaf', has: ['amount', 'colours', 'wind', 'timing', 'builds', 'reacts'], usual: { colours: ['orange', 'gold', 'red'] } },
    { id: 'confetti', label: 'Confetti', icon: 'confetti', has: ['amount', 'colours', 'wind', 'timing', 'builds', 'reacts'], usual: { colours: ['gold', 'pink', 'blue', 'teal', 'violet'], timing: 'bursts' } },
    { id: 'fireworks', label: 'Fireworks', icon: 'fireworks', has: ['amount', 'colours', 'wind', 'timing', 'reacts'], usual: { colours: ['gold', 'silver', 'blue', 'red', 'violet'], timing: 'bursts' } },
  ] },
  { id: 'dressing', label: 'Dressing', items: [
    { id: 'frost', label: 'Frost', icon: 'snowflake', has: ['amount', 'builds', 'reacts'] },
    { id: 'drops', label: 'Drops', icon: 'rain', has: ['amount', 'builds', 'reacts'] },
    { id: 'settled', label: 'Settled', icon: 'snow', has: ['amount', 'builds', 'reacts'] },
    { id: 'lights', label: 'Lights', icon: 'bulb', has: ['amount', 'colours', 'wind', 'timing', 'reacts'], usual: { colours: ['gold', 'red', 'green', 'blue'] } },
  ] },
];
export const layers = all.map((layer) => ({ ...layer, items: layer.items.filter(({ id }) => !(tried.leftBehind && (id === 'drops' || id === 'settled'))).map((item) => ({ ...item, has: order.filter((what) => item.has.includes(what) && !(tried.oneWind && what === 'wind')) })) }));
export const items = all.flatMap((layer) => layer.items);
export type All = Record<ItemName, Values>;

const plain: Values = { on: false, amount: 60, colours: ['silver'], wind: 0, timing: 'steady', builds: true, reacts: true };
export const usualOf = (id: ItemName): Values => ({ ...plain, ...items.find((item) => item.id === id)!.usual });

/** What an idea turns on, and where that differs from the usual. */
type Start = { label: string; wind: number; on: Partial<Record<ItemName, Partial<Values>>> };
export const starts: Record<string, Start> = {
  empty: { label: 'Nothing', wind: 0, on: {} },
  storm: { label: 'Storm', wind: 50, on: { light: { colours: ['blue'], timing: 'bursts', amount: 65 }, clouds: { amount: 70 }, rain: { amount: 90 } } },
  christmas: { label: 'Christmas', wind: 0, on: { light: { amount: 45 }, snow: { amount: 55 }, frost: { amount: 45 }, lights: {} } },
  newYear: { label: 'New Year', wind: 0, on: { light: { colours: ['violet', 'blue'], amount: 40 }, confetti: { amount: 45 }, fireworks: {} } },
  autumn: { label: 'Autumn', wind: 30, on: { light: { amount: 40 }, fog: { amount: 25 }, leaves: {} } },
};
export const startWith = (name: string): All => Object.fromEntries(items.map(({ id }) => { const { on, wind } = starts[name]!, set = on[id]; return [id, { ...usualOf(id), wind, ...set, on: !!set }]; })) as All;

/** What is really drawn: with one wind, and with what rain and snow leave behind. */
export function drawn(set: All, wind: number): All {
  const now = Object.fromEntries(Object.entries(set).map(([id, one]) => [id, tried.oneWind ? { ...one, wind } : one])) as All;
  if (!tried.leftBehind) return now;
  // Nothing falls at 0, and what lies stays.
  const left = ({ on, amount, builds, reacts }: Values): Values => ({ ...plain, on: on && builds, amount: Math.max(45, amount), builds: true, reacts });
  return { ...now, drops: left(now.rain), settled: left(now.snow) };
}
