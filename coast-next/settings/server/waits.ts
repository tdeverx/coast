// What waits for an admin, as notes. The sidebar's rows, Backstage in the sidebar and the full pages all say the same ones, so an answer given in one place counts in all.
import type { Face, NoteContent } from '../../../coastal';
import { mayChange, rightOf, says } from '../../people/access';
import type { Asked, People } from '../../people/people.svelte';
import type { Running } from '../running.svelte';

/** More than this and the rest waits behind one row. */
const most = 3;
const faceOf = (people: People, id: string): Face => { const one = people.one(id)!; return { name: one.name, art: one.face! }; };

/** The first few, and how many more there are. */
export const capped = (notes: NoteContent[], all: boolean, rest: Pick<NoteContent, 'icon' | 'title' | 'open'>): NoteContent[] =>
  all || notes.length <= most ? notes : [...notes.slice(0, most), { id: 'more', ...rest, line: `${notes.length - most} more waiting` }];

export const requests = (running: Running, may = true): NoteContent[] => running.pending.map((ask) => {
  const { id, title: { name, wide }, said, ends } = ask, who = faceOf(running.people, ask.who);
  return { id: `ask-${id}`, title: name, line: said ?? `${who.name} asked for it`, art: wide, faces: [who], ends, actions: !may ? undefined : said
    ? [{ text: 'Undo', icon: 'undo', runs: true, run: () => running.answer(ask) }]
    : [{ text: `Approve ${name}`, icon: 'check', tone: 'success', run: () => running.answer(ask, 'Approved') }, { text: `Decline ${name}`, icon: 'close', tone: 'danger', run: () => running.answer(ask, 'Declined') }] };
});

export const wish = ({ right, value }: Asked) => `${rightOf(right).label}: ${says(rightOf(right), value)}`;
/** What people ask to be allowed. `look` opens one, for another answer than yes or no. */
export const access = (people: People, look?: (ask: Asked) => void): NoteContent[] => people.asked.map((ask) => {
  const who = faceOf(people, ask.who), may = mayChange(people.me, people.one(ask.who)!);
  return { id: `access-${ask.id}`, title: wish(ask), line: `${who.name}, ${ask.why.replace(/^./, (first) => first.toLowerCase())}`, faces: [who], open: may && look ? () => look(ask) : undefined,
    actions: may ? [{ text: `Yes, ${wish(ask)}`, icon: 'check', tone: 'success', run: () => people.settle(ask, { value: ask.value, until: '' }) }, { text: `No, ${wish(ask)}`, icon: 'close', tone: 'danger', run: () => people.settle(ask) }] : undefined };
});

/** What someone asked for and never watched, before it goes. Only whoever looks sees their own. */
export const unwatched = (running: Running): NoteContent[] => running.unsure.map(({ id, title: { name, wide }, days }) => ({ id: `unwatched-${id}`, title: 'Still want to watch it?', line: `${name} goes in ${days} days`, art: wide,
  actions: [{ text: `Keep ${name}`, icon: 'check', tone: 'success', run: () => running.queue.settle(id) }, { text: `Let ${name} go`, icon: 'close', tone: 'danger', run: () => running.queue.settle(id) }] }));

/** What went wrong, and what can be done about it. */
export const trouble = (running: Running): NoteContent[] => [
  ...(running.down ? [{ id: 'down', icon: 'warning', tone: 'warning', title: 'Jellyfin', line: 'Stopped answering' } satisfies NoteContent] : []),
  ...running.failed.map((one): NoteContent => ({ id: `failed-${one.id}`, icon: 'warning', tone: 'warning', title: one.what, line: `Did not reach ${one.on}`,
    actions: [{ text: `Try again, ${one.what}`, icon: 'retry', run: () => running.drop(one.id) }, { text: `Let it go, ${one.what}`, icon: 'close', tone: 'danger', run: () => running.drop(one.id) }] })),
];
