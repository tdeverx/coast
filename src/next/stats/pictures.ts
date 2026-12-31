// What each number about a title is drawn as. Every one is only there with enough to show. Nothing is asked from here, and nothing is a look.
import type { GraphForm } from 'coastal';
import { written } from 'coastal/plain';
import type { Stats, Time } from '#lib/stats/model.js';
import { day, lasting, many, weekday } from '../when';
import { asLong, backAgain, beside, dated, daysOf, dollars, faceOf, nameOf, partOf, placed, shortly, spelled, type Crowd } from './says';

/** One of them. `label`: what it is called where someone chooses between them. `paces`: the same at another speed. */
export type Drawing = { id: string; label: string; form: GraphForm; paces?: { value: string; label: string; form: GraphForm }[] };
type Maybe = Drawing | undefined;
export const some = (all: Maybe[]): Drawing[] => all.filter((one): one is Drawing => !!one);
const sum = (all: number[]) => all.reduce((one, other) => one + other, 0), clamp = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n));
/** by hand: as many years, lines on a card, people, episodes or issues as there is room for in one drawing */
const YEARS = 8, LINES = 8, PEOPLE = 6, WALL = 60, STOPS = 80, PILE = 40, SHELF = 12, PRINTS = 5;
/** So many of a long row, with `at` in about the middle. Answers where they begin. */
const from = (length: number, room: number, at: number) => clamp(Math.floor(at - room / 2), 0, Math.max(0, length - room));

