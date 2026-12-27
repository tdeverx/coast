// What the page of a title says about friends. The server only hands over what each of them shares. Nothing is asked from here, and nothing is a look.
import type { Face } from 'coastal';
import type { WorkSocial } from '#lib/ui/social-enrichment.js';

export type Said = { id: string; says: string; face: Face };
/** One line for each friend who has seen it or gave it stars. `quiet`: you still have to see it, so nobody's stars colour it for you. */
export function friendsOf(of: WorkSocial | undefined, quiet: boolean): Said[] {
  return (of?.friends ?? []).flatMap(({ username, avatar, rating, watched }) => {
    if (!watched && !rating) return [];
    return [{
      id: username, face: { name: username, art: avatar ?? undefined },
      says: rating && !quiet ? `${username} gave it ${rating}` : `${username} has seen it`,
    }];
  });
}
