// The looks to pick from, and made-up titles of every kind to see them on.
import { shows, type CardBadge, type Corners, type Face, type FitName, type LookName, type SignOf } from '../../coastal';
import { from } from '../for-you/media';
import { people } from '../hub/people';

export const looks: { id: LookName; name: string; line: string; pick: string }[] = [
  { id: 'stage', name: 'Glass spotlight', line: 'Your two favourites at once. The glass eases in over the one you point at while the rest of the row steps back.', pick: 'The glass over what you pick frosts over and gets a tick. The rest stays dark.' },
  { id: 'glide', name: 'One sheet', line: 'The same, but there is only one sheet of glass in the row. Go to the next card and the glass glides over and takes its shape.', pick: 'What you pick stays bright, with a tick. The rest goes dark.' },
  { id: 'lens', name: 'Lens', line: 'The spotlight is made of glass. A round lens follows your pointer, and everything outside it goes dark.', pick: 'The lens settles in the middle, frosts over and holds the tick.' },
  { id: 'frost', name: 'Rest under glass', line: 'The other way round. The one you point at stays clear, and frosted glass eases in over the rest.', pick: 'What you pick stays clear. The rest is under the frost.' },
  { id: 'glass', name: 'Under glass', line: 'As before, but the glass now eases in: it starts to bend, then the light on its edge comes.', pick: 'The glass frosts over and gets a tick.' },
  { id: 'spot', name: 'Spotlight', line: 'As before. The one you point at stays as it is and the rest of the row steps back.', pick: 'What you pick stays bright, the rest goes dark.' },
  { id: 'track', name: 'Border that fills', line: 'Main’s inner border, always white when you point at it. The same line shows how far you got. Halfway is half the way round, finished is all of it.', pick: 'The whole line goes heavy, the picture dims and gets a tick.' },
  { id: 'edge', name: 'Main’s border', line: 'As it is on main: a thin line in the light of the picture that gets twice as thick and brighter while the middle dims. On a dark picture it stays faint.', pick: 'A solid white line, like main’s own.' },
  { id: 'frame', name: 'Loose frame', line: 'The picture lets go of its edge and leaves a gap, like a ring round a story. The ring fills as you go.', pick: 'The ring stays, with a tick.' },
  { id: 'plate', name: 'Plate', line: 'Picture and name stand on one plate, so every shape has the same edge round it.', pick: 'The whole plate turns white.' },
  { id: 'cut', name: 'Bite', line: 'What it has to say stands in a bite out of the corner, the way a status does on a face.', pick: 'The bite holds a circle you tick.' },
  { id: 'lift', name: 'v0.1', line: 'What is built now, to compare with. It lifts and gets a little lighter.', pick: 'A tick as a badge.' },
];

const [salt, ferry, amber, under, motel, kestrel, tide, ember, paper, glass, sun, winter] = from(0);
const who = (...ids: string[]): Face[] => ids.map((id) => people.find((one) => one.id === id)!).map(({ name, face }) => ({ name, art: face }));
const face = (id: string) => who(id)[0]!.art;

export type Shape = 'poster' | 'wide' | 'square' | 'circle';
export type Made = { id: string; name: string; art?: string; wide?: string; shape: Shape; kind: string; line?: string; done?: number; badges?: CardBadge[]; about?: string };
const left = (done: number, label: string): CardBadge => ({ id: 'left', sign: { value: done }, label, bare: 'tight' });
const stars = (label: string): CardBadge => ({ id: 'rating', sign: { as: 'fill', icon: 'star', value: Number(label) / 5 }, label });
const finished = (label: string): CardBadge => ({ id: 'done', icon: 'checkCircle', label, bare: 'tight' });

