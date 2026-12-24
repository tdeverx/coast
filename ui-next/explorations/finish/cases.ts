// Eleven ways to finish something. The titles and people are made up. The awards are Coast's own
// (renderers/awards), used as they are. The coin is the settled one, so it's what you get. The other shapes are ideas, one switch away.
import type { Kind } from '../shared/data';
export type Form = 'coin' | 'ticket' | 'card' | 'stamp' | 'weekly' | 'passport' | 'postcard' | 'arcade';
export type Award = { form: Form; name: string; how: string; edition?: string; achievement?: string; friends?: string[]; country?: string; also?: string; still?: string };
export type Stop = { art: string; name: string; from?: string; when?: string };
export type Case = {
  id: string; label: string; kind: Kind; art: string; of: string; name: string; short: string; lines: string[];
  award?: Award;
  next: { art: string; name: string; path: string[]; facts: string[]; story: string; go: string; auto?: boolean; waiting?: boolean; who?: string };
  friend?: { id: string; line: string };
  challenge?: boolean;
  way: { name: string; art: string; stops: Stop[]; at: number; people: [string, number][]; end?: boolean };
  more: { art: string; name: string; line: string }[];
};
const crops = ['20% 30%', '80% 40%', '50% 70%', '35% 50%', '65% 25%', '10% 60%', '90% 70%', '45% 40%'];
const season = (art: string, names: string[], when: Record<number, string> = {}): Stop[] => names.map((name, i) => ({ art, name, from: crops[i % 8], when: when[i + 1] }));
const saltglass = season('saltglass', ['Low Water', 'The Glass Men', 'Lantern Week', 'What Mira Heard', 'The Low Door', 'Slack Water', 'Cold Harbour', 'Whole Shore']);
const kestrel = (when = '') => season('kestrel-station', ['Wake', 'Long Watch', 'The Ninth Relay', 'Quiet Hours', 'Drift', 'Dead Reckoning', 'Home Signal', 'Landfall'], { 7: when, 8: '31 Dec' });
const twelve = (last: string): Stop[] => ['low-sun', 'understory', 'amber-route', 'night-ferry', 'low-sun', 'understory', 'amber-route', 'night-ferry', 'understory', last, 'low-sun'].map((art, i) => ({ art, name: '', from: i > 3 ? crops[i % 8] : undefined }));
const twelveWay = (at: number, last: string) => ({ name: 'Twelve before New Year', art: 'winterkeep', stops: twelve(last), at, people: [['mira', 10], ['joss', 7], ['ana', 5]] as [string, number][], end: true });
const more = { ember: { art: 'emberline', name: 'Emberline', line: '31h played' }, paper: { art: 'paper-astronomers', name: 'Paper Astronomers', line: '118 pages left' }, tide: { art: 'hollow-tide', name: 'Hollow Tide', line: '4 of 11' }, kestrel: { art: 'kestrel-station', name: 'Kestrel Station', line: 'S3 E6' }, salt: { art: 'saltglass', name: 'Saltglass', line: 'S2 E5' }, glass: { art: 'glasshouse-nine', name: 'Glasshouse Nine', line: 'Issue 7' }, ferry: { art: 'night-ferry', name: 'Night Ferry', line: '1h 52m' } };
const crew = ['Written by', 'Ilse Marrow', '', 'Directed by', 'Teo Lindqvist', '', 'Photography', 'Anouk Bray', '', 'Music', 'Ines Vale', '', 'Edited by', 'Jun Okafor', '', 'Production design', 'Marta Quill', '', 'Costumes', 'Dov Hale', '', 'Sound', 'Ria Sandoval', 'Pim Achterberg'];

