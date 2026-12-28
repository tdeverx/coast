import june from '../../coastal/reference/faces/june.svg?inline';
import rowan from '../../coastal/reference/faces/rowan.svg?inline';
import { as, both, button, ends, facts, kit, letterParts, safe, space, stub, table, type, whole, words } from '../../src/lib/server/mail/letter';

/** Picked by Taylor, or our view of the rest: worth having, or worth it for some. 14, 17, 18, 20 and 34 were scrapped by Taylor, 29 and 35 to 42 went into 45 and 46, 43 into 30. */
export type Verdict = 'picked' | 'yes' | 'maybe';
export type Email = {
  number: number; group: string; name: string;
  /** When it goes out, and why it is worth it or not. */
  when: string; verdict: Verdict; why: string;
  subject: string; title: string; line: string;
  /** What fades into the card: a title, the wall of posters or one of the skies. */
  top: string; face?: string;
  parts?: (string | false)[]; ticket?: string; button?: string; after?: string;
};
const { nest: NEST, gap: GAP, radius: RADIUS } = kit, left = (inside: string) => `<div style="text-align:left">${inside}</div>`;
type Title = [id: string, name: string, line: string, more?: string, act?: string];
const line = (i: number, last: number) => as('line', `padding:${i ? GAP : 0}px 0 ${i < last ? GAP : 0}px;${i ? 'border-top:1px solid;' : ''}`);
/** Titles under each other, each with its poster. */
const list = (all: Title[]) => table(all.map(([id, name, says, more, act], i) => `<tr><td ${line(i, all.length - 1)}>${table(`<tr><td width="56" style="padding:0 ${GAP}px 0 0"><img src="cid:${id}-row" alt="" width="56" style="display:block;border:0;width:56px;height:84px;border-radius:${RADIUS - NEST}px"></td><td align="left" valign="middle">${words('body', 'ink', safe(name))}${words('read', 'soft', safe(says))}</td>${more ? `<td align="right" valign="middle" style="padding:0 0 0 ${NEST}px;white-space:nowrap">${words('small', 'ink', safe(more))}${act ? `${space(NEST)}<a href="https://watch.example/" ${as('ink', `${type('small')}text-decoration:underline;`)}>${safe(act)}</a>` : ''}</td>` : ''}</tr>`)}</td></tr>`).join(''));
/** Posters, three beside each other. by hand: the gap is shared so all three are equally wide. */
const posters = (all: [id: string, name: string, says?: string][]) => table(Array.from({ length: Math.ceil(all.length / 3) }, (_, at) => `<tr>${all.slice(at * 3, at * 3 + 3).map(([id, name, says], i) => `<td width="33.33%" valign="top" align="left" style="padding:${at ? GAP : 0}px ${[6, 3, 0][i]}px 0 ${[0, 3, 6][i]}px"><img src="cid:${id}-poster" alt="" width="100%" style="display:block;border:0;width:100%;height:auto;border-radius:${RADIUS}px">${space(NEST)}${words('small', 'ink', safe(name))}${says ? words('small', 'soft', safe(says)) : ''}</td>`).join('')}</tr>`).join(''), 'width="100%" style="table-layout:fixed"');
/** The one that leads, across the whole card. */
const large = (id: string, name: string, says: string) => `<img src="cid:${id}-wide" alt="" width="100%" style="display:block;border:0;width:100%;height:auto;border-radius:${RADIUS}px">${space(NEST)}${words('body', 'ink', safe(name))}${words('read', 'soft', safe(says))}${space(GAP)}`;
/** A heading over what follows, in an email with several things in it. */
const part = (title: string, inside: string) => left(`${words('title', 'ink', safe(title), '', 'h2')}${space(GAP)}${inside}`);
/** A day, large, and what comes on it. */
const days = (all: [day: string, date: string, titles: [string, string][]][]) => table(all.map(([day, date, titles], i) => `<tr><td ${line(i, all.length - 1)}>${table(`<tr><td width="56" valign="top" align="left" style="padding:0 ${GAP}px 0 0">${words('small', 'soft', day)}${words('long', 'ink', date)}</td><td align="left" valign="middle">${titles.map(([name, says]) => `${words('body', 'ink', safe(name))}${words('read', 'soft', safe(says))}`).join(space(NEST))}</td></tr>`)}</td></tr>`).join(''));
/** Somebody's own words. */
const said = (text: string) => left(words('read', 'ink', safe(text)));
/** A few numbers beside each other. */
const numbers = (all: [string, string][]) => table(`<tr>${all.map(([much, of]) => `<td width="${(100 / all.length).toFixed(2)}%" align="center">${words('hero', 'ink', much)}${space(NEST)}${words('small', 'soft', of)}</td>`).join('')}</tr>`, 'width="100%" style="table-layout:fixed"');
/** Out of ten, most to least, as lines as long as they are much. */
const bars = (all: [string, number, string][]) => table(all.map(([name, share, says], i) => `<tr><td style="padding:${i ? GAP : 0}px 0 0">${ends(words('body', 'ink', name), words('body', 'soft', says))}${space(NEST)}<div ${as('ticket', `height:${NEST}px;border-radius:999px;font-size:0;line-height:0;`)}><div ${as('fill', `width:${share}%;height:${NEST}px;border-radius:999px;`)}></div></div></td></tr>`).join(''));
/** What has no picture anymore in a full month, by name in two columns, so nothing is left out. */
const others = (all: [string, string][]) => space(GAP) + table(Array.from({ length: Math.ceil(all.length / 2) }, (_, at) => `<tr>${all.slice(at * 2, at * 2 + 2).map(([name, says], i) => `<td width="50%" valign="top" align="left" style="padding:${at ? NEST : 0}px ${i ? 0 : NEST}px 0 ${i ? NEST : 0}px">${words('small', 'ink', safe(name))}${words('small', 'soft', safe(says))}</td>`).join('')}</tr>`).join(''), 'width="100%" style="table-layout:fixed"');
/** One of many things in a long email: more room above it. All of it is in the email, nothing sends you elsewhere for the rest. */
const chapter = (title: string, inside: string) => space(GAP) + part(title, inside);
const FRIENDS = 'From friends', TITLES = 'About a title', YOU = 'Needs you', ADMIN = 'For admins', NEWS = 'Newsletters';

