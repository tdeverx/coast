import comic from './book/last-lighthouse.cbz?url';
import comicCover from './book/last-lighthouse.jpg';
import moby from './book/moby-dick.epub?url';
import mobyCover from './book/moby-dick.jpg';

export const books = [
  { id: 'moby-dick', title: 'Moby-Dick', kind: 'book', format: 'epub', url: moby, art: mobyCover },
  { id: 'last-lighthouse', title: 'The Last Lighthouse', kind: 'comic', format: 'cbz', url: comic, art: comicCover },
] as const;