export const cases: Case[] = [
  { id: 'episode', label: 'An episode', kind: 'show', art: 'saltglass', of: 'Saltglass', name: 'Slack Water', short: 'Episode 6', lines: crew,
    next: { art: 'saltglass', name: 'Cold Harbour', path: ['Saltglass', 'Season 2'], facts: ['Episode 7', '48 min'], story: 'The harbour freezes over in a night, and the only boat out belongs to the person they’ve been avoiding.', go: 'Play', auto: true },
    friend: { id: 'mira', line: 'Two episodes behind you' }, way: { name: 'Saltglass, season 2', art: 'saltglass', stops: saltglass, at: 6, people: [['mira', 4]], end: true }, more: [more.kestrel, more.ember] },
  { id: 'season', label: 'A season', kind: 'show', art: 'saltglass', of: 'Saltglass', name: 'Whole Shore', short: 'Season 2', lines: crew,
    award: { form: 'card', name: 'Season Complete', how: 'Every episode of Saltglass, season 2', achievement: 'season', friends: ['mira'] },
    next: { art: 'saltglass', name: 'New Salt', path: ['Saltglass', 'Season 3'], facts: ['Episode 1', '52 min'], story: 'A year on, the glassworks has a new owner and nobody will say who sold it.', go: 'Start season 3' },
    friend: { id: 'mira', line: 'Finished it on Sunday' }, way: { name: 'Saltglass, season 2', art: 'saltglass', stops: saltglass, at: 8, people: [['mira', 8], ['theo', 3]], end: true }, more: [more.kestrel, more.ember] },
  { id: 'film', label: 'Two films in a day', kind: 'film', art: 'night-ferry', of: 'Night Ferry', name: 'Night Ferry', short: 'Film', lines: crew,
    award: { form: 'ticket', name: 'Double Feature', how: 'Two films in one day', edition: 'newsprint', friends: ['joss', 'devi'], also: 'Low Sun' },
    next: { art: 'understory', name: 'Understory', path: ['Theo thinks you’d like this'], facts: ['Mystery', '1h 41m'], story: 'A forester maps the same mile of woodland every autumn. This year there’s a path that wasn’t there before.', go: 'Play', who: 'theo' },
    friend: { id: 'joss', line: 'Gave it four stars' }, challenge: true, way: twelveWay(10, 'night-ferry'), more: [more.salt, more.kestrel] },
  { id: 'challenge', label: 'A challenge', kind: 'film', art: 'low-sun', of: 'Low Sun', name: 'Low Sun', short: 'Film', lines: crew,
    award: { form: 'coin', name: 'Twelve before New Year', how: 'Twelve films by the 31st', edition: 'gold', friends: [] },
    next: { art: 'amber-route', name: 'The Amber Route', path: ['From your list'], facts: ['Adventure', '2h 8m'], story: 'Two drivers, one lorry of amber, and a border that closes at midnight.', go: 'Play' },
    friend: { id: 'mira', line: 'One film to go' }, challenge: true, way: { ...twelveWay(12, 'night-ferry'), people: [['mira', 11], ['joss', 7], ['ana', 5]] }, more: [more.salt, more.kestrel] },
  { id: 'week', label: 'A full week', kind: 'show', art: 'kestrel-station', of: 'Kestrel Station', name: 'Drift', short: 'Episode 5', lines: crew,
    award: { form: 'weekly', name: 'Seven-Day Streak', how: 'Something every day this week', edition: 'matinee', friends: ['wren'] },
    next: { art: 'kestrel-station', name: 'Dead Reckoning', path: ['Kestrel Station', 'Season 3'], facts: ['Episode 6', '48 min'], story: 'With the beacon dark, the crew has to work out where they are from the only star they still trust.', go: 'Play' },
    friend: { id: 'wren', line: 'On the next one now' }, way: { name: 'Kestrel Station, season 3', art: 'kestrel-station', stops: kestrel('Tonight'), at: 5, people: [['wren', 6]] }, more: [more.salt, more.paper] },
  { id: 'country', label: 'A new country', kind: 'film', art: 'amber-route', of: 'The Amber Route', name: 'The Amber Route', short: 'Film', lines: crew,
    award: { form: 'passport', name: 'Morocco', how: 'Your second film from there', country: 'MA', friends: [], also: 'Low Sun' },
    next: { art: 'low-sun', name: 'Low Sun', path: ['From your list'], facts: ['Drama', '1h 36m'], story: 'A lighthouse keeper’s last summer, told backwards.', go: 'Play' },
    friend: { id: 'theo', line: 'Watched it last night' }, challenge: true, way: twelveWay(10, 'amber-route'), more: [more.ferry, more.salt] },
  { id: 'postcard', label: 'A fourth from Norway', kind: 'film', art: 'understory', of: 'Understory', name: 'Understory', short: 'Film', lines: crew,
    award: { form: 'postcard', name: 'Greetings from Norway', how: 'Your fourth film from there', country: 'NO', friends: ['ana'] },
    next: { art: 'night-ferry', name: 'Night Ferry', path: ['Joss saved you a seat'], facts: ['Thriller', '1h 52m'], story: 'The last crossing of the winter leaves with one passenger too many.', go: 'Play', who: 'joss' },
    friend: { id: 'theo', line: 'Gave it five stars' }, challenge: true, way: twelveWay(10, 'understory'), more: [more.salt, more.kestrel] },
  { id: 'album', label: 'An album', kind: 'album', art: 'hollow-tide', of: 'Ines Vale', name: 'Hollow Tide', short: 'Album', lines: ['Slipway', 'Hollow Tide', 'Undertow', 'Brine', 'Eight Bells', 'The Weight of Ropes', 'Neap', 'Lantern Song', 'Salt in the Piano', 'Low Pressure', 'Harbour Lights'],
    award: { form: 'stamp', name: 'Side A, side B', how: 'An album, start to end', edition: 'commemorative', friends: ['wren', 'mira', 'ana'] },
    next: { art: 'winterkeep', name: 'Cold Rooms', path: ['Ines Vale'], facts: ['Album', '9 songs', '41 min'], story: 'Recorded in an ice house over eleven days, with one microphone.', go: 'Play', auto: true },
    friend: { id: 'wren', line: 'Listening to it now' }, way: { name: 'Ines Vale', art: 'hollow-tide', stops: [{ art: 'low-sun', name: 'Dry Land' }, { art: 'night-ferry', name: 'Crossings' }, { art: 'hollow-tide', name: 'Hollow Tide' }, { art: 'winterkeep', name: 'Cold Rooms' }], at: 3, people: [['wren', 3]] }, more: [more.ferry, more.glass] },
  { id: 'book', label: 'A book', kind: 'book', art: 'paper-astronomers', of: 'Tomas Reed', name: 'Paper Astronomers', short: 'Book', lines: ['She folded the last of the maps along the crease her father had made, and the sky went back to being a sheet of paper.', 'Outside, someone was already lighting the lamps.'],
    award: { form: 'stamp', name: 'Lamp on', how: 'A book in a week', edition: 'airmail', friends: ['ana'] },
    next: { art: 'amber-route', name: 'The Cartographer’s Winter', path: ['Tomas Reed'], facts: ['Book 3', '288 pages'], story: 'The maps are wrong, and the only one who knows is the person who drew them.', go: 'Read' },
    friend: { id: 'ana', line: 'On page 142' }, way: { name: 'The Paper Sky', art: 'paper-astronomers', stops: [{ art: 'understory', name: 'The Ink Garden' }, { art: 'paper-astronomers', name: 'Paper Astronomers' }, { art: 'amber-route', name: 'The Cartographer’s Winter' }], at: 2, people: [['ana', 1]] }, more: [more.glass, more.tide] },
  { id: 'game', label: 'A game', kind: 'game', art: 'emberline', of: 'Emberline', name: 'Emberline', short: 'Game', lines: ['Game direction', 'Sunniva Holt', '', 'World', 'Kasper Dray', 'Mei Arden', '', 'Fire simulation', 'Obi Tarrant', '', 'Music', 'Low Kiln', '', 'Thank you for playing'],
    award: { form: 'arcade', name: 'Ash walker', how: 'You finished Emberline', edition: 'lemon', friends: ['oskar'], also: 'Winterkeep' },
    next: { art: 'winterkeep', name: 'Frostline', path: ['The Emberline games'], facts: ['Survival', 'About 24h'], story: 'The fire’s out. Now keep everyone warm without it.', go: 'Play' },
    friend: { id: 'oskar', line: 'Playing it now' }, way: { name: 'The Emberline games', art: 'emberline', stops: [{ art: 'low-sun', name: 'Tinder' }, { art: 'emberline', name: 'Emberline' }, { art: 'winterkeep', name: 'Frostline' }], at: 2, people: [['oskar', 1]] }, more: [more.salt, more.tide] },
  { id: 'caughtup', label: 'All caught up', kind: 'show', art: 'kestrel-station', of: 'Kestrel Station', name: 'Dead Reckoning', short: 'Episode 6', lines: crew,
    next: { art: 'kestrel-station', name: 'Home Signal', path: ['Kestrel Station', 'Season 3'], facts: ['Episode 7', 'Tonight, 9:00 PM'], story: 'Something answers. It’s using their own call sign.', go: 'Remind me', waiting: true },
    friend: { id: 'wren', line: 'Caught up too' }, way: { name: 'Kestrel Station, season 3', art: 'kestrel-station', stops: kestrel('Tonight'), at: 6, people: [['wren', 6]] }, more: [more.salt, more.ember] }
];
/** What's already on the shelf. */
export const hadCoins = [{ still: 'coin-silver', name: 'Opening Night' }, { still: 'coin-book', name: 'Lamp on' }, { still: 'coin-game', name: 'Ash walker' }, { still: 'coin-country', name: 'Morocco' }, { still: 'coin-film', name: 'Double Feature' }];
export const had = [{ still: 'coin-silver', name: 'Opening Night' }, { still: 'postcard', name: 'Greetings from Norway' }, { still: 'ticket-premiere', name: 'Milestone' }, { still: 'stamp-engraved', name: 'First class' }];
/** The same award, struck as a coin with its own picture on it. */
const metals: Record<string, string> = { season: 'gold', challenge: 'gold', film: 'silver', week: 'silver', country: 'bronze', postcard: 'bronze', album: 'silver', book: 'bronze', game: 'gold' };
export const awardOf = (c: Case, shape: 'coin' | 'own'): Award | undefined => c.award && (shape === 'own' && c.award.form !== 'coin' ? c.award : { ...c.award, form: 'coin', edition: metals[c.id], still: `coin-${c.id}` });
export const stillOf = (a: Award) => a.still ?? ({ card: 'card', ticket: 'ticket', coin: 'coin', weekly: 'weekly', passport: 'passport', postcard: 'postcard', arcade: 'arcade', stamp: a.edition === 'airmail' ? 'stamp-airmail' : 'stamp' })[a.form];