/** One of each, the way a home page mixes them. */
export const mixed: Made[] = [
  { id: 'ferry', name: ferry!.name, art: ferry!.tall, wide: ferry!.wide, shape: 'poster', kind: 'Film', line: '2025', done: 0.62, badges: [left(0.62, '38 min')] },
  { id: 'motel', name: motel!.name, art: motel!.wide, shape: 'wide', kind: 'Episode', line: 'Season 2, episode 4', done: 0.3, badges: [left(0.3, '34 min')] },
  { id: 'june', name: 'June', art: face('june'), shape: 'circle', kind: 'Person', line: 'Watching Low Sun', done: 0.45, badges: [left(0.45, 'Halfway')] },
  { id: 'harbour', name: 'Slow Harbour', art: tide!.wide, shape: 'square', kind: 'Album', line: 'June Alder', badges: [stars('4.5')] },
  { id: 'glass', name: glass!.name, art: glass!.tall, shape: 'poster', kind: 'Book', line: 'Ada Finch', done: 0.8, badges: [left(0.8, '3 chapters')] },
  { id: 'sol', name: 'Sol', art: face('sol'), shape: 'circle', kind: 'Person', line: 'Online' },
  { id: 'paper', name: paper!.name, art: paper!.wide, shape: 'square', kind: 'Audiobook', line: 'Read by Ivo Marsh', done: 0.25, badges: [left(0.25, '6 hr')] },
  { id: 'winter', name: winter!.name, art: winter!.tall, shape: 'poster', kind: 'Comic', line: 'Issue 4 of 6', done: 1, badges: [finished('Read')] },
  { id: 'kestrel', name: kestrel!.name, art: kestrel!.wide, shape: 'wide', kind: 'Game', line: '14 hours', done: 0.4, badges: [{ id: 'won', sign: { as: 'fill', icon: 'trophy', value: 0.4 }, label: '12 of 30' }] },
];
/** How pictures of every shape can get along in a list. */
export const fits: { id: FitName; name: string; line: string }[] = [
  { id: 'frame', name: 'One wide frame', line: 'Everything gets the frame an episode has. A film shows its wide picture. A cover or a face stands whole in it, on its own colours, so nothing is cut and every name starts in the same place.' },
  { id: 'fill', name: 'All wide', line: 'The same frame, but every picture fills it. Books, comics and albums have no wide picture, so their covers are cut.' },
  { id: 'even', name: 'Same size, own shape', line: 'Every shape shows the same amount of picture. A poster is as high as the row, the rest is lower.' },
  { id: 'own', name: 'Sorted by shape', line: 'Pictures stay as they are, and those with the same shape stand together. Names line up inside each group.' },
];
export const shelves: { title: string; shapes: Shape[] }[] = [{ title: 'Episodes and games', shapes: ['wide'] }, { title: 'Films and books', shapes: ['poster'] }, { title: 'Music and people', shapes: ['square', 'circle'] }];

/** The four shapes, to see every state on. */
export const four: Made[] = [mixed[0]!, { ...mixed[2]!, name: 'Morgan', id: 'morgan', art: face('morgan'), line: 'Owner' }, mixed[3]!, mixed[1]!].map((one) => ({ ...one, done: undefined, badges: undefined }));

export const states: { id: string; title: string; as?: 'near' | 'held'; picked?: boolean; done?: number }[] = [
  { id: 'rest', title: 'At rest' }, { id: 'near', title: 'Pointed at', as: 'near' }, { id: 'held', title: 'Held down', as: 'held' },
  { id: 'picked', title: 'Selected', picked: true }, { id: 'open', title: 'Not selected, while others are', picked: false },
  { id: 'half', title: 'Halfway', done: 0.55 }, { id: 'done', title: 'Finished', done: 1 },
];
/** A look that shows how far you are needs no pie for it, only how much is left. */
export const said = (look: LookName, badges: CardBadge[] = [], line = false) => (shows(look) && !(line && look === 'plate') ? badges.filter(({ id }) => id !== 'done').map((one) => (one.id === 'left' ? { ...one, sign: undefined } : one)) : badges);
export const standing: Corners = { 'top-left': ['getting', 'soon', 'left', 'done', 'new', 'live'], 'top-right': ['saved'], 'bottom-left': ['rating', 'match', 'won', 'tonight', 'again'], 'bottom-right': ['friends', 'from'] };
/** With the name in the picture the foot is taken, so they all stand on top. */
export const above: Corners = { 'top-left': standing['top-left']!, 'top-right': [...standing['top-right']!, ...standing['bottom-left']!, ...standing['bottom-right']!] };

/** The badges, on the kind each belongs to. Under each card it says what the badge is. */
const one = (kind: string, shape: Shape, title: { id: string; name: string; tall: string; wide: string } | undefined, about: string, ...badges: CardBadge[]): Made => ({ id: `${kind} ${about}`, name: about, shape, kind, art: shape === 'poster' ? title!.tall : title!.wide, badges, about });
const friends = (...ids: string[]): CardBadge => { const faces = who(...ids); return { id: 'friends', label: faces.map(({ name }) => name).join(', '), faces }; };
const badge = (id: string, label: string, more: Partial<CardBadge> = {}): CardBadge => ({ id, label, ...more });
const sign = (id: string, label: string, sign: SignOf, more: Partial<CardBadge> = {}): CardBadge => ({ id, label, sign, ...more });

