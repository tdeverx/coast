import type { Component } from 'svelte';
import type { Featured, IconName } from '../../coastal';
import { album, book, game, issues, movie, show, tracks } from './lib';

const files = import.meta.glob('./ideas/*.svelte', { eager: true, import: 'default' }) as Record<string, Component>;
/** Their files start with their number. */
const ideas = (first: number, more: number[] = []) => Object.entries(files).map(([path, idea]) => ({ no: Number(path.match(/(\d+)/)![1]), idea })).filter(({ no }) => (no >= first && no < first + 10) || more.includes(no)).sort((a, b) => a.no - b.no);
type Kind = { value: string; label: string; icon: IconName; does: string; head: Featured; /** What came later has the numbers from 61 on. */ ideas: { no: number; idea: Component }[] };
export const kinds: Kind[] = [
  { value: 'movie', label: 'Movies', icon: 'film', does: 'Watch again', head: { id: 'movie', name: movie.name, logo: movie.logo, art: movie.large, tint: movie.tint, facts: ['Movie', String(movie.year), '2h 21m', movie.certificate], story: movie.story, note: 'Seen 4 times' }, ideas: ideas(1, [61, 62]) },
  { value: 'show', label: 'Shows', icon: 'tv', does: 'Resume', head: { id: 'show', name: show.name, logo: show.logo, art: show.large, tint: show.tint, facts: ['Show', String(show.year), '2 seasons', show.certificate], story: show.story, note: 'Season 2, episode 3' }, ideas: ideas(11, [63, 64]) },
  { value: 'music', label: 'Music', icon: 'music', does: 'Play', head: { id: 'music', name: album.name, path: album.by, cover: { art: album.art, as: 'record' }, facts: [String(album.year), `${tracks.length} songs`, '56 min'], note: 'Played 841 times' }, ideas: ideas(21, [65, 66]) },
  { value: 'book', label: 'Books', icon: 'book', does: 'Read on', head: { id: 'book', name: book.name, path: `${book.series}, book ${book.part}`, cover: { art: book.art, as: 'book', thick: 0.45 }, facts: [book.by, String(book.year), `${book.pages} pages`], note: 'Page 168' }, ideas: ideas(31) },
  { value: 'comic', label: 'Comics', icon: 'comic', does: 'Read on', head: { id: 'comic', name: 'Young Avengers', path: 'Issue 4', cover: { art: issues[3]!.art, as: 'comic', thick: 0 }, facts: ['Sidekicks, part 4', '2005', '22 pages'], note: 'Page 9 of 22' }, ideas: ideas(41, [67, 68]) },
  { value: 'game', label: 'Games', icon: 'gamepad', does: 'Play on Steam', head: { id: 'game', name: game.name, logo: game.logo, art: game.wide, facts: [String(game.year), '12 hours played', '16 of 32 achievements'], note: '3 days ago' }, ideas: ideas(51, [69, 70]) },
];