export const emails: Email[] = [
  { number: 12, group: FRIENDS, name: 'A planned party', when: 'As soon as someone asks you to one.', verdict: 'picked', why: 'It has a date, so it’s good to have in your mail.',
    subject: 'Rowan planned a party for Friday', title: 'Rowan planned a party', line: 'Ana and Theo are invited too.', top: 'night-ferry', face: rowan, ticket: 'night-ferry',
    parts: [stub({ above: 'Friday at 20:00', big: 'Night Ferry', left: '1 January', right: '1 h 52 min', role: 'long' })], button: 'Say if you’re coming' },
  { number: 13, group: FRIENDS, name: 'Starts in an hour', when: '1 hour before a party you said yes to.', verdict: 'picked', why: 'The one people would miss.',
    subject: 'Night Ferry starts in 1 hour', title: 'Starts in 1 hour', line: 'Rowan and Ana said they’re coming.', top: 'night-ferry', ticket: 'night-ferry',
    parts: [stub({ above: 'Today at 20:00', big: 'Night Ferry', left: 'With Rowan', right: '1 h 52 min', role: 'long' })], button: 'Open the party' },
  { number: 15, group: FRIENDS, name: 'Wants to be friends', when: 'As soon as someone asks.', verdict: 'picked', why: 'It waits for your answer.',
    subject: 'June wants to be friends', title: 'June wants to be friends', line: 'You can say yes or no in Coast.', top: 'dawn', face: june, button: 'Answer June' },
  { number: 16, group: FRIENDS, name: 'You’d like this', when: 'Once a day at most, all tips together.', verdict: 'picked', why: 'A friend picked it for you.',
    subject: 'Sol thinks you’d like Hollow Tide', title: 'Sol thinks you’d like this', line: 'Hollow Tide, a movie of 1 h 41 min.', top: 'hollow-tide', button: 'Open Hollow Tide' },
  { number: 19, group: FRIENDS, name: 'Catching up with you', when: 'When a friend is 2 episodes behind you. Once per season.', verdict: 'picked', why: 'Time to plan it before they’re past you.',
    subject: 'Sol is catching up on Kestrel Station', title: 'Sol is catching up', line: 'Why not watch the next one together when they do?', top: 'kestrel-station', ticket: 'kestrel-station',
    parts: [stub({ above: 'Season 2, episode 6', big: 'Kestrel Station', left: 'Sol has 2 to go', right: '48 min', role: 'long' })], button: 'Plan it with Sol' },

  { number: 21, group: TITLES, name: 'Your request is ready', when: 'As soon as you can watch it.', verdict: 'picked', why: 'You may have waited weeks for it.',
    subject: 'Saltglass is ready', title: 'Saltglass is ready', line: 'You asked for it on Monday.', top: 'saltglass', button: 'Watch Saltglass' },
  { number: 22, group: TITLES, name: 'Your request has to wait', when: 'When an admin says no, or it never arrives.', verdict: 'picked', why: 'Otherwise you keep waiting for it.',
    subject: 'Emberline has to wait', title: 'Emberline has to wait', line: '“No room until February.”', top: 'emberline', button: 'Ask again' },
  { number: 23, group: TITLES, name: 'Your request is approved', when: 'When an admin says yes.', verdict: 'picked', why: 'You know it’s on its way.',
    subject: 'Glasshouse Nine is approved', title: 'Glasshouse Nine is approved', line: 'You get another email when it’s ready.', top: 'glasshouse-nine', button: 'See your requests' },
  { number: 24, group: TITLES, name: 'Kept for later, now here', when: 'Once a day at most, all of them together.', verdict: 'picked', why: 'You kept them to hear exactly this.',
    subject: '3 you kept for later are here', title: '3 for later are here', line: 'You can watch them now.', top: 'amber-route',
    parts: [list([['amber-route', 'The Amber Route', 'Movie, 2 h 4 min'], ['winterkeep', 'Winterkeep', 'Show, 2 seasons'], ['low-sun', 'Low Sun', 'Movie, 1 h 36 min']])], button: 'Open Later' },

  { number: 25, group: YOU, name: 'Your access ends', when: '7 days before, and again 1 day before.', verdict: 'picked', why: 'After that you can’t get in to read it.',
    subject: 'Your access to Coast ends on Sunday', title: 'Your access ends soon', line: 'Ask Rowan to renew it.', top: 'dusk', parts: [facts([['Account', 'Morgan'], ['Ends', 'Sunday, 3 January']])], after: 'What you watched and rated stays.' },
  { number: 26, group: YOU, name: 'An account needs you', when: 'Once, when Trakt or another service signs you out.', verdict: 'picked', why: 'It stays broken until you do something.',
    subject: 'Trakt signed you out', title: 'Trakt signed you out', line: 'What you watch isn’t sent there until you sign in.', top: 'overcast', button: 'Sign in to Trakt', after: 'Nothing is lost.' },
  { number: 27, group: YOU, name: 'A home could be yours', when: 'When someone wants to hand you their home.', verdict: 'picked', why: 'Rare, and it waits for you.',
    subject: 'Rowan wants to hand you their home', title: 'Rowan’s home could be yours', line: 'Look at what changes before you say yes.', top: 'clear', face: rowan, parts: [facts([['People in it', '4'], ['Answer before', '11 January']])], button: 'Take a look' },
  { number: 44, group: YOU, name: 'Join a home', when: 'When someone asks you to join their home.', verdict: 'picked', why: 'New in Coast too: a friend can ask you.',
    subject: 'Rowan asks you to join their home', title: 'Join Rowan’s home?', line: 'You keep your own account and what you watched.', top: 'dawn', face: rowan, parts: [facts([['People in it', '4'], ['Answer before', '4 January']])], button: 'Answer Rowan' },
  { number: 28, group: YOU, name: 'Your access changed', when: 'When an admin answers what you asked for.', verdict: 'picked', why: 'You find out you can play.',
    subject: 'You can play on Coast now', title: 'You can play now', line: 'Rowan said yes.', top: 'dawn', parts: [facts([['Movies and shows', 'Yes'], ['Requests', '3 a week']])], button: 'Open Coast' },
  { number: 30, group: YOU, name: 'From whoever runs it', when: 'Only when an admin emails it. Titles are up to them.', verdict: 'picked', why: '43 is in here now: news and tips in one.',
    subject: 'Coast is off on Saturday', title: 'Coast is off on Saturday', line: 'From Rowan, who runs it.', top: 'night', face: rowan, parts: [said('I’m putting in a new drive, so nothing plays from 10:00 to 12:00. After that there’s room again, so ask for whatever you’ve been waiting for.'), part('Rowan’s picks', posters([['low-sun', 'Low Sun'], ['kestrel-station', 'Kestrel Station'], ['night-ferry', 'Night Ferry']]))], button: 'Open Coast' },
  { number: 31, group: YOU, name: 'Your own automation', when: 'When you make an automation that emails you.', verdict: 'maybe', why: 'Only for whoever builds automations.',
    subject: 'Movie night', title: 'Movie night', line: 'From your automation “Every Friday”.', top: 'low-sun', parts: [list([['low-sun', 'Low Sun', 'Kept for later the longest', '1 h 36 min']])], button: 'Watch Low Sun' },

  { number: 32, group: ADMIN, name: 'People wait for you', when: 'Once a day, only when somebody waits.', verdict: 'picked', why: 'One email for all requests and accounts.',
    subject: '3 people wait for you', title: '3 people wait for you', line: 'You can answer them all in Backstage.', top: 'dawn', parts: [facts([['June', 'An account'], ['Pip', 'Emberline'], ['Sol', 'Night Ferry, in 4K']])], button: 'Answer them' },
  { number: 33, group: ADMIN, name: 'Something is broken', when: 'After 1 hour, once, and again when it works.', verdict: 'picked', why: 'You hear it before your friends tell you.',
    subject: 'Jellyfin doesn’t answer', title: 'Jellyfin doesn’t answer', line: 'Nobody can play anything right now.', top: 'night', parts: [facts([['Since', '14:10'], ['Tried', '12 times']])], button: 'Open Backstage' },


  { number: 45, group: NEWS, name: 'Your week', when: 'Fridays at 16:00. Empty parts stay out.', verdict: 'picked', why: '29 and 35 to 42 in one.',
    subject: 'Your week on Coast: Saltglass and 9 more', title: 'Your week on Coast', line: '26 December to 1 January', top: 'wall',
    parts: [numbers([['9', 'hours'], ['2', 'movies'], ['7', 'episodes']]),
      chapter('New this week', large('saltglass', 'Saltglass', 'Movie, 1 h 58 min') + posters([['emberline', 'Emberline', '2 h 11 min'], ['glasshouse-nine', 'Glasshouse Nine', '1 h 47 min'], ['paper-astronomers', 'Paper Astronomers', '1 season'], ['hollow-tide', 'Hollow Tide', '1 h 41 min'], ['parallax-motel', 'Parallax Motel', '2 seasons'], ['winterkeep', 'Winterkeep', '1 season'], ['low-sun', 'Low Sun', '1 h 36 min'], ['amber-route', 'The Amber Route', '2 h 4 min'], ['night-ferry', 'Night Ferry', '1 h 52 min']])),
      chapter('Leaving soon', list([['understory', 'Understory', 'Not watched for a year', '4 January', 'Keep it']])),
      chapter('Your shows', list([['kestrel-station', 'Kestrel Station', 'The Long Shift', 'S2 E6'], ['parallax-motel', 'Parallax Motel', 'Vacancy', 'S2 E1'], ['parallax-motel', 'Parallax Motel', 'Room 9', 'S2 E2'], ['winterkeep', 'Winterkeep', 'First Snow', 'S1 E8']])),
      chapter('Loved by friends', list([['low-sun', 'Low Sun', 'Ana, Theo and Pip', '5 out of 5'], ['hollow-tide', 'Hollow Tide', 'Sol and June', '4.5 out of 5'], ['night-ferry', 'Night Ferry', 'Rowan', '4.5 out of 5']])),
      chapter('For the weekend', list([['amber-route', 'The Amber Route', 'You’re halfway', '48 min left'], ['hollow-tide', 'Hollow Tide', 'Sol told you about it', '1 h 41 min']])),
      chapter('Coming up', days([['Fri', '1', [['Night Ferry', 'Party with Rowan, 20:00']]], ['Wed', '6', [['Kestrel Station', 'S2 E7'], ['Winterkeep', 'S1 E9']]], ['Thu', '7', [['Parallax Motel', 'S2 E3']]]]))], button: 'Open Coast' },
  { number: 46, group: NEWS, name: 'Your month', when: 'On the 1st, if you choose monthly instead.', verdict: 'picked', why: '45, with more to look back on.',
    subject: 'Your December on Coast', title: 'Your December', line: 'You watched the most on Sundays.', top: 'winterkeep',
    parts: [numbers([['42', 'hours'], ['9', 'movies'], ['31', 'episodes']]),
      chapter('Most watched', bars([['Kestrel Station', 100, '11 h'], ['Winterkeep', 64, '7 h'], ['Night Ferry', 36, '4 h'], ['Low Sun', 27, '3 h'], ['The Amber Route', 18, '2 h']])),
      chapter('New this month', large('saltglass', 'Saltglass', 'Movie, 1 h 58 min') + posters([['emberline', 'Emberline', '2 h 11 min'], ['glasshouse-nine', 'Glasshouse Nine', '1 h 47 min'], ['paper-astronomers', 'Paper Astronomers', '1 season'], ['hollow-tide', 'Hollow Tide', '1 h 41 min'], ['parallax-motel', 'Parallax Motel', '2 seasons'], ['winterkeep', 'Winterkeep', '1 season'], ['low-sun', 'Low Sun', '1 h 36 min'], ['amber-route', 'The Amber Route', '2 h 4 min'], ['night-ferry', 'Night Ferry', '1 h 52 min']]) + others([['Copper Weather', '1 h 44 min'], ['The Ninth Ferry', '2 h 6 min'], ['Small Hours', '1 season'], ['Marrow Lane', '1 h 38 min'], ['Orchard Row', '3 seasons'], ['Blue Meridian', '1 h 59 min'], ['A Quiet Engine', '1 h 29 min'], ['The Salt Road', '2 seasons'], ['Tin Harbour', '1 h 51 min'], ['Northlight', '1 season'], ['Paper Tigers Club', '1 h 35 min'], ['Halfway House', '4 seasons']])),
      chapter('Leaving soon', list([['understory', 'Understory', 'Not watched for a year', '4 January', 'Keep it']])),
      chapter('Your shows', list([['kestrel-station', 'Kestrel Station', '4 new episodes', 'S2 E3 to E6'], ['parallax-motel', 'Parallax Motel', '2 new episodes', 'S2 E1, E2'], ['winterkeep', 'Winterkeep', '8 new episodes', 'S1 E1 to E8']])),
      chapter('Loved by friends', list([['low-sun', 'Low Sun', 'Ana, Theo and Pip', '5 out of 5'], ['hollow-tide', 'Hollow Tide', 'Sol and June', '4.5 out of 5'], ['night-ferry', 'Night Ferry', 'Rowan', '4.5 out of 5']])),
      chapter('For a night in', list([['amber-route', 'The Amber Route', 'You’re halfway', '48 min left'], ['hollow-tide', 'Hollow Tide', 'Sol told you about it', '1 h 41 min']])),
      chapter('Coming in January', days([['Fri', '1', [['Night Ferry', 'Party with Rowan, 20:00']]], ['Sat', '9', [['Winterkeep', 'Last episode']]], ['Fri', '22', [['Glasshouse Nine', 'Part 2']]]]))], button: 'Open Coast' },
];

