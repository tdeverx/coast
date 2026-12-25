// The looks to pick from, and made-up titles of every kind to see them on.
import { shows, type CardBadge, type Corners, type Face, type LookName } from '../../coastal';
import { from } from '../for-you/media';
import { people } from '../hub/people';

export const looks: { id: LookName; name: string; line: string; pick: string }[] = [
  { id: 'track', name: 'Border that fills', line: 'Main’s inner border, always white when you point at it. The same line shows how far you got. Halfway is half the way round, finished is all of it.', pick: 'The whole line goes heavy, the picture dims and gets a tick.' },
  { id: 'edge', name: 'Main’s border', line: 'As it is on main: a thin line in the light of the picture that gets twice as thick and brighter while the middle dims. On a dark picture it stays faint.', pick: 'A solid white line, like main’s own.' },
  { id: 'frame', name: 'Loose frame', line: 'The picture lets go of its edge and leaves a gap, like a ring round a story. The ring fills as you go.', pick: 'The ring stays, with a tick.' },
  { id: 'glass', name: 'Under glass', line: 'Nothing at rest. Point at it and a sheet of clear glass comes over the picture.', pick: 'The glass frosts over and gets a tick.' },
  { id: 'foot', name: 'Name inside', line: 'Every shape carries its own name, so nothing hangs under it. The second line comes up when you point at it.', pick: 'The foot turns white.' },
  { id: 'spot', name: 'Spotlight', line: 'No lines at all. The one you point at stays as it is and the rest of the row steps back.', pick: 'What you pick stays bright, the rest goes dark.' },
  { id: 'plate', name: 'Plate', line: 'Picture and name stand on one plate, so every shape has the same edge round it.', pick: 'The whole plate turns white.' },
  { id: 'cut', name: 'Bite', line: 'What it has to say stands in a bite out of the corner, the way a status does on a face.', pick: 'The bite holds a circle you tick.' },
  { id: 'lift', name: 'v0.1', line: 'What is built now, to compare with. It lifts and gets a little lighter.', pick: 'A tick as a badge.' },
];

const [salt, ferry, amber, under, motel, kestrel, tide, ember, paper, glass, sun, winter] = from(0);
const who = (...ids: string[]): Face[] => ids.map((id) => people.find((one) => one.id === id)!).map(({ name, face }) => ({ name, art: face }));
const face = (id: string) => who(id)[0]!.art;

export type Shape = 'poster' | 'wide' | 'square' | 'circle';
export type Made = { id: string; name: string; art?: string; shape: Shape; kind: string; line?: string; done?: number; badges?: CardBadge[]; about?: string };
const left = (done: number, label: string): CardBadge => ({ id: 'left', done, label, bare: 'tight' });
const stars = (label: string): CardBadge => ({ id: 'rating', icon: 'star', on: true, label });
const finished = (label: string): CardBadge => ({ id: 'done', icon: 'checkCircle', label, bare: 'tight' });

/** One of each, the way a home page mixes them. */
export const mixed: Made[] = [
  { id: 'ferry', name: ferry!.name, art: ferry!.tall, shape: 'poster', kind: 'Film', line: '2025', done: 0.62, badges: [left(0.62, '38 min')] },
  { id: 'motel', name: motel!.name, art: motel!.wide, shape: 'wide', kind: 'Episode', line: 'Season 2, episode 4', done: 0.3, badges: [left(0.3, '34 min')] },
  { id: 'june', name: 'June', art: face('june'), shape: 'circle', kind: 'Person', line: 'Watching Low Sun', done: 0.45, badges: [left(0.45, 'Halfway')] },
  { id: 'harbour', name: 'Slow Harbour', art: tide!.wide, shape: 'square', kind: 'Album', line: 'June Alder', badges: [stars('4.5')] },
  { id: 'glass', name: glass!.name, art: glass!.tall, shape: 'poster', kind: 'Book', line: 'Ada Finch', done: 0.8, badges: [left(0.8, '3 chapters')] },
  { id: 'sol', name: 'Sol', art: face('sol'), shape: 'circle', kind: 'Person', line: 'Online' },
  { id: 'paper', name: paper!.name, art: paper!.wide, shape: 'square', kind: 'Audiobook', line: 'Read by Ivo Marsh', done: 0.25, badges: [left(0.25, '6 hr')] },
  { id: 'winter', name: winter!.name, art: winter!.tall, shape: 'poster', kind: 'Comic', line: 'Issue 4 of 6', done: 1, badges: [finished('Read')] },
  { id: 'kestrel', name: kestrel!.name, art: kestrel!.wide, shape: 'wide', kind: 'Game', line: '14 hours', done: 0.4, badges: [{ id: 'won', icon: 'trophy', label: '12 of 30' }] },
];
/** The four shapes, to see every state on. */
export const four: Made[] = [mixed[0]!, { ...mixed[2]!, name: 'Morgan', id: 'morgan', art: face('morgan'), line: 'Owner' }, mixed[3]!, mixed[1]!].map((one) => ({ ...one, done: undefined, badges: undefined }));

