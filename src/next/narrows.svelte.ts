// Where a page keeps what someone set, and how the button beside the menu gets it. No looks in here.
import type { Narrow } from './narrow';
import { useBar } from './search/bar.svelte';

/** What someone set on a page stays for the visit, so going back finds it as it was. */
const visits = new Map<string, Kept<Record<string, string>>>();
class Kept<Said extends Record<string, string>> {
  said = $state.raw() as Said;
  constructor(readonly plain: Said) { this.said = plain; }
  set = <Key extends keyof Said>(key: Key) => (value: string) => { this.said = { ...this.said, [key]: value }; };
  clear = () => { this.said = this.plain; };
}
export function keptOn<Said extends Record<string, string>>(page: string, who: string, plain: Said): Kept<Said> {
  const key = `${who} ${page}`, had = visits.get(key) as unknown as Kept<Said> | undefined;
  if (had) return had;
  const mine = new Kept(plain);
  visits.set(key, mine as unknown as Kept<Record<string, string>>);
  return mine;
}

/** The page that said it last. */
let holder: object | undefined;
/**
 * The button beside the menu has what this page can be set to, for as long as the page is there. The page says it, and the button never asks
 * the page: what asks keeps hold of it, and then a whole library stayed in memory after someone had left it.
 */
export function narrows(what: () => Narrow | undefined) {
  const bar = useBar(), mine = {};
  $effect(() => { holder = mine; bar.narrow = what(); });
  $effect(() => () => { if (holder === mine) { holder = undefined; bar.narrow = undefined; } });
}
