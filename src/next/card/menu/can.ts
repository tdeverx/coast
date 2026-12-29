// What someone may do with a title, as its menu has to know it. The server decides; this reads what it said when the page loaded,
// so that a menu never offers what would be refused.

export type Can = {
  /** Anything at all. Without it a card only opens: signed out, or on a profile that is only looked at. */
  use: boolean;
  /** More than playing and asking: keeping it, rating it, saying it was seen, putting it on a list, its trailers and what else is known of it. Not for a profile that only gets what its home allows. */
  all: boolean;
  play: boolean;
  /** Look for subtitles that are not there yet. */
  subtitles: boolean;
  checkIn: boolean;
  /** Reactions, recommending, and what friends did. */
  social: boolean;
  plan: boolean;
  /** A plan can be a party. */
  parties: boolean;
  /** Ask for a title. Whether this one can be asked for, and how many more this week, comes with the title. */
  request: boolean;
  /** Links that play without signing in. */
  links: boolean;
  /** The Admin part: feature, refresh, edit, taste score. */
  admin: boolean;
};

/** What the page knows about whoever is signed in. */
export type Signed = {
  user?: { role?: string; access?: { libraryOnly?: boolean } | null } | null;
  capabilities?: Partial<Record<'playback' | 'social' | 'presence' | 'requests', boolean>>;
  experiments?: { planning?: boolean } | null;
  experimentalParties?: boolean;
  playbackSharing?: boolean;
};

/** As the classic menu decides it: what is switched off for everyone or for this person is not there. */
export function canOf({ user, capabilities, experiments, experimentalParties, playbackSharing }: Signed, looking = false): Can {
  const use = !!user && !looking, on = (what: 'playback' | 'social' | 'presence' | 'requests') => use && capabilities?.[what] !== false;
  const plan = use && !!experiments?.planning;
  return {
    use, all: use && !user?.access?.libraryOnly, play: on('playback'), subtitles: on('playback') && !user?.access?.libraryOnly, checkIn: on('presence'), social: on('social'),
    plan, parties: plan && !!experimentalParties, request: on('requests'), links: use && !!playbackSharing, admin: use && user?.role === 'admin',
  };
}
