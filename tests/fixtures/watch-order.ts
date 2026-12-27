// Made-up answers in the shape Watch Order documents. No real answer of the service is kept here.
type Json = Record<string, unknown>;
const orders = [
  { id: 'chronological', type: 'chronological', name: 'By story' },
  { id: 'release', type: 'release', name: 'Release', description: 'As they came out.' },
  { id: 'phases', type: 'grouped', name: 'By phase' },
];
const about = { id: 'harbour', name: 'Harbour Collection', description: 'Lights along one coast.', titleCount: 5, orders, routeCount: 2, url: 'https://watch.example/f/harbour', apiUrl: 'https://watch.example/api/harbour' };
const item = (position: number, titleId: string, title: string, more: Json = {}) => ({ position, titleId, title, kind: 'movie', releaseDate: `20${10 + position}-01-01`, importance: 'essential', continuityId: 'main', ...more });
const first = item(1, 'first-light', 'First Light', { section: 'phase-1' }), one = item(2, 'keepers', 'Keepers · Season 1', { kind: 'series', season: 1, importance: 'recommended', section: 'phase-1' });
const two = item(3, 'keepers', 'Keepers · Season 2', { kind: 'series', season: 2, section: 'phase-2' }), other = item(4, 'far-shore', 'Far Shore', { continuityId: 'far', importance: 'optional', section: 'far' });
const last = item(5, 'last-light', 'Last Light', { releaseDate: '2099-05-01', section: 'phase-2' });
const lists: Record<string, Json[]> = { release: [first, one, two, other, last], chronological: [one, first, two, last].map((it, at) => ({ ...it, position: at + 1 })), phases: [first, one, two, last, other].map((it, at) => ({ ...it, position: at + 1 })) };
const title = (id: string, name: string, tmdbId: number, more: Json = {}) => ({ lang: 'en', id, title: name, originalTitle: name, kind: 'movie', releaseDate: '2011-01-01', overview: `About ${name}.`, posterUrl: `https://image.tmdb.org/t/p/w500/${id}.jpg`, tmdbId, tmdbType: 'movie', imdbId: null, runtimeMin: 100, franchises: ['harbour'], url: `https://watch.example/t/${id}`, ...more });
const titles: Record<string, Json> = {
  'first-light': title('first-light', 'First Light', 910001), 'far-shore': title('far-shore', 'Far Shore', 910003), 'last-light': title('last-light', 'Last Light', 910004, { releaseDate: '2099-05-01', runtimeMin: undefined }),
  keepers: title('keepers', 'Keepers', 910002, { kind: 'series', tmdbType: 'tv', runtimeMin: 50, seasons: [{ number: 1, episodes: 6, airDate: '2012-01-01' }, { number: 2, episodes: 8, airDate: '2013-01-01' }] }),
};
export const asked: string[] = [];
/** Answers like the service would, and remembers what it was asked. */
export async function answers(path: string): Promise<unknown> {
  asked.push(path);
  const url = new URL(path, 'https://watch.example/'), [what, id] = url.pathname.slice(1).split('/');
  if (what === 'franchises' && !id) return { lang: 'en', count: 1, franchises: [about] };
  if (what === 'franchises') {
    const order = orders.find((it) => it.id === url.searchParams.get('order'))!;
    return { lang: 'en', ...about, continuities: [{ id: 'main', name: 'The coast', canonLevel: 'main' }, { id: 'far', name: 'The far shore', canonLevel: 'alternate', hiddenByDefault: true }], order: { ...order, items: lists[order.id] },
      routes: [{ id: 'before-last', kind: 'prep', name: 'Before Last Light', description: 'What it leans on.', titleIds: ['far-shore', 'keepers#2'], targetTitleId: 'last-light', url: 'https://watch.example/r/1' }, { id: 'keeper', kind: 'character', name: 'The keeper', description: '', titleIds: ['first-light', 'keepers#1'], url: 'https://watch.example/r/2' }] };
  }
  return titles[id!];
}
