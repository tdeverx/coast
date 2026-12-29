import type { NoteAction } from './note';

/** Someone or something a sentence is about. */
export type Mentioned = { name: string; art?: string; /** A person, with their face. */ someone?: boolean; /** Opens who or what it is. */ open?: () => void };
/** One sentence, in the words and the names it is made of, and what can be done about it. */
export type Told = { id: string; words: (string | Mentioned)[]; actions?: NoteAction[] };
/** A sentence as it is read. */
export const spoken = ({ words }: Pick<Told, 'words'>) => words.map((word) => (typeof word === 'string' ? word : word.name)).join('');
