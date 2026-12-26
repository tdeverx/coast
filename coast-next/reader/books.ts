import comic from './book/last-lighthouse.cbz?url';
import comicCover from './book/last-lighthouse.jpg';
import moby from './book/moby-dick.epub?url';
import mobyCover from './book/moby-dick.jpg';

const whole = (url: string) => new URL(url, location.href).href;
export const books = [
  { id: 'moby-dick', title: 'Moby-Dick', kind: 'book', format: 'epub', url: whole(moby), art: mobyCover },
  { id: 'last-lighthouse', title: 'The Last Lighthouse', kind: 'comic', format: 'cbz', url: whole(comic), art: comicCover },
] as const;
