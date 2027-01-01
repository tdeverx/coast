// The five takes by number: where clubs live in each, what comes first in one, and what it asks for. No looks in here.
import type { IconName } from '../../coastal';

export type Way = 'for-you' | 'friends' | 'upcoming' | 'clubs';
export type Take = { no: number; name: string; /** The next two in a few words, for where all five stand together. */ place: string; first: string; lives: string; leads: string; suits: string; costs: string; /** The way of Home it lives in. */ way?: Way; /** It has no page, all of it is in the sidebar. */ side?: boolean };
export const takes: Take[] = [
  { no: 1, name: 'Next evening', place: 'A row in Friends', first: 'The next evening', lives: 'A row in Friends, and a page for each club.', leads: 'When you meet next, and who is coming.', suits: 'Groups that really watch together.', costs: 'Without an evening planned there is little on top.', way: 'friends' },
  { no: 2, name: 'One line', place: 'On top of For You', first: 'How far everyone is', lives: 'On top of For You, as the next thing to do for your club.', leads: 'How far everyone is. What you finished, each part of what you are on, and what comes after, all on one line.', suits: 'Going at your own pace, and books.', costs: 'A very long show makes a very long line.', way: 'for-you' },
  { no: 3, name: 'The ballot', place: 'With the lists on your profile', first: 'The vote on what is next', lives: 'Among the lists on your profile. A club is a list that belongs to all of you.', leads: 'What comes next. Everyone suggests, everyone votes.', suits: 'Groups that can never decide.', costs: 'Quiet while you are in the middle of something.' },
  { no: 4, name: 'Conversation', place: 'Only in the sidebar', first: 'What everyone says', lives: 'In the sidebar, so it is there on every page. It has no page of its own.', leads: 'What everyone says. The pace, the vote and the evening stand in the conversation.', suits: 'Small groups that talk every day.', costs: 'Looking back is harder, as everything scrolls away.', way: 'for-you', side: true },
  { no: 5, name: 'Taking turns', place: 'Its own place beside For You', first: 'Whose month it is', lives: 'A way of Home of its own, with all your clubs under each other.', leads: 'Whose month it is, and what they picked. It grows into a year you can look back on.', suits: 'Clubs that go on for years.', costs: 'One more thing at the top of Home, also for people without a club.', way: 'clubs' },
];
export const ways: { value: Way; label: string; icon: IconName }[] = [{ value: 'for-you', label: 'For You', icon: 'sparkle' }, { value: 'friends', label: 'Friends', icon: 'friends' }, { value: 'upcoming', label: 'Upcoming', icon: 'calendar' }];
export const clubsWay = { value: 'clubs' as const, label: 'Clubs', icon: 'flag' as const };