export const states: { id: string; title: string; as?: 'near' | 'held'; picked?: boolean; done?: number }[] = [
  { id: 'rest', title: 'At rest' }, { id: 'near', title: 'Pointed at', as: 'near' }, { id: 'held', title: 'Held down', as: 'held' },
  { id: 'picked', title: 'Selected', picked: true }, { id: 'open', title: 'Not selected, while others are', picked: false },
  { id: 'half', title: 'Halfway', done: 0.55 }, { id: 'done', title: 'Finished', done: 1 },
];
/** A look that shows how far you are needs no pie for it, only how much is left. */
export const said = (look: LookName, badges: CardBadge[] = [], line = false) => (shows(look) && !(line && look === 'plate') ? badges.filter(({ id }) => id !== 'done').map((one) => (one.id === 'left' ? { ...one, done: undefined } : one)) : badges);
export const standing: Corners = { 'top-left': ['getting', 'soon', 'left', 'done', 'new', 'live'], 'top-right': ['saved'], 'bottom-left': ['rating', 'match', 'won', 'tonight', 'again'], 'bottom-right': ['friends', 'from'] };
/** In a name's own picture the foot is taken, so they all stand on top. */
export const above: Corners = { 'top-left': standing['top-left']!, 'top-right': [...standing['top-right']!, ...standing['bottom-left']!, ...standing['bottom-right']!] };

