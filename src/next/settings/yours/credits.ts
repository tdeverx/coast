// Everyone and everything Coast has to thank. What is in here is in THIRD_PARTY_NOTICES.md or in the code; add to both.
import type { IconName } from 'coastal';

export const repository = 'https://github.com/tdeverx/coast';
export type Credit = { name: string; icon: IconName; href: string; line?: string };

export const groups: { title: string; message?: string; from: Credit[] }[] = [
  { title: 'Made by', from: [
    { name: 'tdeverx', icon: 'user', href: 'https://github.com/tdeverx' },
    { name: 'Contributors', icon: 'friends', line: 'Everyone who helped', href: `${repository}/graphs/contributors` },
  ] },
  { title: 'Special thanks', from: [
    { name: 'Liquid Glass', icon: 'layers', line: 'The glass, by unzoid and ktiays', href: 'https://github.com/unzoid/liquid-glass' },
    { name: 'Hugeicons', icon: 'smile', line: 'Every icon', href: 'https://hugeicons.com' },
    { name: 'Inter', icon: 'uppercase', line: 'Every letter, by Rasmus Andersson', href: 'https://rsms.me/inter/' },
  ] },
  { title: 'Built with', from: [
    { name: 'Svelte', icon: 'sparkle', href: 'https://svelte.dev' },
    { name: 'Bun', icon: 'play', href: 'https://bun.com' },
    { name: 'PostgreSQL', icon: 'server', href: 'https://www.postgresql.org' },
    { name: 'Drizzle', icon: 'list', href: 'https://orm.drizzle.team' },
    { name: 'hls.js', icon: 'film', href: 'https://github.com/video-dev/hls.js' },
    { name: 'three.js', icon: 'orbit', href: 'https://threejs.org' },
  ] },
  { title: 'Works with', message: 'This product uses the TMDB API but is not endorsed or certified by TMDB. The others have no part in Coast either. Their names, marks and pictures belong to them.', from: [
    { name: 'TMDB', icon: 'film', line: 'Movies and shows', href: 'https://www.themoviedb.org' },
    { name: 'Jellyfin', icon: 'server', line: 'Your library', href: 'https://jellyfin.org' },
    { name: 'Seerr', icon: 'ticket', line: 'Requests', href: 'https://github.com/seerr-team/seerr' },
    { name: 'Trakt', icon: 'history', line: 'History, ratings and lists', href: 'https://trakt.tv' },
    { name: 'IGDB', icon: 'gamepad', line: 'Games', href: 'https://www.igdb.com' },
    { name: 'Steam', icon: 'gamepad', line: 'Games you own', href: 'https://store.steampowered.com' },
    { name: 'Open Library', icon: 'book', line: 'Books', href: 'https://openlibrary.org' },
    { name: 'Comic Vine', icon: 'layers', line: 'Comics', href: 'https://comicvine.gamespot.com' },
    { name: 'Watch Order', icon: 'orbit', line: 'Universes and their orders', href: 'https://watchlist.wxlter.dev' },
    { name: 'IMDb', icon: 'star', line: 'Who made the games', href: 'https://www.imdb.com' },
    { name: 'Wikidata', icon: 'globe', line: 'Which game is which', href: 'https://www.wikidata.org' },
  ] },
];
