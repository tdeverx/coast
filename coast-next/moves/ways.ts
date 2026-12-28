// The ways to choose from, and the moves each of them has an answer for. What they say about themselves is here, how they move is in `moves.ts`.
import type { IconName } from '../../coastal';

export type WayId = 'focus' | 'beside' | 'closer' | 'grow' | 'deal' | 'part' | 'stays' | 'layers' | 'drop' | 'tide' | 'pressed';
export const groups = ['All of it at once', 'By its pictures', 'By its rows', 'Out of one place', 'A mix'] as const;
export type Way = {
  id: WayId; name: string; icon: IconName; group: (typeof groups)[number];
  /** In a few words, for the list. */
  line: string;
  /** Its one rule, then what is good and bad about it. */
  rule: string; good: string; bad: string;
};
export const ways: Way[] = [
  { id: 'focus', name: 'Focus', icon: 'sparkle', group: 'All of it at once', line: 'As it is today', rule: 'The old page goes out of focus while the new one comes into it. The same for every move.',
    good: 'Calm, and already everywhere in Coast.', bad: 'It never says where you went. Opening, going back and switching all look the same.' },
  { id: 'beside', name: 'Side by side', icon: 'arrow', group: 'All of it at once', line: 'Every page has a side', rule: 'Pages stand next to each other. The switch slides to its other side, what is deeper comes from the right, and back goes there again.',
    good: 'You always know which way is back, and the switch and its page move as one.', bad: 'The whole screen travels each time, which is a lot on a large one.' },
  { id: 'closer', name: 'Step in', icon: 'fullscreen', group: 'All of it at once', line: 'Deeper is closer', rule: 'Opening something goes in towards what you pressed, and back steps out again.',
    good: 'Deeper and back are clearly opposites, with little travel.', bad: 'Large pictures get larger and blur together, which is the most work for a slow computer.' },
  { id: 'layers', name: 'Layers', icon: 'layers', group: 'All of it at once', line: 'Your pick: each page lies on the last', rule: 'The new page comes up over the old one, which sinks back a little. The switch lays its page over from the side. Back takes it away again, and the arrow of the back button points where it will go.',
    good: 'The page you left is clearly still there under it.', bad: 'Feels like a phone, and nothing ties the page to the card you pressed.' },
  { id: 'grow', name: 'Grow', icon: 'image', group: 'By its pictures', line: 'The picture you press becomes the page', rule: 'The picture you pressed grows into the top of the next page, into the film when you play it, and back into its card.',
    good: 'The strongest tie between where you were and where you are.', bad: 'Needs a picture. Switching and going somewhere by name fall back to Focus.' },
  { id: 'deal', name: 'Deal', icon: 'grid', group: 'By its pictures', line: 'Every picture finds a new place', rule: 'All pictures in sight fly to where the next page needs one, and turn into it on the way.',
    good: 'Rows fold into the grid and back, so Discover and Library feel like the same things put another way.', bad: 'The busiest. Pictures turn into other titles on the way.' },
  { id: 'part', name: 'Part', icon: 'down', group: 'By its rows', line: 'The page opens at the row you press', rule: 'Everything above the row goes up, everything below goes down, and the next page is behind it. Back closes it again. The switch hands over row by row.',
    good: 'Theatrical, and playing something opens like a curtain.', bad: 'Large movement up and down, and further down a page the two halves are uneven.' },
  { id: 'stays', name: 'One page', icon: 'home', group: 'By its rows', line: 'The top changes, the rows follow', rule: 'The page itself never moves. The picture on top turns into the next one, then the words, then row after row.',
    good: 'Made for one shared item page: from title to title it feels like one place.', bad: 'Quiet about depth: back looks like going on.' },
  { id: 'drop', name: 'Drop', icon: 'orbit', group: 'Out of one place', line: 'It opens out of where you press', rule: 'The next page spreads from under your pointer like a drop, and back draws together in that same place.',
    good: 'One rule for everything, with or without a picture. Light work for the computer.', bad: 'A hard round edge crosses the pictures, and it draws attention every time.' },
  { id: 'tide', name: 'Tide', icon: 'globe', group: 'Out of one place', line: 'It washes in, and back goes out', rule: 'The next page comes in like water up a beach. Back is the tide going out. The switch washes in from its side.',
    good: 'The only one that could be nobody else but Coast.', bad: 'A joke told fifty times a day. Maybe better kept for one moment, like opening the app.' },
  { id: 'pressed', name: 'What you press leads', icon: 'star', group: 'A mix', line: 'A picture grows, a switch slides', rule: 'What you press decides. A picture grows into its page and into the film. The switch hands its rows over sideways, the way it went. A place you typed comes into focus. Back undoes the same.',
    good: 'Each move says what happened, and nothing moves that has no reason to.', bad: 'Three movements to keep right in place of one.' },
];

export const moves = [
  { id: 'home', name: 'For You to Upcoming', icon: 'calendar' }, { id: 'grid', name: 'Discover to Library', icon: 'grid' }, { id: 'open', name: 'Open a card', icon: 'film' },
  { id: 'next', name: 'On to another title', icon: 'right' }, { id: 'play', name: 'Play it', icon: 'play' }, { id: 'back', name: 'Back to the row', icon: 'left' }, { id: 'jump', name: 'Go to a place by name', icon: 'find' },
] as const satisfies readonly { id: string; name: string; icon: IconName }[];
export type MoveId = (typeof moves)[number]['id'];