/** The badges, on the kind each belongs to. Under each card it says what the badge is. */
const one = (kind: string, shape: Shape, title: { id: string; name: string; tall: string; wide: string } | undefined, about: string, ...badges: CardBadge[]): Made => ({ id: `${kind} ${about}`, name: about, shape, kind, art: shape === 'poster' ? title!.tall : title!.wide, badges, about });
const friends = (...ids: string[]): CardBadge => { const faces = who(...ids); return { id: 'friends', label: faces.map(({ name }) => name).join(', '), faces }; };
const badge = (id: string, label: string, more: Partial<CardBadge> = {}): CardBadge => ({ id, label, ...more });
export const sets: { title: string; cards: Made[] }[] = [
  { title: 'Films', cards: [
    one('film', 'poster', ferry, 'Time left', left(0.62, '38 min')), one('film', 'poster', salt, 'When it ends', badge('tonight', 'Ends 22:40', { icon: 'clock' })),
    one('film', 'poster', amber, 'Out soon', badge('soon', 'Friday', { icon: 'calendar' })), one('film', 'poster', under, 'Downloading', badge('getting', '64%', { done: 0.64, lit: true })),
    one('film', 'poster', tide, 'Ready to watch', badge('getting', 'Ready', { icon: 'checkCircle', tone: 'success' })), one('film', 'poster', ember, 'Seen again', badge('again', '3 times', { icon: 'replay' })),
    one('film', 'poster', sun, 'Your rating', stars('4.5')), one('film', 'poster', winter, 'Who saw it', friends('june', 'sol', 'rowan')),
  ] },
  { title: 'Series and episodes', cards: [
    one('series', 'poster', motel, 'Next up', left(0.4, 'S2 E4')), one('series', 'poster', kestrel, 'New episodes', badge('new', '2 new', { icon: 'layers', tone: 'info' })),
    one('series', 'poster', paper, 'All caught up', finished('Caught up')), one('series', 'wide', motel, 'Time left', left(0.3, '34 min')), one('series', 'wide', under, 'Next one airs', badge('soon', 'Tomorrow', { icon: 'calendar' })),
  ] },
  { title: 'Books', cards: [
    one('book', 'poster', glass, 'Chapters left', left(0.8, '3 chapters')), one('book', 'poster', amber, 'About how long', badge('tonight', '2 hr left', { icon: 'clock' })), one('book', 'poster', salt, 'Finished', finished('Read')), one('book', 'poster', tide, 'A friend sent it', badge('from', 'From June', { icon: 'send' })),
  ] },
  { title: 'Comics', cards: [
    one('comic', 'poster', winter, 'Place in the run', left(0.5, 'Issue 4')), one('comic', 'poster', kestrel, 'New issue', badge('new', '1 new', { icon: 'layers', tone: 'info' })), one('comic', 'poster', ember, 'Whole run read', finished('Read')),
  ] },
  { title: 'Audiobooks', cards: [
    one('audio', 'square', paper, 'Time left', left(0.25, '6 hr')), one('audio', 'square', sun, 'You stopped a while ago', badge('left', 'Since March', { icon: 'pause' })), one('audio', 'square', glass, 'For you', badge('match', 'For you', { icon: 'sparkle', lit: true, bare: 'tight' })),
  ] },
  { title: 'Music', cards: [
    one('album', 'square', tide, 'Playing now', badge('live', 'Playing', { icon: 'volume', lit: true })), one('album', 'square', ferry, 'Songs left', left(0.6, '4 songs')), one('album', 'square', ember, 'You keep coming back', badge('again', '18 plays', { icon: 'replay' })), one('album', 'square', amber, 'New from someone you like', badge('new', 'New', { icon: 'headphones', tone: 'info' })),
  ] },
  { title: 'Games', cards: [
    one('game', 'wide', kestrel, 'Trophies', badge('won', '12 of 30', { icon: 'trophy' })), one('game', 'wide', salt, 'Time played', badge('left', '14 hr', { icon: 'gamepad' })), one('game', 'wide', winter, 'Playing it now', badge('live', 'Playing', { icon: 'broadcast', tone: 'success' }), friends('sol')),
  ] },
  { title: 'People', cards: [
    { ...mixed[2]!, id: 'p1', name: 'How far they are', art: face('june'), badges: [left(0.45, 'Halfway')] }, { ...mixed[2]!, id: 'p2', name: 'You can join', art: face('rowan'), badges: [badge('live', 'Open', { icon: 'party', tone: 'info' })] },
    { ...mixed[2]!, id: 'p3', name: 'How alike your taste is', art: face('sol'), badges: [badge('match', '82%', { icon: 'sparkle' })] }, { ...mixed[2]!, id: 'p4', name: 'What they gave it', art: face('pip'), badges: [stars('4')] },
  ].map((person) => ({ ...person, line: undefined, done: undefined })) },
];
/** The pie on its way. */
export const steps = [0.1, 0.25, 0.5, 0.75, 0.9];
export const pies = [{ value: 'slice', label: 'Slice' }, { value: 'disc', label: 'Disc' }, { value: 'ring', label: 'Ring' }] as const;
/** What changes, in words, and what it says today. */
export const changes: { label: string; line: string; now: string }[] = [
  { label: '38 min', line: 'The pie says it is about progress, so the word “left” can go', now: 'Was 38 min left' },
  { label: 'S2 E4', line: 'Which episode is next says more than how many there are', now: 'Was 3 to go' },
  { label: '2 new', line: 'Only once something came out after you last watched', now: 'New' },
  { label: 'Friday', line: 'Today, tomorrow, a weekday, and only then a date', now: 'Was 14 Jan' },
  { label: '64%', line: 'A pie that fills while it downloads', now: 'Was On its way' },
  { label: 'Caught up', line: 'Watched, read, caught up: the word fits what it is', now: 'Was a tick' },
  { label: '3 times', line: 'Seen, read or played more than once', now: 'New' },
  { label: 'Ends 22:40', line: 'If you start it now', now: 'New' },
  { label: '12 of 30', line: 'Trophies in a game', now: 'New' },
  { label: 'From June', line: 'Who sent it to you', now: 'New' },
];
