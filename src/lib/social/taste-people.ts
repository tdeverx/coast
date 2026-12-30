import type { TasteFeature } from './taste-profile';
import type { Trait } from './taste-said';
import type { TasteV2Features } from './taste-v2';

export type PersonTrait = `person:${string}`;
export const isPerson = (trait: string): trait is PersonTrait =>
  /^person:[1-9]\d*$/.test(trait) && Number.isSafeInteger(Number(trait.slice(7)));
export const personKey = (id: number): PersonTrait => `person:${id}`;

/** Only used for a prediction. Billing is zero-based. The first three
 * have a full part, then the pull falls with rank. For a series use the
 * fraction of episodes instead. An unmeasured role still has some pull. */
export function castPull({order, episodes, totalEpisodes}: TasteFeature) {
  if (episodes && totalEpisodes && episodes > 0 && episodes <= totalEpisodes) {
    return Math.max(.1, episodes / totalEpisodes);
  }
  if (order != null && Number.isSafeInteger(order) && order >= 0) {
    return Math.max(.1, Math.min(1, 3 / (order + 1)));
  }
  return .1;
}

/** A person who also directed or created this title has a single, full part. */
export function screenRoles(features: TasteV2Features, names?: Map<Trait, string>) {
  const roles = new Map<Trait, number>();
  for (const kind of ['creators', 'directors', 'cast'] as const) {
    for (const credit of features[kind] ?? []) {
      if (!credit.id.startsWith('tmdb:')) continue;
      const trait = 'person:' + credit.id.slice(5);
      if (!isPerson(trait) || roles.has(trait)) continue;
      roles.set(trait, kind === 'cast' ? castPull(credit) : 1);
      names?.set(trait, credit.name);
    }
  }
  return roles;
}

/** Only a major role can make an exception to a broader preference. */
export const majorRole = (roles: ReadonlyMap<Trait, number> | undefined, trait: Trait) =>
  (roles?.get(trait) ?? 1) > .5;