/** In which years. `one`: what there were so many of. */
export function years(all: Stats['years'], arts: string[], one: string, movie = false): Maybe {
  if (all.length < 2) return;
  const first = all[0]!.year, last = all.at(-1)!.year, times = sum(all.map((year) => year.times));
  return { id: 'years', label: 'Years', form: {
    as: 'years', says: movie ? { big: many(times, 'time'), line: `First in ${first}, last in ${last}` } : { big: `${all.length} different years`, line: `First in ${first}, last in ${last}` },
    parts: all.slice(-YEARS).map(({ year, times }, i) => ({ text: String(year), art: arts[i % (arts.length || 1)], big: String(year), line: many(times, one) })),
  } };
}
/** A line for every time. `moment`: it is over on the day it begins, like a movie. */
export function card(all: Time[], crowd: Crowd, art: string | undefined, moment = false, now = new Date()): Maybe {
  const lines = all.slice(-LINES);
  if (lines.length < 2) return;
  const own = all.filter(({ who }) => who === undefined), last = own.at(-1), days = last && daysOf(last), others = new Set(all.flatMap(({ who }) => who ?? [])).size;
  const took = (one: Time) => { const n = daysOf(one); return n === undefined ? undefined : many(n, 'day'); };
  return { id: 'card', label: 'Card', form: {
    as: 'card', art,
    says: !last ? { big: `${many(others, 'friend')} before you`, line: 'Your name is not on it yet' }
      : { big: own.length > 1 ? `Your ${placed(own.length).toLowerCase()} time` : last.open ? 'Not back yet' : days && days > 1 ? `Yours for ${days} days` : 'Your first time', line: last.open ? `You began ${last.from ? `on ${day(last.from, now)}` : 'a while ago'}` : days && days > 1 ? `It took you ${days} days, until ${day(last.to!, now)}` : `On ${day((last.to ?? last.from)!, now)}` },
    parts: lines.map((one) => {
      const { who, from, to, open, stars } = one, name = nameOf(crowd, who), begun = from ?? to!;
      return { who: faceOf(crowd, who), from: moment ? dated(to!, now).replace(/ ’\d+$/, '') : dated(begun, now), to: moment ? String(new Date(to!).getFullYear()) : open ? 'Still in it' : from && to ? dated(to, now) : '', open, stars, big: stars ? `${stars} of 5 stars` : open ? 'Still in it' : 'No stars yet', line: [name, moment ? undefined : took(one)].filter(Boolean).join(', ') };
    }),
  } };
}
/** What it cost inside what it made. */
export function money(of: { cost: number; made: number } | undefined, art?: string): Maybe {
  if (!of) return;
  const { cost, made } = of, parts = [{ much: made, label: dollars(made), big: `It made ${dollars(made)}`, line: 'In cinemas' }, { much: cost, label: dollars(cost), big: `It cost ${dollars(cost)}`, line: 'To make' }];
  return { id: 'share', label: 'Money', form: { as: 'within', art, says: { big: backAgain(cost, made), line: `It cost ${dollars(cost)} and made ${dollars(made)}` }, parts: made >= cost ? parts : parts.reverse() } };
}
/** How much of all of it this was. `says`: an amount in words, `all`: what all of it is. */
export function share(of: Stats['share'], words: { one: string; says: (much: number) => string; this: string; all: string }, art?: string): Maybe {
  if (!of || of.mine <= 0 || of.mine / of.all < 0.002 || of.mine / of.all > 0.98) return; // by hand: a dot, or all there is, says nothing
  const { mine, all } = of;
  return { id: 'share', label: 'Share', form: { as: 'within', art, says: { big: partOf(mine, all, words.one), line: `${words.says(mine)} of all ${words.says(all)} ${words.all}` }, parts: [{ much: all, label: words.says(all), big: words.says(all), line: `All ${words.all}` }, { much: mine, label: words.says(mine), big: words.says(mine), line: words.this }] } };
}
/** Who has the most. `one`: what is counted. */
export function scores(all: { who?: string; much: number }[], crowd: Crowd, one: string): Maybe {
  if (all.length < 2) return;
  const at = all.findIndex(({ who }) => who === undefined), top = all.slice(0, PEOPLE), before = all[at - 1], after = all[at + 1], much = (at: number) => all[at]!.much;
  const says = at < 0 ? { big: `${nameOf(crowd, all[0]!.who)} leads`, line: `With ${many(much(0), one)}` } : { big: `${placed(at + 1)} place`, line: before ? (before.much === much(at) ? `As many as ${nameOf(crowd, before.who)}` : `${many(before.much - much(at) + 1, `more ${one}`)} and you are past ${nameOf(crowd, before.who)}`) : after!.much === much(at) ? `As many as ${nameOf(crowd, after!.who)}` : `${nameOf(crowd, after!.who)} is ${many(much(at) - after!.much, one)} behind` };
  return { id: 'scores', label: 'Most', form: { as: 'scores', says, parts: top.map(({ who, much }) => ({ who: faceOf(crowd, who), much: much.toLocaleString('en-GB'), you: who === undefined, big: many(much, one), line: nameOf(crowd, who) })) } };
}

/** An episode or an issue in its row, with only as much of it as may be told. */
export type Part = { id: string; name: string; art?: string; seen: boolean };
/** Which part each friend is in now: after the last one they finished, or some of the way into one. */
type Place = { who: string; at: number; far: number; done: boolean };
function placesOf(on: NonNullable<Stats['on']>, parts: Part[]): Place[] {
  const furthest = new Map<string, Place>();
  for (const { who, in: part, far } of on) {
    const i = parts.findIndex(({ id }) => id === part);
    if (i < 0) continue;
    const over = far >= 1, done = over && i === parts.length - 1, place = { who, at: over && !done ? i + 1 : i, far: over ? (done ? 0.99 : 0) : far, done }, had = furthest.get(who); // by hand: at the very end of the last one
    if (!had || place.at + place.far > had.at + had.far) furthest.set(who, place);
  }
  return [...furthest.values()];
}
/** `reach`: where you are, in parts. */
const standing = (places: Place[], reach: number, crowd: Crowd) => places.map(({ who, at, done }) => ({ name: nameOf(crowd, who), ahead: at - Math.floor(reach), done }));

