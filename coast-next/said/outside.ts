// What people outside Coast said, all made up, in the shape Coast already reads it in from each service. No looks in here.
import real from 'virtual:library';
import type { Face } from '../../coastal';
import type { Title } from '../search/brain/library';
import { MINUTES, reviews, type Comment, type Review } from './said';

export type Source = 'steam' | 'tmdb' | 'trakt';
/** Their own marks, as Simple Icons draws them (CC0), each on its own colours. They stand where a friend has a face. */
const drawn: Record<Source, { name: string; ground: [string, string]; ink: string; mark: string }> = {
  steam: { name: 'Steam', ground: ['#1b2838', '#2a6f97'], ink: '#fff', mark: 'M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z' },
  tmdb: { name: 'TMDB', ground: ['#0d253f', '#0d253f'], ink: '#4fd0c0', mark: 'M6.62 12a2.291 2.291 0 0 1 2.292-2.295h-.013A2.291 2.291 0 0 1 11.189 12a2.291 2.291 0 0 1-2.29 2.291h.013A2.291 2.291 0 0 1 6.62 12zm10.72-4.062h4.266a2.291 2.291 0 0 0 2.29-2.291 2.291 2.291 0 0 0-2.29-2.296H17.34a2.291 2.291 0 0 0-2.291 2.296 2.291 2.291 0 0 0 2.29 2.29zM2.688 20.645h8.285a2.291 2.291 0 0 0 2.291-2.292 2.291 2.291 0 0 0-2.29-2.295H2.687a2.291 2.291 0 0 0-2.291 2.295 2.291 2.291 0 0 0 2.29 2.292zm10.881-6.354h.81l1.894-4.586H15.19l-1.154 3.008h-.013l-1.135-3.008h-1.154zm4.208 0h1.011V9.705h-1.011zm2.878 0h3.235v-.93h-2.223v-.933h1.99v-.934h-1.99v-.855h2.107v-.934h-3.112zM1.31 7.941h1.01V4.247h1.31v-.895H0v.895h1.31zm3.747 0h1.011V5.959h1.958v1.984h1.011v-4.59h-1.01v1.711H6.061V3.351H5.057zm5.348 0h3.242v-.933H11.41v-.934h1.99v-.933h-1.99v-.856h2.107v-.934h-3.112zM.162 14.296h1.005v-3.52h.013l1.167 3.52h.765l1.206-3.52h.013v3.52h1.011v-4.59H3.82L2.755 12.7h-.013L1.686 9.705H.156zm14.534 6.353h1.641a3.188 3.188 0 0 0 .98-.149 2.531 2.531 0 0 0 .824-.437 2.123 2.123 0 0 0 .567-.713 2.193 2.193 0 0 0 .223-.983 2.399 2.399 0 0 0-.218-1.07 1.958 1.958 0 0 0-.586-.716 2.405 2.405 0 0 0-.873-.392 4.349 4.349 0 0 0-1.046-.13h-1.519zm1.013-3.656h.596a2.26 2.26 0 0 1 .606.08 1.514 1.514 0 0 1 .503.244 1.167 1.167 0 0 1 .34.412 1.28 1.28 0 0 1 .13.587 1.546 1.546 0 0 1-.13.658 1.127 1.127 0 0 1-.347.433 1.41 1.41 0 0 1-.518.238 2.797 2.797 0 0 1-.649.07h-.538zm4.686 3.656h1.88a2.997 2.997 0 0 0 .613-.064 1.735 1.735 0 0 0 .554-.214 1.221 1.221 0 0 0 .402-.39 1.105 1.105 0 0 0 .155-.606 1.188 1.188 0 0 0-.071-.415 1.01 1.01 0 0 0-.204-.34 1.087 1.087 0 0 0-.317-.24 1.297 1.297 0 0 0-.413-.13v-.012a1.203 1.203 0 0 0 .575-.366.962.962 0 0 0 .216-.648 1.081 1.081 0 0 0-.149-.603 1.022 1.022 0 0 0-.389-.354 1.673 1.673 0 0 0-.54-.169 4.463 4.463 0 0 0-.6-.041h-1.712zm1.011-3.734h.687a1.4 1.4 0 0 1 .24.022.748.748 0 0 1 .22.075.432.432 0 0 1 .16.147.418.418 0 0 1 .061.236.47.47 0 0 1-.055.233.433.433 0 0 1-.146.156.62.62 0 0 1-.204.084 1.058 1.058 0 0 1-.23.026h-.745zm0 1.835h.765a1.96 1.96 0 0 1 .266.02 1.015 1.015 0 0 1 .26.07.519.519 0 0 1 .204.152.406.406 0 0 1 .08.26.481.481 0 0 1-.06.253.519.519 0 0 1-.16.168.62.62 0 0 1-.217.09 1.155 1.155 0 0 1-.237.027H21.4z' },
  trakt: { name: 'Trakt', ground: ['#9f42c6', '#ed1c24'], ink: '#fff', mark: 'm15.082 15.107-.73-.73 9.578-9.583a4.499 4.499 0 0 0-.115-.575L13.662 14.382l1.08 1.08-.73.73-1.81-1.81L23.422 3.144c-.075-.15-.155-.3-.25-.44L11.508 14.377l2.154 2.155-.73.73-7.193-7.199.73-.73 4.309 4.31L22.546 1.86A5.618 5.618 0 0 0 18.362 0H5.635A5.637 5.637 0 0 0 0 5.634V18.37A5.632 5.632 0 0 0 5.635 24h12.732C21.477 24 24 21.48 24 18.37V6.19l-8.913 8.918zm-4.314-2.155L6.814 8.988l.73-.73 3.954 3.96zm1.075-1.084-3.954-3.96.73-.73 3.959 3.96zm9.853 5.688a4.141 4.141 0 0 1-4.14 4.14H6.438a4.144 4.144 0 0 1-4.139-4.14V6.438A4.141 4.141 0 0 1 6.44 2.3h10.387v1.04H6.438c-1.71 0-3.099 1.39-3.099 3.1V17.55c0 1.71 1.39 3.105 3.1 3.105h11.117c1.71 0 3.1-1.395 3.1-3.105v-1.754h1.04v1.754z' },
};
const art = ({ ground: [a, b], ink, mark }: (typeof drawn)[Source]) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path fill="url(#g)" d="M0 0h40v40H0z"/><path fill="${ink}" transform="translate(9.2 9.2) scale(.9)" d="${mark}"/></svg>`)}`;
export const serviceOf = (source: Source) => drawn[source].name;
/** Steam never says who. */
const by = (source: Source, name?: string): Face => ({ name: name ? `${name} on ${drawn[source].name}` : `Someone on ${drawn[source].name}`, art: art(drawn[source]) });

