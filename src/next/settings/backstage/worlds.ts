// What the list of worlds says, and what its search finds.
import type { WorldChoice } from '#lib/worlds/model.js';

/** How much of it is here. That is known once every title of it was looked up. */
export const hereOf = ({ titles, have, waits }: Pick<WorldChoice, 'titles' | 'have' | 'waits'>) => (have ? `${have} of ${titles} titles here` : waits ? 'Still being read' : `${titles} titles, none here`);
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** The ones with all of the words in their name. */
export const named = <T extends { name: string }>(worlds: T[], words: string): T[] => {
  const all = plain(words).split(/\s+/).filter(Boolean);
  return worlds.filter(({ name }) => all.every((word) => plain(name).includes(word)));
};
