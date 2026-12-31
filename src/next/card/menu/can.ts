// What someone may do with a title, as its menu has to know it. The server decides; this reads what it said when the page loaded,
// so that a menu never offers what would be refused.
import { mayTitles, type AdminAreas } from '#lib/auth/admin-areas.js';
import type { HomeParts } from '#lib/features.js';

export type Can = {
  /** Anything at all. Without it a card only opens: signed out, or on a profile that is only looked at. */
  use: boolean;
  /** Everything an account of its own has, such as saying it was seen. A profile that only gets what its home allows has playing, asking, the four after this and `suggest`, each as its home says. */
  all: boolean;
  /** Keep it for later, and pin it. */
  keep: boolean;
  rate: boolean;
  /** Put it on a list. */
  lists: boolean;
  trailers: boolean;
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
  /** Say that something is wrong with it. A profile in someone's home tells whoever runs that. */
  report: boolean;
  /** Links that play without signing in. */
  links: boolean;
  /** Coast suggests things to them, so they can say what they want less of. */
  suggest: boolean;
  /** The Admin part: feature, refresh, edit, taste score. */
  admin: boolean;
  /** Change its name, artwork and the rest for everyone. */
  titles: boolean;
};

/** What the page knows about whoever is signed in. */
export type Signed = {
  user?: { role?: string; owner?: boolean; areas?: AdminAreas; access?: { libraryOnly?: boolean } | null } | null;
  capabilities?: Partial<Record<'playback' | 'social' | 'presence' | 'requests' | 'personalisation', boolean>>;
  /** There is a server they can ask for titles. Not known counts as yes. */
  asks?: boolean;
  experiments?: { planning?: boolean } | null;
  experimentalParties?: boolean;
  playbackSharing?: boolean;
  /** What the home of a profile gives it. Nothing here for an account of its own. */
  homeParts?: HomeParts | null;
};

/** As the classic menu decides it: what is switched off for everyone or for this person is not there. */
export function canOf({ user, capabilities, asks, experiments, experimentalParties, playbackSharing, homeParts }: Signed, looking = false): Can {
  const use = !!user && !looking, on = (what: 'playback' | 'social' | 'presence' | 'requests') => use && capabilities?.[what] !== false;
  const plan = use && !!experiments?.planning, all = use && !user?.access?.libraryOnly, part = (which: keyof HomeParts) => all || use && !!homeParts?.[which];
  return {
    use, all, keep: part('later'), rate: part('ratings'), lists: part('lists'), trailers: part('trailers'), play: on('playback'), subtitles: on('playback') && !user?.access?.libraryOnly, checkIn: on('presence'), social: on('social'),
    plan, parties: plan && !!experimentalParties, request: on('requests') && asks !== false, report: all, links: use && !!playbackSharing, suggest: part('taste') && capabilities?.personalisation === true, admin: use && user?.role === 'admin', titles: use && mayTitles(user),
  };
}
