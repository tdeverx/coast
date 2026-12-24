import type { NoteContent } from '../../coastal';
import { from } from '../for-you/media';
const pictures = import.meta.glob('../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const all: [string, string, string?, string?][] = [['Joss', 'Watching Night Ferry', 'info', 'night-ferry'], ['Mira', 'Watching Saltglass', 'info', 'saltglass'], ['Theo', 'Watching Winterkeep', 'success', 'winterkeep'], ['Devi', 'Online', 'success'], ['Wren', 'Online', 'success'], ['Ana', 'Away', 'warning'], ['Bea', 'Busy', 'danger'], ['Rowan', 'Here yesterday']];
export const friends = all.map(([name, line, tone, film]): NoteContent => ({ id: name.toLowerCase(), title: name, line, art: film && from(0).find(({ id }) => id === film)?.wide, faces: [{ name, art: pictures[`../notes/faces/${name.toLowerCase()}.svg`]!, status: tone && { label: line, tone } } as never], open: () => {} }));
