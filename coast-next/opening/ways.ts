// The ways to choose from. What each does is told here once: the page reads how it opens, and the button in the bar reads the words.
import type { IconName, OpensAs } from '../../coastal';

/** Over the page as an `Opens`, or in the page itself: as a page of its own, in the side, under its row, or on top. */
export type Look = OpensAs | 'page' | 'side' | 'under' | 'top';
export type Way = {
  id: string; name: string; icon: IconName;
  /** In a few words, for the list. */
  line: string;
  /** How a title opens, and how an episode does when that is another way. */
  as: Look; episode?: OpensAs;
  /** One place in which what is further in takes the place of what was there. Without it each opens over the one before. */
  stays?: boolean;
  /** Where a title opens, and where an episode does. */
  title: string; inside: string;
  good: string; bad: string;
};
export const ways: Way[] = [
  { id: 'fade', name: 'Fade', icon: 'sparkle', line: 'A new page, as in v0.1 today', as: 'page',
    title: 'The whole page comes into focus as something else.', inside: 'It comes up at the top of the same page, and the page goes up to it.',
    good: 'Calm, and the simplest of all. Every title is a page with an address.', bad: 'Nothing says where it came from. The home page is made again on the way back, so its rows start over, and picking an episode takes you away from the list.' },
  { id: 'slide', name: 'Slide', icon: 'right', line: 'Full pages, one over the other', as: 'push',
    title: 'A full page slides in from the right.', inside: 'One more page slides in over the title.',
    good: 'Everybody knows it from their phone. A swipe goes back, and every page under it waits as you left it.', bad: 'On a large screen a lot moves for a small step, and a few steps in you go back as many times.' },
  { id: 'grow', name: 'Grow', icon: 'fullscreen', line: 'The picture becomes the page', as: 'grow',
    title: 'The picture you pressed grows into the top of a full page.', inside: 'The picture of the episode grows into a page the same way.',
    good: 'You see where you came from and where you go back to, and it is still a real page.', bad: 'It needs a picture to grow from. From a link or the search it can only fade in.' },
  { id: 'cinema', name: 'Cinema', icon: 'film', line: 'One screen, nothing scrolls', as: 'focus', stays: true,
    title: 'The whole screen is the title, with its episodes along the foot.', inside: 'The picture and the words change, the row stays where it is.',
    good: 'The quickest way through episodes, and the best looking on a TV or a large screen.', bad: 'Little fits. Cast, friends and reviews need a place of their own, and a phone has it tight.' },
  { id: 'sheets', name: 'Sheets', icon: 'layers', line: 'Cards that pile up from the foot', as: 'sheet',
    title: 'A sheet comes up over the page, which stays in sight behind it.', inside: 'One more sheet on top.',
    good: 'You never feel you left. Good with a thumb: pull it down and it is gone.', bad: 'Loses the full picture at the top. Three deep it is a pile, and on a large screen it feels like a phone.' },
  { id: 'window', name: 'Window', icon: 'image', line: 'In the middle, with next and previous', as: 'window', stays: true,
    title: 'A window in the middle, with the titles before and after it in that row on either side.', inside: 'It slides in, in the same window.',
    good: 'Fast to look through a whole row without closing anything.', bad: 'A page inside a page: it scrolls in a box, and the picture is smaller. On a phone there is no room for the two buttons.' },
  { id: 'popup', name: 'Popup', icon: 'info', line: 'A quick look, then the whole page', as: 'peek', stays: true,
    title: 'A small card with the main things comes out of the one you pressed. See all goes to the full page.', inside: 'The same card turns to the episode.',
    good: 'Enough to decide or press play, and the page around it hardly changes.', bad: 'One press more for whoever wants the page, and two designs of everything to keep up.' },
  { id: 'side', name: 'Sidebar', icon: 'list', line: 'Beside the page, which stays in use', as: 'side',
    title: 'It opens in the side, and the page next to it still works.', inside: 'One step deeper in the side, as in your hub.',
    good: 'Browse and read at once. It moves like the hub does already.', bad: 'Takes the place of the hub, so only one of the two is open. No large picture, and on a phone it is a full page anyway.' },
  { id: 'split', name: 'Split', icon: 'collection', line: 'The row on the left, the title on the right', as: 'focus', stays: true,
    title: 'The row you came from becomes a list, with the title next to it.', inside: 'The list becomes the episodes, with the episode next to it.',
    good: 'The best for going through many things, one after the other.', bad: 'Looks like a mail app. The least like a cinema of all of these, and a phone has no room for the list.' },
  { id: 'strip', name: 'Filmstrip', icon: 'arrow', line: 'The row stays along the foot', as: 'grow', stays: true,
    title: 'A full page, with the row you came from along the foot. Press the next one there.', inside: 'The strip becomes the episodes.',
    good: 'A large picture and the next title one press away, on a phone too.', bad: 'The strip always takes a part of the screen, and it stands where the player and its messages come up.' },
  { id: 'under', name: 'Unfold', icon: 'down', line: 'Opens in the page, under its row', as: 'under', stays: true,
    title: 'The page makes room under the row and shows it right there.', inside: 'It changes in place.',
    good: 'Nothing covers anything and you never leave the page.', bad: 'The page jumps as rows make way, and there is no page to go to for the rest, so cast and reviews have no place.' },
  { id: 'top', name: 'Top', icon: 'home', line: 'The top of the home page shows it', as: 'top', stays: true,
    title: 'The page goes up, and the large picture on top becomes the title. Its episodes are the first row.', inside: 'It comes up there too.',
    good: 'One page for everything, with the big picture always in the same place.', bad: 'Far from what you pressed when you are down the page, so the way there and back is long.' },
  { id: 'mix', name: 'Grow and popup', icon: 'star', line: 'What we would pick', as: 'grow', episode: 'peek',
    title: 'The picture grows into a full page, as in Grow.', inside: 'A small card over the episodes, as in Popup, so the list stays where it is.',
    good: 'A title is worth a page and an episode is not. Each gets the room it needs, and going back always lands where you were.', bad: 'Two ways to learn instead of one, and an episode has less room for friends and cast.' },
];
