// What Coast does by itself, as the sidebar says it.
import type { IconName, NoteContent } from 'coastal';
import type { RunningView } from '#lib/server/automations/running.server.js';
import { endsAlone, lasting, lately, many, time } from '../../when';

const minutes = (from: string, to: string) => Math.max(0, Math.floor((Date.parse(to) - Date.parse(from)) / 60_000));

/** What failed first, then what goes on: for how long, and how far it is. */
export const rowsOf = ({ failed, going, now }: RunningView, open: (id: string) => void): NoteContent[] => [
  ...failed.map(({ id, name, icon, line, at }): NoteContent => ({ id: `failed:${id}`, icon: icon as IconName, tone: 'danger', title: name, line: [(lately(at, new Date(now)) === 'today' ? `Failed at ${time(at)}` : `Failed ${lately(at, new Date(now))}`), line.replace(/\.$/, '')].filter(Boolean).join(': '), open: () => open(id) })),
  ...going.map(({ id, name, icon, since, done, of, line, accounts }): NoteContent => {
    const been = minutes(since, now), count = (many: number) => many.toLocaleString('en-GB'), far = done && of ? `${count(done)} of ${count(of)}` : line?.replaceAll(' · ', ', ') ?? (done && `${count(done)} done`);
    return { id, icon: icon as IconName, title: name, done: of ? Math.min(1, (done ?? 0) / of) : undefined, line: [been ? lasting(been) : 'Just started', far, accounts && many(accounts, 'account')].filter(Boolean).join(', '), open: () => open(id) };
  }),
];
/** When something comes: `In 12m`, and past the hour the time itself. */
export function comes(at: string, now: string) { const left = minutes(now, at); return left < 1 ? 'Any moment' : left < 60 ? `In ${lasting(left)}` : endsAlone(left, new Date(now)); }
