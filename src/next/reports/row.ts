import type { NoteContent } from 'coastal';
import type { ReportEntry } from '#lib/reports/model.js';
import { shownOf } from '../titles';
import { rowOf } from './words';

/** One problem as a row, with everyone it bothers. */
export function reportRow(one: ReportEntry, open: () => void): NoteContent {
  const { name, wide } = shownOf(one.item);
  return { id: one.id, title: name, line: rowOf(one), art: wide || undefined, faces: one.people.map(({ name, avatar }) => ({ name, art: avatar ?? undefined })), open };
}
