import type { Held } from 'coastal';
/** The way back to where someone is, once they look somewhere else. Every page that has a bar has it, at the same place in it. */
export const wayBack = (away: boolean, onclick: () => void): NonNullable<Held['pages']>[number] => ({ id: 'back', icon: 'history', label: 'Back to where you are', disabled: !away, onclick });
