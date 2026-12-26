// A picture that suits each theme.
import { from } from '../for-you/media';
import snow from '../materials/art/snow.webp?url';

const all = Object.fromEntries(from(0).map((one) => [one.id, one]));
const goes: Record<string, string> = { coast: 'saltglass', midnight: 'night-ferry', lagoon: 'winterkeep', sunset: 'amber-route', fog: 'understory', slate: 'emberline' };
export const wideOf = (id: string) => (id === 'shell' ? snow : all[goes[id] ?? 'paper-astronomers']!.wide);
export const tallOf = (id: string) => (id === 'shell' ? snow : all[goes[id] ?? 'paper-astronomers']!.tall);
export const sharedTall = all['glasshouse-nine']!.tall;
