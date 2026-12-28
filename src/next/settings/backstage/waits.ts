// What waits for an admin, cut to the first few. The rest is behind one row.
import type { NoteContent } from 'coastal';

/** More than this and the rest waits behind one row. */
export const most = 3;
/** The first few of them, and how many more there are of `total`. With `all` everything that is known here. */
export function capped(notes: NoteContent[], total: number, all: boolean, open: () => void): NoteContent[] {
  const shown = all ? notes : notes.slice(0, most), rest = total - shown.length;
  return rest > 0 ? [...shown, { id: 'more', icon: 'more', title: 'The rest', line: `${rest} more waiting`, open }] : shown;
}