/** The way through a show, with everyone on it. */
export function road(parts: Part[], reach: number, on: Stats['on'], crowd: Crowd): Maybe {
  const places = placesOf(on ?? [], parts);
  if (parts.length < 3 || !places.length) return;
  const you = Math.min(parts.length - 1, Math.floor(reach)), begins = from(parts.length, STOPS, you), shown = parts.slice(begins, begins + STOPS), put = (at: number) => clamp(at - begins, 0, shown.length - 1);
  return { id: 'road', label: 'Everyone', form: {
    as: 'road', says: beside(standing(places, you, crowd), reach >= parts.length ? 'You have seen all of it' : `You are at ${parts[you]!.name.charAt(0).toLowerCase()}${parts[you]!.name.slice(1)}`),
    you: put(you), on: [{ who: crowd.me, at: put(you) }, ...places.map(({ who, at }) => ({ who: faceOf(crowd, who), at: put(at) }))],
    parts: shown.map(({ name, art, seen }) => ({ art, big: name, line: seen ? 'You have seen it' : 'Still ahead of you' })),
  } };
}
/** When someone is done who sees so many a day. `season`: what is left of the show is too much to lay out, so this is only what is left of the season. */
export function nights(left: (Part & { minutes: number })[], season?: string, now = new Date()): Maybe {
  const count = left.length, least = Math.max(1, Math.ceil(count / 14)); // by hand: two weeks fit beside each other
  if (count < 2 || least > 6) return; // by hand: nobody plans more than six a day
  const minutes = Math.round(sum(left.map((one) => one.minutes))), on = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  const form = (each: number): GraphForm => {
    const last = Math.ceil(count / each) - 1, when = last === 0 ? 'today' : last === 1 ? 'tomorrow' : `on ${last < 7 ? weekday(on(last)) : written(on(last), { day: 'numeric', month: 'long' })}`;
    return { as: 'nights', each, days: Array.from({ length: Math.max(7, last + 1) }, (_, n) => weekday(on(n), 'short')), says: { big: `Done ${when}`, line: `${many(count, 'episode')} left${season ? ` in ${season}` : ''}${minutes ? `, ${lasting(minutes)}` : ''}` }, parts: left.map(({ art, name }, i) => { const n = Math.floor(i / each); return { art, big: n ? weekday(on(n)) : 'Today', line: name }; }) };
  };
  const paces = [least, least + 1, least + 2].filter((each, i, all) => each <= 6 && (!i || Math.ceil(count / each) < Math.ceil(count / all[i - 1]!))).map((each) => ({ value: String(each), label: `${each} a day`, form: form(each) }));
  return { id: 'nights', label: 'When you’re done', form: paces[0]!.form, paces: paces.length > 1 ? paces : undefined };
}
/** Every episode someone gave stars, as large as those. */
export function wall(parts: Part[], stars: Record<string, number> = {}): Maybe {
  const all = parts.filter(({ id }) => stars[id]).slice(-WALL), given = all.map(({ id }) => stars[id]!);
  if (all.length < 3) return;
  const most = Math.max(...given), least = Math.min(2.5, ...given), best = all.filter(({ id }) => stars[id] === most); // by hand: whoever only gives high stars still sees which were lower
  return { id: 'wall', label: 'Your stars', form: {
    as: 'wall', says: { big: `${(Math.round((sum(given) / given.length) * 10) / 10)} on average`, line: best.length === 1 ? `Best of all: ${best[0]!.name}` : `${best.length} episodes got ${most === 5 ? 'all five' : most}` },
    parts: all.map(({ id, art, name }) => ({ art, much: (stars[id]! - least) / (5 - least), label: String(stars[id]), big: `${stars[id]} of 5 stars`, line: name })),
  } };
}
/** All the time together, made of what it was spent on. */
export function made(minutes: number, arts: string[]): Maybe {
  if (minutes < 120 || !arts.length) return; // by hand: less than two hours is nothing to look back on
  return { id: 'made', label: 'All your time', form: { as: 'made', arts, text: shortly(minutes), says: { big: asLong(minutes), line: `${spelled(minutes)} in all` }, parts: [] } };
}