/** Every icon that shows something by itself, driven by one slider from 0 to 1. */
export const signs: { name: string; line: string; sign: (at: number) => SignOf; says: (at: number) => string }[] = [
  { name: 'Pie', line: 'How far you are', sign: (value) => ({ value }), says: (at) => `${Math.round((1 - at) * 98)} min` },
  { name: 'Ring in pieces', line: 'Episodes, issues or films in a set, one piece each', sign: (at) => ({ as: 'parts', of: 8, value: Math.round(at * 8) }), says: (at) => `${Math.round(at * 8)} of 8` },
  { name: 'Clock', line: 'Its hands show the real time', sign: (at) => ({ as: 'clock', value: 20 + Math.round(at * 16) / 4 }), says: (at) => { const all = 20 * 60 + Math.round(at * 16) * 15; return `Ends ${String(Math.floor(all / 60) % 24).padStart(2, '0')}:${String(all % 60).padStart(2, '0')}`; } },
  { name: 'Star', line: 'As full as the score', sign: (value) => ({ as: 'fill', icon: 'star', value }), says: (at) => (Math.round(at * 10) / 2).toFixed(1) },
  { name: 'Heart', line: 'How well it fits your taste', sign: (value) => ({ as: 'fill', icon: 'heart', value }), says: (at) => `${Math.round(at * 100)}%` },
  { name: 'Trophy', line: 'How many you won', sign: (value) => ({ as: 'fill', icon: 'trophy', value }), says: (at) => `${Math.round(at * 30)} of 30` },
  { name: 'Download', line: 'How much is in', sign: (value) => ({ as: 'fill', icon: 'download', value }), says: (at) => `${Math.round(at * 100)}%` },
  { name: 'Book', line: 'From the left page to the right', sign: (value) => ({ as: 'along', icon: 'book', value }), says: (at) => `Page ${Math.round(at * 320)}` },
  { name: 'Wave', line: 'Where you are in something you hear', sign: (value) => ({ as: 'along', icon: 'wave', value }), says: (at) => `${(9 * (1 - at)).toFixed(1)} hr` },
  { name: 'Hourglass', line: 'Runs out as the day comes', sign: (at) => ({ as: 'fill', icon: 'hourglass', value: 1 - at }), says: (at) => `${Math.round((1 - at) * 7)} days` },
  { name: 'Lines', line: 'One, two, or three and more', sign: (at) => ({ as: 'count', value: Math.ceil(at * 3) }), says: (at) => `${Math.ceil(at * 3)} new` },
  { name: 'Sound', line: 'Moves while it plays', sign: () => ({ as: 'sound' }), says: () => 'Playing' },
];

/** Those there were in the first pass, now with the moving icons. */
export const sets: { title: string; cards: Made[] }[] = [
  { title: 'Films', cards: [
    one('film', 'poster', ferry, 'Time left', left(0.62, '38 min')), one('film', 'poster', salt, 'When it ends', sign('tonight', 'Ends 22:40', { as: 'clock', value: 22.67 })),
    one('film', 'poster', under, 'Downloading', sign('getting', '64%', { as: 'fill', icon: 'download', value: 0.64 }, { lit: true })), one('film', 'poster', amber, 'Out soon', sign('soon', 'Friday', { as: 'fill', icon: 'hourglass', value: 0.4 })),
    one('film', 'poster', sun, 'Your rating', stars('3.5')), one('film', 'poster', tide, 'Fits your taste', sign('match', '84%', { as: 'fill', icon: 'heart', value: 0.84 })),
    one('film', 'poster', kestrel, 'Films in a set', sign('left', '2 of 5', { as: 'parts', value: 2, of: 5 })), one('film', 'poster', winter, 'Who saw it', friends('june', 'sol', 'rowan')),
  ] },
  { title: 'Series and episodes', cards: [
    one('series', 'poster', motel, 'Where in the season', sign('left', 'S2 E4', { as: 'parts', value: 3, of: 8 })), one('series', 'poster', kestrel, 'New episodes', sign('new', '2 new', { as: 'count', value: 2 }, { tone: 'info' })),
    one('series', 'poster', paper, 'All caught up', finished('Caught up')), one('series', 'wide', motel, 'Time left', left(0.3, '34 min')),
  ] },
  { title: 'Books, comics and audiobooks', cards: [
    one('book', 'poster', glass, 'Which page', sign('left', 'Page 214', { as: 'along', icon: 'book', value: 0.66 })), one('comic', 'poster', winter, 'Place in the run', sign('left', 'Issue 4', { as: 'parts', value: 3, of: 6 })),
    one('audio', 'square', paper, 'Time left', sign('left', '6 hr', { as: 'along', icon: 'wave', value: 0.35 })), one('book', 'poster', tide, 'A friend sent it', badge('from', 'From June', { icon: 'send' })),
  ] },
  { title: 'Music and games', cards: [
    one('album', 'square', tide, 'Playing now', sign('live', 'Playing', { as: 'sound' }, { lit: true })), one('album', 'square', ember, 'You keep coming back', badge('again', '18 plays', { icon: 'replay' })),
    one('game', 'wide', kestrel, 'Trophies', sign('won', '12 of 30', { as: 'fill', icon: 'trophy', value: 0.4 })), one('game', 'wide', salt, 'Time played', badge('left', '14 hr', { icon: 'gamepad' })),
  ] },
];

