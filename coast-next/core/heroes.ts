// What the top of a page says about a book, a comic, an album, someone who makes music, a game or a collection. No looks in here.
import type { Featured } from '../../coastal';
import * as pool from '../row-styles/pool';
import { albums, collectionOf, hours, issuesOf, longOf, nextIn, placeOf, prizesOf, read, reading, recordsOf, seenIn, seriesOf, since, songsOf, thick, type Album, type Book, type Game, type Issue, type Run } from './media';

export const bookHero = (one: Book, heard = false): Featured => {
  const series = seriesOf(one);
  return { id: one.id, name: one.name, cover: { art: one.art, thick: thick(one) }, tint: one.tint, path: one.series ? `${one.series}, book ${one.part}` : one.by, facts: [...(one.series ? [one.by] : []), String(one.year), `${one.pages} pages`, `${one.hours} hours to listen to`, ...(series.length > 1 ? [`${series.filter(read).length} of ${series.length} read`] : [])], note: heard ? 'Listening now' : reading(one) ? placeOf(one) : read(one) ? 'You read this one' : undefined };
};
export const runHero = (run: Run, issue: Issue = issuesOf(run)[nextIn(run) - 1]!): Featured => {
  const all = issuesOf(run), next = nextIn(run), says = issue.arc ? `${issue.arc}, ${issue.name.toLowerCase()}` : undefined;
  return { id: run.id, name: run.name, cover: { art: issue.art ?? run.art, as: 'comic' }, tint: issue.tint ?? run.tint, path: `Issue ${issue.number}`, facts: [...(says ? [says] : []), String(issue.year), '22 pages', `${next - 1} of ${all.length} read`], note: issue.number < next ? 'You read this one' : issue.number === next && next > 1 ? 'Page 9 of 22' : undefined };
};
export const albumHero = (one: Album): Featured => ({ id: one.id, name: one.name, cover: { art: one.art, as: 'record' }, tint: one.tint, path: one.by, facts: [String(one.year), songsOf(one).length === 1 ? '1 song' : `${songsOf(one).length} songs`, longOf(one)], note: `Played ${9 + (albums.indexOf(one) * 7) % 40} times` });
export const artistHero = ({ id, name, art }: { id: string; name: string; art?: string }): Featured => { const all = recordsOf(name); return { id, name, face: { name, art }, wall: all.map(({ art }) => art), facts: [all.length === 1 ? '1 record' : `${all.length} records`] }; };
export const gameHero = (one: Game): Featured => { const prizes = prizesOf(one); return { id: one.id, name: one.name, logo: one.logo, art: one.wide, tint: one.tint, facts: [String(one.year), ...(one.hours ? [`${hours(one.hours)} played`] : []), `${prizes.filter(({ done }) => done).length} of ${prizes.length} achievements`], note: one.hours ? [since(one.days), one.left && `about ${hours(one.left)} to go`].filter(Boolean).join(', ') : `About ${hours(one.left)}` }; };
export const collectionHero = (name?: string): Featured => { const { name: own, story, titles } = collectionOf(name), first = titles.find(({ wide }) => wide) ?? titles[0]!; return { id: own, name: own, art: first.large ?? pool.wideOf(first), tint: first.tint ?? undefined, story, facts: ['Collection', `${titles.length} titles`], note: `${seenIn(titles.length)} of ${titles.length} seen` }; };