export type Tune = { name: string; seconds: number; plays: number };
/** A record three ways: its rings, its songs by how often, and all of it as one wave. */
export function songs(all: Tune[], art?: string): Drawing[] {
  const plays = sum(all.map((one) => one.plays)), most = Math.max(...all.map((one) => one.plays)), top = all.find((one) => one.plays === most);
  if (all.length < 3 || !plays || !top) return [];
  const long = all.every(({ seconds }) => seconds) ? (one: Tune) => one.seconds : () => 1, least = all.reduce((one, other) => (other.plays < one.plays ? other : one)), skips = least.plays < most / 4; // by hand: from when on one is left out
  const parts = all.map((one, i) => ({ big: many(one.plays, 'play'), line: `${i + 1}. ${one.name}`, name: one.name, long: long(one), much: one.plays / most })), heard = parts.filter(({ much }) => much).sort((one, other) => other.much - one.much).slice(0, 16), n = Math.round(plays / most); // by hand: as many names as can be read
  return some([
    { id: 'record', label: 'Grooves', form: { as: 'record', art, says: { big: many(plays, 'play'), line: `Most of all ${top.name}, ${many(most, 'time')}` }, parts } },
    heard.length > 2 ? { id: 'names', label: 'Songs', form: { as: 'names', art, says: { big: top.name, line: n > 1 ? `One play in ${n} is this song` : 'Almost every play is this song' }, parts: parts.filter((one) => heard.includes(one)) } } : undefined,
    { id: 'wave', label: 'Loud and quiet', form: { as: 'wave', art, says: skips ? { big: `You skip ${least.name}`, line: `${top.name} is the loudest` } : { big: 'You play all of it', line: `${top.name} the most, ${least.name} the least` }, parts } },
  ]);
}
/** by hand: how many dots across, so that one play is one dot and there is always a next picture to fill */
const SIZES = [10, 15, 20, 25, 30, 35, 45, 60];
export function dots(plays: number, art?: string): Maybe {
  if (plays < 10 || !art) return;
  const across = SIZES.find((n) => n * n > plays) ?? 60, whole = across * across, left = Math.max(0, whole - plays), part = plays / whole;
  return { id: 'dots', label: 'Every play', form: { as: 'dots', art, across, have: Math.min(whole, plays), says: { big: !left ? 'The cover is whole' : part > 0.75 ? 'Nearly there' : part > 0.5 ? 'More than half' : `${many(plays, 'dot')}`, line: left ? `${many(plays, 'play')}. ${left.toLocaleString('en-GB')} more and the cover is whole` : many(plays, 'play') }, parts: [] } };
}
/** Where a record leads. */
export function flows(after: NonNullable<Stats['after']>, art?: string): Maybe {
  if (after.length < 2) return;
  return { id: 'flows', label: 'What comes next', form: { as: 'flows', art, says: { big: after[0]!.name, line: `Comes next most often, ${many(after[0]!.times, 'time')} right after this one` }, parts: after.map(({ name, art, times }) => ({ art, much: times, big: name, line: `${many(times, 'time')} right after this one` })) } };
}