/** The ones nobody has yet. Whether Coast keeps what they take is in `needs`. */
export const ideas: { title: string; cards: Made[] }[] = [
  { title: 'New, with other people', cards: [
    one('new', 'poster', motel, 'A friend is further', { ...badge('from', 'June +2', { icon: 'rising' }) }), one('new', 'poster', amber, 'You planned it together', sign('soon', 'Friday 20:00', { as: 'clock', value: 20 })),
    one('new', 'poster', salt, 'Someone left a note in it', badge('from', '3 notes', { icon: 'chat', on: true })), one('new', 'poster', sun, 'Friends want it too', badge('from', '2 want this', { icon: 'bookmark', on: true })),
    one('new', 'wide', under, 'They are watching, with room', badge('live', 'Join June', { icon: 'party', tone: 'info' })), one('new', 'poster', ember, 'Everyone here is on it', badge('again', 'Popular', { icon: 'fire' })),
  ] },
  { title: 'New, before you press play', cards: [
    one('new', 'poster', tide, 'No subtitles you can read', badge('getting', 'No subtitles', { icon: 'translate', tone: 'warning' })), one('new', 'poster', winter, 'A better copy came in', badge('new', 'Now 4K', { icon: 'uhd', tone: 'info' })),
    one('new', 'wide', motel, 'Last one of the season', badge('new', 'Finale', { icon: 'flag' })), one('new', 'poster', kestrel, 'Part of it is missing', badge('getting', '2 missing', { icon: 'puzzle', tone: 'warning' })),
    one('new', 'poster', ferry, 'You stopped a while ago', badge('left', 'Since March', { icon: 'pause' })), one('new', 'poster', paper, 'Back on air', badge('soon', 'Back in May', { icon: 'calendar' })),
  ] },
  { title: 'New, reading, listening and playing', cards: [
    one('new', 'poster', glass, 'To the end of the chapter', sign('left', '12 min', { value: 0.7 })), one('new', 'poster', salt, 'Listen on where you read', badge('from', 'Or listen', { icon: 'audiobook' })),
    one('new', 'square', paper, 'How fast you listen', badge('tonight', '1.5×', { icon: 'speed' })), one('new', 'square', tide, 'On repeat this week', badge('again', 'On repeat', { icon: 'fire' })),
    one('new', 'wide', ember, 'Nearly there', sign('won', '1 to go', { as: 'fill', icon: 'trophy', value: 0.94 })), one('new', 'square', amber, 'Songs you never heard', sign('new', '3 unheard', { as: 'count', value: 3 })),
  ] },
];
export const needs: { title: string; rows: { label: string; line: string }[] }[] = [
  { title: 'Coast already keeps this', rows: [
    { label: 'Friday 20:00', line: 'Plans to watch, with who is coming' }, { label: 'June +2', line: 'How far friends are, if they share it' }, { label: '2 want this', line: 'What friends keep for later' },
    { label: 'Join June', line: 'Parties that are on' }, { label: 'Popular, On repeat', line: 'What is watched and played' }, { label: '1 to go', line: 'Which trophies you have' }, { label: 'Since March', line: 'When you last had it open' }, { label: 'Finale, S2 E4', line: 'The episodes of a season' }, { label: '2 of 5', line: 'Films in a collection' },
  ] },
  { title: 'Needs a little work', rows: [
    { label: '3 notes', line: 'Party messages keep their moment since v0.1, but nothing counts them for a title' }, { label: 'No subtitles', line: 'Your languages are known, which ones a file has is only known when it plays' }, { label: '2 missing', line: 'Comparing what is out with what is there' }, { label: 'Ends 22:40', line: 'Its length and the time now' },
  ] },
  { title: 'Needs something new', rows: [
    { label: 'Now 4K', line: 'The size is known, when it changed is not' }, { label: 'Or listen', line: 'Audiobooks, which come in v0.2' }, { label: '1.5×, 12 min', line: 'Your speed, and where chapters end' },
  ] },
];
