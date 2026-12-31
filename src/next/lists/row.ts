// The lists someone made as a row of piles, with the way to a new one. It is on their profile. No looks in here.
import type { Spec } from '../page/sheet';
import { picturesOf } from '../pictures';
import type { Lists } from './all.svelte';
import { making } from './making.svelte';
import { factsOf } from './words';

/** by hand: how many covers a pile shows */
const COVERS = 4;
export const listsRow = (lists: Lists): Spec[] => (lists.all ? [{
  key: 'lists', as: 'decks', name: 'Lists',
  decks: lists.all.map(({ id, name, many, seen, ids }) => ({
    id, name, line: factsOf(many, seen).join(', '), href: `/lists?view=${id}`,
    arts: lists.cards.of(ids.slice(0, COVERS)).flatMap((item) => picturesOf(item, false).slice(0, 1)),
  })),
  add: { icon: 'plus', label: 'New list', disabled: making.on, onclick: () => making.begin() },
  none: { title: 'No lists yet', line: 'Put titles together under a name of your own: from A to Z, or ranked.' },
  ask: () => lists.cards.want(lists.all!.flatMap(({ ids }) => ids.slice(0, COVERS))),
}] : []);