/** How far someone is in one book. */
export function block(at: number, of: number, art?: string): Maybe {
  if (at < 1 || at >= of || of < 20) return;
  const each = Math.max(20, Math.ceil(of / 400) * 10), parts = Array.from({ length: Math.ceil(of / each) }, (_, i) => ({ from: i * each, to: Math.min(of, (i + 1) * each) })); // by hand: about forty parts can be pointed at
  return { id: 'block', label: 'Pages', form: { as: 'block', art, at, of, label: `Page ${at}`, says: { big: `${many(of - at, 'page')} to go`, line: `You are on page ${at} of ${of}` }, parts: parts.map(({ from, to }) => ({ from, to, big: from + 1 === to ? `Page ${to}` : `Pages ${from + 1} to ${to}`, line: to <= at ? 'You read these' : from < at ? 'You are in these' : 'Still ahead of you' })) } };
}
/** One of a series, with how much of it someone read. */
export type Volume = Part & { far: number; pages?: number };
/** A series of books, filled up as far as someone is. */
export function shelf(all: Volume[], reach: number, on: Stats['on'], crowd: Crowd): Maybe {
  const places = placesOf(on ?? [], all);
  if (all.length < 2 || !(reach > 0 || places.length)) return;
  const begins = from(all.length, SHELF, reach), shown = all.slice(begins, begins + SHELF), within = ({ at }: { at: number }) => at >= begins && at < begins + SHELF, at = Math.min(all.length - 1, Math.floor(reach)), left = all.filter(({ far }) => far < 1);
  const pages = left.every((one) => one.pages) ? Math.round(sum(left.map((one) => one.pages! * (1 - one.far)))) : 0, [first] = places.length ? [beside(standing(places, reach, crowd), '')] : [];
  return { id: 'shelf', label: 'The series', form: {
    as: 'filled', says: { big: !left.length ? 'You read all of it' : pages ? `${many(pages, 'page')} to go` : `${many(left.length, 'book')} to go`, line: first?.big ?? `${all.length - left.length} of ${all.length} read` },
    on: [{ who: crowd.me, at, far: reach >= all.length ? 1 : reach - at }, ...places.map(({ who, at, far }) => ({ who: faceOf(crowd, who), at, far }))].filter(within).map((one) => ({ ...one, at: one.at - begins })),
    parts: shown.map(({ name, art, far }) => ({ art, far, big: name, line: far >= 1 ? 'You read it' : far ? `${Math.round(far * 100)}% read` : 'Still ahead of you' })),
  } };
}
/** The issues around where someone is, on their way to print. */
export function prints(all: Volume[], reach: number, page?: { at: number; of: number }): Maybe {
  if (!all.length || reach <= 0 || reach >= all.length) return;
  const begins = from(all.length, PRINTS, Math.floor(reach) + 1), now = all[Math.floor(reach)]!;
  return { id: 'prints', label: 'Your page', form: { as: 'printed', says: { big: page?.at ? `Page ${page.at} of ${page.of}` : `${now.name} is next`, line: `${page?.at ? `${now.name}. ` : ''}The dots are what you have not read yet` }, parts: all.slice(begins, begins + PRINTS).map(({ name, art, far }) => ({ art, far, big: name, line: far >= 1 ? 'You read it' : far ? `${Math.round(far * 100)}% read` : 'Still ahead of you' })) } };
}
/** The time in each issue, as a page of a comic. */
export function panels(all: Volume[], spent: Record<string, number> = {}): Maybe {
  const read = all.filter(({ id }) => spent[id]).slice(-24); // by hand: as many panels as a page has room for
  if (read.length < 3) return;
  const top = read.reduce((one, other) => (spent[other.id]! > spent[one.id]! ? other : one));
  return { id: 'panels', label: 'Your time', form: { as: 'panels', says: { big: shortly(sum(read.map(({ id }) => spent[id]!))), line: `${top.name} held you longest` }, parts: read.map(({ id, art, name }) => ({ art, much: spent[id]!, big: many(spent[id]!, 'minute'), line: name })) } };
}
/** The run as one pile with everyone's bookmark in it. */
export function marks(all: Volume[], reach: number, on: Stats['on'], crowd: Crowd): Maybe {
  const places = placesOf(on ?? [], all);
  if (all.length < 3 || !places.length) return;
  const begins = from(all.length, PILE, reach), shown = all.slice(begins, begins + PILE), put = (at: number, far: number) => (at < begins ? { at: 0, far: 0 } : at >= begins + PILE ? { at: shown.length - 1, far: 0.99 } : { at: at - begins, far }), at = Math.min(all.length - 1, Math.floor(reach)); // by hand: at the edge
  return { id: 'marks', label: 'Bookmarks', form: {
    as: 'marks', says: beside(standing(places, reach, crowd), reach >= all.length ? 'You read all of it' : `You are in ${all[at]!.name.charAt(0).toLowerCase()}${all[at]!.name.slice(1)}`), you: reach - begins,
    on: [{ who: crowd.me, ...put(at, Math.min(0.99, reach - at)) }, ...places.map(({ who, at, far }) => ({ who: faceOf(crowd, who), ...put(at, far) }))],
    parts: shown.map(({ name, art, far }) => ({ art, big: name, line: far >= 1 ? 'You read it' : far ? 'You are in it' : 'Still ahead of you' })),
  } };
}

