// An audiobook, from the files a server has to what someone hears: one book, one line of time, one place in it. Pure, so both sides use it.

/** One file as the server tells of it. */
export type SoundFile = {
  id: string; title: string; path?: string; parent?: string; album?: string; authors: string[]; year?: number;
  disc?: number; number?: number; seconds: number; container?: string; identifier?: string; cover: boolean;
  chapters: Chapter[];
};
/** Where a part begins, in seconds. */
export type Chapter = { at: number; title: string };
/** A book out of its files, in the order to hear them. `key` tells it apart from the others on its server. */
export type Gathered = { key: string; title: string; authors: string[]; year?: number; seconds: number; identifier?: string; cover?: string; files: SoundFile[] };

/** What the page and the player know of one. */
export type AudiobookAnswer = {
  id: string; title: string; authors: string[]; year?: number; art?: string; seconds: number;
  /** The book it is, which has the page for both. */
  workId?: string;
  /** Where someone is, from its very beginning. */
  at: number; finished: boolean;
  /** Its files one after the other. `at` is where each begins in the whole book. */
  files: { at: number; seconds: number; url: string }[];
  chapters: Chapter[];
};

/** `CD 2`, `Disc 02` and the like: a folder that is only a part of the book it lies in. */
const PART = /^(?:cd|dis[ck]|part|deel|teil)[\s._-]*0*(\d{1,3})$/i;
const UNABRIDGED = /\s*[([]\s*(?:un)?abridged\s*[)\]]/gi;
const clean = (name: string) => name.replace(UNABRIDGED, '').replace(/\s+/g, ' ').trim();
const plain = (name: string) => clean(name).toLowerCase();
const inOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** The folder that holds the book, which part of it a file lies in, and the name of the file without its ending. */
function placeOf({ path, parent, id }: SoundFile): { folder: string; name?: string; disc?: number; stem: string } {
  const parts = path?.split(/[\\/]/).filter(Boolean) ?? [];
  if (parts.length < 2) return { folder: `parent:${parent ?? id}`, stem: '' };
  const stem = parts.pop()!.replace(/\.[^.]+$/, ''), disc = parts.length > 1 ? PART.exec(parts.at(-1)!)?.[1] : undefined;
  if (disc) parts.pop();
  return { folder: parts.join('/'), name: parts.at(-1), disc: disc ? Number(disc) : undefined, stem };
}
/** The name of a file without the number of the part it is: `Dune 01` and `Dune - Part 2` are both `Dune`. */
const unnumbered = (stem: string) => stem.replace(/[\s._-]*[([]?(?:(?:part|pt|cd|dis[ck])[\s._-]*)?\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?[)\]]?$/i, '').trim() || stem;

/** by hand: an hour in one file is a whole book sooner than a chapter */
const WHOLE = 3600;

/**
 * One folder is one book, whatever it is cut into. Two things can lie side by side in a folder and be different books: files that name
 * another album, and whole books in one file each that name none.
 */
export function gather(files: SoundFile[]): Gathered[] {
  const placed = files.filter(({ seconds }) => seconds > 0).map((file) => ({ file, place: placeOf(file) }));
  const loose = Map.groupBy(placed.filter(({ file }) => !file.album), ({ place }) => place.folder);
  const whole = new Set([...loose].filter(([, all]) => all.every(({ file, place }) => place.stem && (file.seconds >= WHOLE || /\.m4b$/i.test(file.path ?? '')))).map(([folder]) => folder));
  const books = Map.groupBy(placed, ({ file, place }) => `${place.folder}\n${file.album ? plain(file.album) : whole.has(place.folder) ? `file:${unnumbered(place.stem).toLowerCase()}` : ''}`);
  return [...books].map(([key, all]) => {
    all.sort((one, other) => (one.place.disc ?? one.file.disc ?? 0) - (other.place.disc ?? other.file.disc ?? 0) || (one.file.number ?? 0) - (other.file.number ?? 0)
      || inOrder.compare(one.place.stem || one.file.title, other.place.stem || other.file.title) || one.file.id.localeCompare(other.file.id));
    const list = all.map(({ file }) => file), { place, file } = all[0]!, said = <Key extends keyof SoundFile>(what: Key) => list.find((one) => one[what])?.[what];
    const title = clean(said('album') ?? '') || (list.length === 1 ? clean(file.title) : clean(place.name ?? '')) || clean(file.title) || 'Untitled';
    return {
      key, title: title.slice(0, 500), authors: (list.find(({ authors }) => authors.length)?.authors ?? []).slice(0, 20), year: said('year'), identifier: said('identifier'),
      seconds: list.reduce((sum, { seconds }) => sum + seconds, 0), cover: list.find(({ cover }) => cover)?.id, files: list,
    };
  });
}

type Heard = { title: string; seconds: number; chapters: Chapter[] };
/** The parts of the whole book: the chapters inside its files where they have any, and else its files. */
export function chaptersOf(files: Heard[]): Chapter[] {
  let start = 0;
  return files.flatMap(({ title, seconds, chapters }, i) => {
    const from = start, inside = chapters.filter(({ at }) => at >= 0 && at < seconds);
    start += seconds;
    return inside.length > 1 ? inside.map((one) => ({ at: from + one.at, title: one.title })) : [{ at: from, title: title || `Part ${i + 1}` }];
  });
}
/** Which file a second of the whole book is in, and how far into that. */
export function fileAt(files: { at: number; seconds: number }[], seconds: number): { file: number; into: number } {
  const file = Math.max(0, files.findLastIndex(({ at }) => at <= seconds));
  return { file, into: Math.max(0, seconds - (files[file]?.at ?? 0)) };
}
/** by hand: with this little left it is over, as most end with who read it and who made it */
export const ENDS = 30;
/** by hand: seconds into a chapter after which going back goes to its beginning, like every other player */
const AGAIN = 5;
/** The chapter before or after, from a place in it. */
export function chapterFrom(chapters: Chapter[], at: number, by: 1 | -1): number | undefined {
  const now = chapters.findLastIndex((one) => one.at <= at);
  return by === 1 ? chapters[now + 1]?.at : now >= 0 && at - chapters[now]!.at > AGAIN ? chapters[now]!.at : (chapters[now - 1] ?? chapters[now])?.at;
}

const bare = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[([].*?[)\]]/g, ' ').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^(?:the|a|an) /, '').trim();
/** Several writers in one text, each as `First Last`. A comma after one word turns a name round, and any other stands between two. */
const makers = (names: string[]) => names.flatMap((name) => name.split(/\s*(?:[;/&]| and )\s*/)).flatMap((name) => { const [last, ...rest] = name.trim().split(/\s*,\s*/); return rest.length === 1 && !last!.includes(' ') ? `${rest[0]} ${last}` : [last!, ...rest]; }).map(bare).filter(Boolean);
/** One name for the same writer: the last name and the first letter, as `J.R.R. Tolkien` and `John Ronald Reuel Tolkien` are one. */
const known = (name: string) => { const all = name.split(' '); return `${all[0]![0]} ${all.at(-1)}`; };
/** The same book, for certain enough to join them unasked: the same title and one of the same writers. A subtitle that only one has is not certain, because every part of a series can have the same first name. */
export function sameBook(one: { title: string; authors: string[] }, other: { title: string; authors: string[] }): boolean {
  const title = bare(clean(one.title));
  if (!title || title !== bare(clean(other.title))) return false;
  const theirs = new Set(makers(other.authors).map(known));
  return makers(one.authors).some((name) => theirs.has(known(name)));
}
