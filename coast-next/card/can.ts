// What someone may do with a title, as its menu has to know it. In Coast the server answers this from their group, their home and
// what is switched on (see people/access.ts). A menu never offers what would be refused.

export type Can = {
  /** Anything at all. Without it a card only opens: signed out, on someone else's profile or library, or behind a shared link. */
  use: boolean;
  play: boolean;
  /** Books and comics, in the reader. */
  read: boolean;
  /** Look for subtitles that are not there yet. */
  subtitles: boolean;
  checkIn: boolean;
  /** Reactions, recommending, and what friends did. */
  social: boolean;
  plan: boolean;
  /** A plan can be a party. */
  parties: boolean;
  /** Ask for a title. `left` is how many more this week, when that is counted. */
  request: boolean;
  left?: number;
  /** Say yes or no to what others asked for. */
  answer: boolean;
  /** Links that play without signing in. */
  links: boolean;
  /** The Admin part: feature, refresh, edit, taste score. */
  admin: boolean;
};

const member: Can = { use: true, play: true, read: true, subtitles: true, checkIn: true, social: true, plan: true, parties: true, request: true, left: 3, answer: false, links: true, admin: false };
/** Who the menu is tried as. The first is who it is for until someone says otherwise. */
export const roles = {
  member,
  admin: { ...member, left: undefined, answer: true, admin: true },
  /** Someone in a home who only has its library: what a home shares is theirs, the rest is not. */
  home: { ...member, subtitles: false, plan: false, parties: false, links: false },
  /** Only the library: nothing that asks the server for more. */
  library: { ...member, subtitles: false, plan: false, parties: false, links: false, request: false, left: undefined },
  /** Only looking. */
  guest: { ...member, use: false },
} satisfies Record<string, Can>;
export type Role = keyof typeof roles;
export const called: Record<Role, string> = { member: 'Member', admin: 'Admin', home: 'Home profile', library: 'Library only', guest: 'Only looking' };