type Game = Pick<Title, 'id' | 'name' | 'tall' | 'wide' | 'logo'>;
const games = ((real as { pages?: { said?: { games: Game[] } } } | null)?.pages?.said?.games ?? []).map((game) => ({ ...reviews[0]!.title, large: undefined, ...game }) as Title);
const film = (i: number) => reviews[i]!.title, game = (i: number) => games[i] ?? film(i + 3);
/** Steam says whether someone recommends it, the other two give up to ten, which is stars here. `all`: how many of a hundred liked it there. */
export const outside: Review[] = [
  { id: 'o1', title: game(0), on: 'steam', from: by('steam'), stars: 0, yes: true, all: 94, words: 'Bought it for a weekend. That was three months ago and I am still finding rooms I had not seen. Take the quiet way through, it is built for it, and the second time round do the opposite.' },
  { id: 'o2', title: film(0), on: 'trakt', from: by('trakt', 'northlight'), stars: 4.5, all: 79, words: 'Every corner of it has a joke, and it still finds time to mean something.' },
  { id: 'o3', title: film(1), on: 'tmdb', from: by('tmdb', 'halfpastreel'), stars: 3.5, all: 74, words: 'A strong first hour that slowly runs out of road. The cast carries what the script forgets, and the music does the rest. I would still see it on the largest screen you can find, because the last scene deserves one.' },
  { id: 'o4', title: game(1), on: 'steam', from: by('steam'), stars: 0, yes: false, all: 61, words: 'Lovely to look at, but it fell over twice in the first hour.' },
  { id: 'o5', title: film(4), on: 'trakt', from: by('trakt', 'oldprojector'), stars: 5, all: 88, words: 'I have shown this to everyone I know.' },
  { id: 'o6', title: film(3), on: 'tmdb', from: by('tmdb', 'aisleseat'), stars: 3, all: 70, sealed: true },
];
/** The same title, wherever it was rated. */
export const sharedOutside: Review[] = [
  { ...outside[2]!, id: 'p1', stars: 1.5, words: 'Two hours of people shouting in good light.' },
  { ...outside[2]!, id: 'p2', on: 'trakt', from: by('trakt', 'oldprojector'), stars: 3, words: 'Not for me, though I see why it is for you.' },
  { ...outside[2]!, id: 'p3', stars: 4, words: 'The cast carries what the script forgets.' },
  { ...outside[2]!, id: 'p4', on: 'trakt', from: by('trakt', 'northlight'), stars: 5, words: 'I walked home the long way after this one.' },
];
/** Only Trakt has comments on episodes, and it never says at which minute, so they stand at the end. Two for each episode. */
export const spoken: Comment[][] = [
  ['The whole room went quiet at the end.', 'Slow start, and then I forgot to breathe.'], ['This is where it stops being a show about work.', 'Best line of the season, and it is a whisper.'],
  ['I would watch an hour of just that office.', 'The colours alone.'], ['Watch the background. Trust me.', 'Did not see that coming at all.'],
].map((lines, i) => lines.map((text, n) => ({ id: `t${i}-${n}`, on: 'trakt' as const, from: by('trakt', ['northlight', 'oldprojector'][n]), text, at: MINUTES })));
