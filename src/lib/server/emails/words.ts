import { bars, days, facts, large, list, names, numbers, own, part, posters, ticket, type Day, type Line, type Message, type Pair, type Picture } from '../mail/pieces';

/**
 * What the emails someone chose say, all of them. The title says what it is and the line what to do. Numbers are digits, nothing is said twice, and every email
 * can be understood without opening Coast. Who sees what was settled before it comes here.
 */
export type Who = { name: string; /** As a square PNG in base64. */ face?: string };
/** A title with the pictures there are of it. */
export type Title = { name: string; /** What it is, like "Movie, 1 h 41 min". */ about: string; href: string; top?: Pair; ticket?: Pair; row?: Picture; poster?: Picture; wide?: Picture };
const count = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`;
/** Ana, Theo and Pip. More than are named are counted. */
export function people(all: string[], most = 3) {
  const some = all.length > most ? [...all.slice(0, most - 1), `${all.length - most + 1} more`] : all;
  return some.length > 1 ? `${some.slice(0, -1).join(', ')} and ${some.at(-1)}` : some[0] ?? '';
}
const lined = (all: Title[], more: (title: Title, i: number) => Partial<Line> = () => ({})) => list(all.map((title, i) => ({ name: title.name, line: title.about, picture: title.row, ...more(title, i) })));
const pictured = ({ top }: Title) => ({ top, sky: 'clear' as const });

/** `day` is short, for the subject. `when` is null while everyone can still choose, out of `choices`. */
export const partyLetter = (host: Who, { name, on, also, day, when, choices, date, long, href, look }: { name: string; /** What is on, when the party has a name of its own. */ on?: string; also: string[]; day: string; when: string | null; choices: number; date: string; long: string; href: string; look?: Title }): Message => ({
  subject: when ? `${host.name} planned a party for ${day}` : `${host.name} is planning a party`, title: `${host.name} ${when ? 'planned' : 'is planning'} a party`,
  line: also.length ? `${people(also)} ${also.length === 1 ? 'is' : 'are'} invited too.` : 'You’re the only one invited.', top: look?.top, ticket: look?.ticket, sky: 'dawn', face: host.face,
  pieces: [ticket({ above: when ?? `${choices} times to choose from`, big: name, left: on ?? (when ? date : 'Pick what suits you'), right: long })], link: { text: 'Say if you’re coming', href } });
export const soonLetter = ({ name, minutes, when, host, coming, long, href, look }: { name: string; minutes: number; when: string; /** Nothing for the host. */ host?: string; coming: string[]; long: string; href: string; look?: Title }): Message => {
  const starts = `starts in ${minutes >= 60 ? '1 hour' : count(minutes, 'minute', 'minutes')}`;
  return { subject: `${name} ${starts}`, title: starts.replace('s', 'S'), line: coming.length ? `${people(coming)} said ${coming.length === 1 ? 'yes' : 'they’re coming'}.` : 'Nobody else said yes yet.', top: look?.top, ticket: look?.ticket, sky: 'night',
    pieces: [ticket({ above: when, big: name, left: host ? `With ${host}` : 'Your party', right: long })], link: { text: 'Open the party', href } };
};
export const friendLetter = (who: Who, href: string): Message => ({ subject: `${who.name} wants to be friends`, title: `${who.name} wants to be friends`, line: 'You can say yes or no in Coast.', sky: 'dawn', face: who.face, link: { text: `Answer ${who.name}`, href } });
export const tipsLetter = (all: (Title & { from: string })[], href: string): Message => {
  const [one] = all, from = [...new Set(all.map((tip) => tip.from))];
  return all.length === 1 ? { subject: `${one!.from} thinks you’d like ${one!.name}`, title: `${one!.from} thinks you’d like this`, line: `${one!.name}${one!.about ? `, ${one!.about.charAt(0).toLowerCase()}${one!.about.slice(1)}` : ''}.`, ...pictured(one!), link: { text: `Open ${one!.name}`, href: one!.href } }
    : { subject: `${all.length} tips from ${people(from)}`, title: `${all.length} tips for you`, line: `From ${people(from)}.`, ...pictured(one!), pieces: [lined(all, (_, i) => ({ line: `From ${all[i]!.from}`, end: all[i]!.about.split(', ')[1] }))], link: { text: 'Open Coast', href } };
};
export const nearLetter = (friend: string, togo: number, show: Title, { season, episode, long }: { season: number; episode: number; long: string }): Message => ({
  subject: `${friend} is catching up on ${show.name}`, title: `${friend} is catching up`, line: 'Why not watch the next one together when they do?', ...pictured(show), ticket: show.ticket,
  pieces: [ticket({ above: `Season ${season}, episode ${episode}`, big: show.name, left: `${friend} has ${togo} to go`, right: long })], link: { text: `Plan it with ${friend}`, href: show.href } });

/** One answer, or several of the same kind that came together. `said` is why it has to wait. */
export const requestLetter = (how: 'ready' | 'approved' | 'waits', all: (Title & { on?: string; said?: string })[], href: string): Message => {
  const [one] = all, many = all.length > 1, name = many ? `${all.length} of your requests` : one!.name;
  const title = how === 'waits' ? `${name} ${many ? 'have' : 'has'} to wait` : `${name} ${many ? 'are' : 'is'} ${how}`;
  const line = how === 'waits' ? (!many && one!.said ? `“${one!.said}”` : 'You can ask again later.') : how === 'ready' ? (many ? 'You can watch them now.' : one!.on ? `You asked for it on ${one!.on}.` : 'You can watch it now.') : many ? 'You get another email when they’re ready.' : 'You get another email when it’s ready.';
  return { subject: title, title, line, ...pictured(one!), pieces: [many && lined(all, (_, i) => (all[i]!.said ? { line: `“${all[i]!.said}”` } : {}))],
    link: many ? { text: 'See your requests', href } : { text: how === 'ready' ? `Watch ${one!.name}` : how === 'waits' ? 'Ask again' : 'See your requests', href: how === 'approved' ? href : one!.href } };
};
export const laterLetter = (all: Title[], href: string): Message => {
  const [one] = all;
  return all.length === 1 ? { subject: `${one!.name} is here`, title: `${one!.name} is here`, line: 'You kept it for later.', ...pictured(one!), link: { text: `Open ${one!.name}`, href: one!.href } }
    : { subject: `${all.length} you kept for later are here`, title: `${all.length} for later are here`, line: 'You can watch them now.', ...pictured(one!), pieces: [lined(all)], link: { text: 'Open Later', href } };
};
export const endsLetter = (account: string, day: string, date: string, owner: string | undefined, tomorrow: boolean): Message => ({
  subject: `Your access to Coast ends ${tomorrow ? 'tomorrow' : `on ${day}`}`, title: tomorrow ? 'Your access ends tomorrow' : 'Your access ends soon', line: owner ? `Ask ${owner} to renew it.` : 'Ask whoever runs it to renew it.', sky: 'dusk',
  pieces: [facts([['Account', account], ['Ends', date]])], after: 'What you watched and rated stays.' });
/** `plays`: with this yes they can play, which they couldn't before. */
export const answerLetter = (by: string | undefined, yes: boolean, what: string, is: string | undefined, plays: boolean, href: string): Message => ({
  subject: yes ? (plays ? 'You can play on Coast now' : 'Your access changed') : `${what} has to wait`, title: yes ? (plays ? 'You can play now' : 'Your access changed') : `${what} has to wait`,
  line: `${by ?? 'An admin'} said ${yes ? 'yes' : 'no for now'}.`, sky: yes ? 'dawn' : 'overcast', pieces: [yes && facts([[what, is ?? 'Yes']])], link: { text: 'Open Coast', href } });
export const accountLetter = (service: string, href: string): Message => ({ subject: `${service} signed you out`, title: `${service} signed you out`, line: ['Jellyfin', 'Plex'].includes(service) ? 'You can’t play from it until you sign in.' : 'What you watch isn’t sent there until you sign in.', sky: 'overcast', link: { text: `Sign in to ${service}`, href }, after: 'Nothing is lost.' });
export const handoverLetter = (owner: Who, inside: number, until: string, href: string): Message => ({
  subject: `${owner.name} wants to hand you their home`, title: `${owner.name}’s home could be yours`, line: 'Look at what changes before you say yes.', sky: 'clear', face: owner.face, pieces: [facts([['People in it', String(inside)], ['Answer before', until]])], link: { text: 'Take a look', href } });
export const joinLetter = (owner: Who, inside: number, until: string, href: string): Message => ({
  subject: `${owner.name} asks you to join their home`, title: `Join ${owner.name}’s home?`, line: 'You keep your own account and what you watched.', sky: 'dawn', face: owner.face, pieces: [facts([['People in it', String(inside)], ['Answer before', until]])], link: { text: `Answer ${owner.name}`, href } });
export const noticeLetter = (from: Who, says: { title: string; body: string }, picks: Title[], href: string): Message => {
  const shown = picks.flatMap(({ name, poster }) => (poster ? [{ name, line: '', picture: poster }] : [])), rest = picks.filter(({ poster }) => !poster).map(({ name }) => ({ name, line: '' }));
  return { subject: says.title, title: says.title, line: `From ${from.name}, who runs it.`, sky: 'night', face: from.face, pieces: [!!says.body.trim() && own(says.body.trim()), picks.length > 0 && part(`${from.name}’s picks`, [shown.length > 0 && posters(shown), rest.length > 0 && names(rest)])], link: { text: 'Open Coast', href } };
};
export const automationLetter = (says: { title: string; body?: string }, from: string | undefined, about: Title | undefined, href: string): Message => ({
  subject: says.title, title: says.title, line: from ? `From your automation “${from}”.` : 'From one of your automations.', ...(about ? pictured(about) : { sky: 'clear' as const }), pieces: [!about && !!says.body && own(says.body), about && lined([about], () => (says.body && says.body !== about.name ? { line: says.body } : {}))],
  link: about ? { text: `Open ${about.name}`, href: about.href } : { text: 'Open Coast', href } });
export const waitingLetter = (all: [who: string, what: string][], href: string): Message => {
  const who = new Set(all.map(([name]) => name)).size, title = who === 1 ? `${all[0]![0]} waits for you` : `${who} people wait for you`, most = 12;
  return { subject: title, title, line: `You can answer ${all.length === 1 ? 'it' : 'them all'} in Backstage.`, sky: 'dawn', pieces: [facts([...all.slice(0, most), ...(all.length > most ? [['And', `${all.length - most} more`] as [string, string]] : [])])], link: { text: all.length === 1 ? 'Answer' : 'Answer them', href } };
};
export const troubleLetter = (title: string, line: string, since: string, href: string): Message => ({ subject: title, title, line, sky: 'night', pieces: [facts([['Since', since]])], link: { text: 'Open Backstage', href } });
export const worksLetter = (what: string, from: string, to: string): Message => ({ subject: `${what} works again`, title: `${what} works again`, line: 'There’s nothing to do.', sky: 'dawn', pieces: [facts([['Broke', from], ['Works since', to]])] });

/** Everything that goes into a newsletter. A part with nothing in it is left out, and nothing sends anyone elsewhere for the rest. */
export type News = {
  every: 'week' | 'month';
  /** The days it is about, and for a month its name and the one that comes. */
  span: string; month?: string; next?: string; /** The day most was watched on, like "Sundays". */ most?: string;
  hours: number; movies: number; episodes: number;
  watched: { name: string; minutes: number }[];
  fresh: Title[]; /** How many more there are than an email can hold. */ beyond: number;
  leaving: (Title & { until: string; act: string })[];
  shows: { title: Title; line: string; end: string }[];
  loved: (Title & { by: string[]; stars: number })[];
  tonight: (Title & { why: string; end: string })[];
  coming: Day[];
  wall?: Pair; href: string;
};
/** by hand: Gmail cuts off what is longer than 102 KB, and what the round puts round it is short */
const LONGEST = 98_000;
/** The newsletter as long as an email may be. Of a very full month the last names are only counted, and after them the last days. */
export function fittingNews(news: News): Message {
  for (let now = news; ;) {
    const letter = newsLetter(now);
    if ((letter.pieces ?? []).reduce((sum, piece) => sum + (piece ? Buffer.byteLength(piece.html) : 0), 6000) <= LONGEST) return letter;
    if (now.fresh.length > 16) now = { ...now, fresh: now.fresh.slice(0, -6), beyond: now.beyond + Math.min(6, now.fresh.length) };
    else if (now.coming.length > 3) now = { ...now, coming: now.coming.slice(0, -1) };
    else return letter;
  }
}
export const hoursOf = (minutes: number) => (minutes >= 60 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes)} min`);
export function newsLetter(news: News): Message {
  const { every, fresh, beyond } = news, week = every === 'week', most = 9;
  // The first one with a wide picture leads, then posters. What has none, and what is left of a full month, stands there by name.
  const first = fresh.find(({ wide }) => wide), others = fresh.filter((one) => one !== first), shown = others.filter(({ poster }) => poster).slice(0, most), rest = others.filter((one) => !shown.includes(one)), short = (about: string) => about.replace(/^(?:Movie|Show), /, '');
  const all = fresh.length + beyond, about = { name: week ? 'Your week on Coast' : `Your ${news.month}`, subject: week ? 'Your week on Coast' : `Your ${news.month} on Coast` };
  const chapter = (title: string, inside: Parameters<typeof part>[1]) => part(title, inside, true);
  return {
    subject: week && fresh.length ? `${about.subject}: ${(first ?? fresh[0]!).name}${all > 1 ? ` and ${all - 1} more` : ''}` : about.subject, title: about.name, line: !week && news.most ? `You watched the most on ${news.most}.` : news.span, top: news.wall, sky: 'dusk',
    pieces: [
      news.movies + news.episodes > 0 && numbers([[String(news.hours), news.hours === 1 ? 'hour' : 'hours'], [String(news.movies), news.movies === 1 ? 'movie' : 'movies'], [String(news.episodes), news.episodes === 1 ? 'episode' : 'episodes']]),
      !week && news.watched.length > 0 && chapter('Most watched', [bars(news.watched.map(({ name, minutes }) => ({ name, much: minutes, says: hoursOf(minutes) })))]),
      fresh.length > 0 && chapter(`New this ${every}`, [first && large({ name: first.name, line: first.about, picture: first.wide! }), shown.length > 0 && posters(shown.map(({ name, about, poster }) => ({ name, line: short(about), picture: poster! }))),
        rest.length > 0 && names([...rest.map(({ name, about }) => ({ name, line: short(about) })), ...(beyond ? [{ name: `And ${beyond} more`, line: 'Too many for one email' }] : [])])]),
      news.leaving.length > 0 && chapter('Leaving soon', [lined(news.leaving, (_, i) => ({ line: 'Nobody has watched it', end: news.leaving[i]!.until, act: { text: 'Keep it', href: news.leaving[i]!.act } }))]),
      news.shows.length > 0 && chapter('Your shows', [list(news.shows.map(({ title, line, end }) => ({ name: title.name, line, end, picture: title.row })))]),
      news.loved.length > 0 && chapter('Loved by friends', [lined(news.loved, (_, i) => ({ line: people(news.loved[i]!.by), end: `${news.loved[i]!.stars} out of 5` }))]),
      news.tonight.length > 0 && chapter(week ? 'For the weekend' : 'For a night in', [lined(news.tonight, (_, i) => ({ line: news.tonight[i]!.why, end: news.tonight[i]!.end }))]),
      news.coming.length > 0 && chapter(week ? 'Coming up' : `Coming in ${news.next}`, [days(news.coming)]),
    ], link: { text: 'Open Coast', href: news.href },
  };
}
