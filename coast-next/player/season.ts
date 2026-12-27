import { from } from '../for-you/media';
import { episode, type Among } from './playback.svelte';

const titles = from(0), wide = (id: string) => titles.find((one) => one.id === id)!.wide;
/** A made-up season to go through. */
export const season: Among = { title: 'Season 2', list: [['Low Water', 'kestrel-station', 47], ['The Long Tide', 'hollow-tide', 48], ['Signal Lamp', 'saltglass', 46], ['What the Gulls Know', 'understory', 48], ['Harbour Day', 'amber-route', 52]]
  .map(([name, still, minutes], at) => episode({ id: `kestrel-${at + 1}`, name: String(name), series: 'Kestrel Station', season: 'Season 2', at, art: wide(String(still)), minutes: Number(minutes) })) };