export type Ends = { story?: number; extras?: number; all?: number };
/** The ends a game has, in hours, the nearest first. Two that are as far are one. */
const endsOf = ({ story, extras, all }: Ends) => ([['The story', story], ['With the extras', extras], ['Everything', all]] as const).flatMap(([name, minutes]) => (minutes ? [{ name, at: Math.max(1, Math.round(minutes / 60)) }] : [])).filter((one, i, some) => !some.slice(0, i).some(({ at }) => at >= one.at));
/** How far it still is to each of them. */
export function gates(lengths: Ends, minutes: number, art?: string): Maybe {
  const at = minutes / 60, all = endsOf(lengths), next = all.find((one) => one.at > at);
  if (!next || !minutes && all.length < 2) return;
  const so = many(Math.floor(at), 'hour'), away = (to: number) => many(Math.max(1, Math.round(to - at)), 'hour');
  return { id: 'gates', label: 'The way there', form: { as: 'gates', art, from: at, says: { big: `${away(next.at)} to ${next === all[0] ? 'the end' : 'go'}`, line: minutes < 60 ? 'You have only just begun' : next === all[0] ? `You are ${so} in` : `You are ${so} in, past ${all[all.indexOf(next) - 1]!.name.toLowerCase()}` }, parts: all.map((one) => ({ at: one.at, label: `${one.at}h`, big: one.at > at ? `${away(one.at)} from here` : 'Behind you', line: one.name })) } };
}
/** A mountain with everyone as far up as they got. */
export function ridge(lengths: Ends, all: { who?: string; much: number }[], crowd: Crowd, art?: string): Maybe {
  const tops = endsOf(lengths), high = all.slice(0, LINES).sort((one, other) => one.much - other.much).map(({ who, much }) => ({ who, much, hours: Math.floor(much / 60) })), you = high.find(({ who }) => who === undefined), top = high.findLast(({ who }) => who !== undefined);
  if (!tops.length || !top) return;
  const end = tops[0]!.at, name = nameOf(crowd, top.who), ahead = top.hours - (you?.hours ?? 0), past = (hours: number) => tops.findLast(({ at }) => hours >= at)?.name;
  return { id: 'ridge', label: 'Everyone', form: {
    as: 'ridge', art, says: { big: top.hours >= end ? `${name} is past the end` : ahead > 0 ? `${name} is ${many(ahead, 'hour')} ahead` : ahead < 0 ? `You are ${many(-ahead, 'hour')} ahead` : `${name} is with you`, line: you ? `You are ${many(you.hours, 'hour')} up` : 'You are still at the foot' },
    tops: tops.map((one) => ({ ...one, label: `${one.at}h` })), parts: high.map(({ who, much, hours }) => ({ who: faceOf(crowd, who), at: much / 60, you: who === undefined, big: `${nameOf(crowd, who)}, ${many(hours, 'hour')}`, line: past(hours) ? `Past ${past(hours)!.toLowerCase()}` : `${many(end - hours, 'hour')} from the end of the story` })),
  } };
}
