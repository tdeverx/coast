import type { Snippet } from 'svelte';
import type { IconName } from './Icon.svelte';

/** Someone, or something, with a picture. Without one the first letter of the name stands there. `status` is how they are, as the dot on their picture: a screen reader hears its label. `pinned` is whether they are kept at the top, for whoever can be: a pin across from the dot. */
export type Face = { name: string; art?: string; status?: { label: string; tone?: 'success' | 'warning' | 'danger' | 'info' }; pinned?: boolean };
/** Someone who did something, in a line of small text. `href`: where they are. `did`: what it was. */
export type By = Face & { href?: string; did?: string };
/** One thing you can do about it, right where it is said. */
export type NoteAction = {
  text: string;
  /** Stands in for the text, which a screen reader still reads out. */
  icon?: IconName;
  /** What it does, as the colour it is tinted in: `success` says yes or starts what the note offers, `danger` says no, leaves, or takes something away. Without one it is plain, for all that does neither, like Undo or Try again. */
  tone?: 'success' | 'danger';
  /** Only for as long as the note is there, like Undo: with an `icon`, a tint in the button runs out until the note goes. */
  runs?: boolean;
  run: () => void;
};
/**
 * One thing an app tells you. The same note is the toast, the caption, the row in the hub and the line in a timeline,
 * so it only says what there is to say, never how it is shown. Everything but the title is up to the kind of note,
 * and a kind that needs more than this brings its own content along.
 * To change what it says, hand over a new one with the same `id`.
 */
export type NoteContent = {
  id: string;
  title: string;
  line?: string;
  /** It is on its way: empty shapes stand where its words will. Its title is what a screen reader says meanwhile. Hand over the real one with the same `id`. */
  loading?: boolean;
  /** Who it is about. They stand in front, the first three of them, or six when it is `big`. */
  faces?: Face[];
  /** What it is about. It stands in front when there is nobody to show. */
  art?: string;
  /** Part of what someone is doing now or said yes to: in `Rows` it is two rows high, with its picture in full and up to six faces in a line. `tall` is three rows high, for what they are in right now. `false` for one that may become it, so that it grows into it. */
  big?: boolean | 'tall';
  /** For when there is neither. */
  icon?: IconName;
  /** How it went, as the colour of the icon. Say it in the words too. */
  tone?: 'success' | 'warning' | 'info' | 'danger';
  /** How far along it is, from 0 to 1. */
  done?: number;
  /** Seconds until it is too late. The app counts, this only shows it. */
  left?: number;
  /** Anything this kind has that others do not, made of pieces. It stands on the words, and what shows the note grows for it. */
  own?: Snippet;
  /** What kind of thing it is about, like a film or a game, as a quiet icon at the end. It steps aside for `actions`. */
  sign?: IconName;
  /** Two at most, the yes first. */
  actions?: NoteAction[];
  /** How many new things are in it, for one that leads to more. */
  news?: number;
  /** Where pressing it takes you. */
  open?: () => void;
  /** Seconds it is said for. Without it, it stays until someone deals with it. */
  stays?: number;
  /** When it goes by itself, for a row the app takes out. What says it for as long as `stays` fills this in. */
  ends?: Ends;
};
/** `at` is on the clock of `performance.now()`, and never comes (`Infinity`) while someone holds it. `over` is all the time it had. Both in milliseconds. */
export type Ends = { at: number; over: number };
/** How much of its time is left, from 1 to 0. */
export const leftOf = ({ at, over }: Ends, now = performance.now()) => Math.min(1, Math.max(0, (at - now) / over));

/** The same words said again are the same thing. New words are a new thing to say. */
export const saying = (note: NoteContent) => `${note.id}: ${note.title}`;
/** Something that is still going on: it counts down, or it is on its way. */
export const live = (note: NoteContent) => note.left !== undefined || note.done !== undefined;
/** 252 seconds are 4:12, and 5127 are 1:25:27. */
export const clock = (seconds: number) => {
  const two = (part: number) => String(Math.floor(part)).padStart(2, '0'), hours = Math.floor(seconds / 3600);
  return hours ? `${hours}:${two((seconds % 3600) / 60)}:${two(seconds % 60)}` : `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
};
/** All someone can read or press on it. Something else there is another thing to read, so what shows it swaps. */
export const reads = ({ title, line, loading, news, actions = [] }: NoteContent) => [title, loading, line, news, ...actions.map(({ text }) => text)].join('\n');

/** What a screen reader says for all of it, when it is pressed as a whole. */
export const called = ({ title, line, news, faces = [] }: NoteContent) => [title, line, ...faces.map(({ status }) => status?.label !== line && status?.label), news && `${news} new`].filter(Boolean).join(', ');

/** One line in `Rows`. `here`: it stands on its own and is not part of its neighbour. `open`: there is room for it. */
export type Row = { note: NoteContent; here: boolean; open: boolean; fresh?: boolean };
/** The rows once there are other notes to show: new ones still to come loose, and those that are gone still where they stood, on their way out. */
export function rowsAfter(rows: Row[], notes: NoteContent[]): Row[] {
  const next: Row[] = notes.map((note) => {
    const old = rows.find((row) => row.note.id === note.id);
    return old ? { ...old, note, ...(!old.fresh && { here: true, open: true }) } : { note, here: false, open: false, fresh: true };
  });
  rows.forEach((row, i) => {
    if (notes.some(({ id }) => id === row.note.id)) return;
    const before = next.findIndex(({ note }) => note.id === rows[i - 1]?.note.id);
    next.splice(before + 1, 0, { ...row, here: false, fresh: false });
  });
  return next;
}
