// The words for what only this page knows: what you just did, what did not work, and whether Coast answers.
import type { Words } from './kinds';

const did = {
  saved: { icon: 'bookmark', title: 'Saved for later' },
  kept: { icon: 'check', tone: 'success', title: 'Changes saved' },
  copied: { icon: 'link', title: 'Link copied' },
} satisfies Record<string, Words>;
export type Did = keyof typeof did;
/** With its title and picture, when it is about one. */
export const didOf = (what: Did, { title, art }: { title?: string; art?: string } = {}): Words => ({ ...did[what], line: title, art });

export const noteWords = {
  failed: (what: string, why?: string): Words => ({ icon: 'warning', tone: 'danger', title: `${what} didn’t ${/^\w+ing$/.test(what) ? 'work' : 'save'}`, line: why }),
  offline: { icon: 'warning', tone: 'danger', title: 'Coast can’t be reached', line: 'Check your connection' },
  back: { icon: 'check', tone: 'success', title: 'You’re back' },
  signedOut: { icon: 'key', title: 'You’ve been signed out', line: 'This page stays as it is' },
  newer: { icon: 'sparkle', title: 'There is a newer Coast', line: 'Reload to get it' },
  undone: { icon: 'check', title: 'Put back' },
} satisfies Record<string, Words | ((...said: string[]) => Words)>;
