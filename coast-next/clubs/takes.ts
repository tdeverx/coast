// The one joined from what was picked, the looks its vote can have, and the five takes before it by number: what comes first in a club, and what it asks for. All of them begin in Friends, as feature cards. No looks in here.
import type { IconName } from '../../coastal';

export type Way = 'for-you' | 'friends' | 'upcoming';
export type Take = { no: number; name: string; /** What comes first in a few words, for where all five stand together. */ first: string; leads: string; suits: string; costs: string; /** It has no page, all of it is in the group chat in the sidebar. */ side?: boolean };
/** The one they became: what was picked from the five, on one line back from now. */
export const joined: Take = { no: 0, name: 'The club', first: 'Opens on now, back is up, what comes is down', leads: '', suits: '', costs: '' };
export type Look = { no: number; name: string; line: string; suits: string; costs: string };
/** What comes next, five ways. */
export const looks: Look[] = [
  { no: 1, name: 'By size', line: 'The more votes, the larger', suits: 'Seeing the winner at a glance.', costs: 'With only a few votes they all look alike.' },
  { no: 2, name: 'One in front', line: 'The leader is a large card', suits: 'Getting excited for what is next.', costs: 'Whatever is behind gets little attention.' },
  { no: 3, name: 'In order, with why', line: 'One row: suggest, see why, and vote', suits: 'Everything about the vote in one place.', costs: 'Two with as many votes still get a first and a second.' },
  { no: 4, name: 'This or that', line: 'Two at a time, until one is left', suits: 'Groups that can never decide.', costs: 'You don’t see all of them at once.' },
  { no: 5, name: 'Who wants what', line: 'Everyone with what they voted for', suits: 'Small clubs, where it matters who wants it.', costs: 'You have to count the votes yourself.' },
];
export const takes: Take[] = [
  { no: 1, name: 'Next evening', first: 'The next evening', leads: 'When you meet next, and who is coming.', suits: 'Groups that really watch together.', costs: 'Without an evening planned there is little on top.' },
  { no: 2, name: 'One line', first: 'How far everyone is', leads: 'How far everyone is. What you finished, each part of what you are on, and what comes after, all on one line.', suits: 'Going at your own pace, and books.', costs: 'A very long show makes a very long line.' },
  { no: 3, name: 'The ballot', first: 'The vote on what is next', leads: 'What comes next. Everyone suggests, everyone votes.', suits: 'Groups that can never decide.', costs: 'Quiet while you are in the middle of something.' },
  { no: 4, name: 'Group chat', first: 'What everyone says', leads: 'What everyone says. It has no page, so the evening and the vote stand in the chat.', suits: 'Small groups that talk every day.', costs: 'Looking back is harder, as everything scrolls away.', side: true },
  { no: 5, name: 'Taking turns', first: 'Whose month it is', leads: 'Whose month it is, and what they picked. It grows into a year you can look back on.', suits: 'Clubs that go on for years.', costs: 'It asks everyone to take a turn, also those who would rather not.' },
];
export const ways: { value: Way; label: string; icon: IconName }[] = [{ value: 'for-you', label: 'For You', icon: 'sparkle' }, { value: 'friends', label: 'Friends', icon: 'friends' }, { value: 'upcoming', label: 'Upcoming', icon: 'calendar' }];