const cut = (files: Record<string, unknown>) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').at(-1)!.replace('.jpg', ''), String(url)]));
const art = cut(import.meta.glob('./art/*.jpg', { eager: true, query: '?inline', import: 'default' }));
/** The skies and the mark, as the emails that are built already carry them. */
const carried = Object.fromEntries((['dawn', 'dusk', 'night', 'clear', 'overcast'] as const).flatMap((sky) => letterParts({ subject: '', title: '', line: '', sky }).attachments.map(({ cid, contentType, content }) => [String(cid).replace('sky', sky), `data:${contentType};base64,${String(content)}`])));
export type Way = { day: boolean };
/** The email as a page, with its pictures put in and light or dark decided here instead of by the mail app. */
export function make({ subject, title, line: says, top, face, parts = [], ticket, button: press, after }: Email, { day }: Way) {
  const html = whole({ subject, picture: top, face: !!face, ticket: !!ticket, link: !!press, after, host: 'watch.example', choose: 'https://watch.example/', parts: [
    `${words('long', 'ink', safe(title), 'text-wrap:balance;', 'h1')}${space(NEST)}${words('read', 'soft', safe(says), 'text-wrap:balance;')}`, ...parts, press && button({ text: press, href: 'https://watch.example/' })] });
  const page = html.replace(/cid:([a-z-]+)/g, (_, cid: string) => (cid === 'face' ? face!.replaceAll('"', '&quot;').replaceAll("'", '&#39;') : art[cid] ?? art[`${ticket}-${cid}`] ?? carried[cid] ?? ''));
  return { ground: day ? '#ffffff' : '#000000', html: '', page: page.replace('(prefers-color-scheme:dark)', day ? 'not all' : 'all') };
}
export const groups = [FRIENDS, TITLES, YOU, ADMIN, NEWS];
