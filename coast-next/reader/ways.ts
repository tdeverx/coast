// The takes, and what each one is good and bad at.
import type { IconName } from '../../coastal';

export type Way = { id: 'pill' | 'side' | 'inside' | 'pages'; name: string; icon: IconName; line: string; what: string; good: string; bad: string };
export const ways: [Way, ...Way[]] = [
  { id: 'pill', name: 'Pill', icon: 'sliders', line: 'Everything in the player’s pill', what: 'The book has the same pill as a film. Pages stand where time stands, and contents, search and text come out over it.', good: 'One thing to learn for films, music and books. Party chat and reactions are already in it.', bad: 'The open pill lies over the foot of the book.' },
  { id: 'side', name: 'Sidebar', icon: 'list', line: 'Everything beside the book', what: 'The book steps aside for the sidebar, which holds contents, search and text, as in Studio.', good: 'You see the page change while you set it. Most room for the contents.', bad: 'On a phone the sidebar covers the book, so you can’t see it change.' },
  { id: 'inside', name: 'In the book', icon: 'book', line: 'Nothing on the screen but the book', what: 'The contents are printed pages you press, the number on a page leads back to them, and a ribbon keeps your place. Press and hold for the rest.', good: 'The calmest, and closest to a real book.', bad: 'You have to know where to press, and the book is dark while you set the text.' },
  { id: 'pages', name: 'Full page', icon: 'layers', line: 'The paper is the screen', what: 'The paper fills the screen. Step back and every chapter lies there as its first page.', good: 'The most text at once, best on a phone.', bad: 'You hardly see that it is a book.' },
];
