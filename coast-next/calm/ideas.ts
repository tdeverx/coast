// Every idea by its number, which stays the same for good. `pick`: it was picked, or we would and it is still open.
export type Idea = { n: number; name: string; says: string; pick?: 'Picked' | 'Our pick' };
export type Part = { title: string; message: string; ideas: Idea[] };
export const parts: Part[] = [
  { title: 'It happens again', message: 'One note instead of many, while it is still up.', ideas: [
    { n: 1, name: 'The number climbs', says: 'Same note, and a number counts up' },
    { n: 2, name: 'They gather', says: 'Faces and covers join the same note', pick: 'Picked' },
    { n: 3, name: 'Said once', says: 'After that only your number goes up' },
  ] },
  { title: 'Neighbours in Activity', message: 'The order stays by time. Only what stands next to each other joins.', ideas: [
    { n: 4, name: 'One row that opens', says: 'Press it, and each has its own time', pick: 'Picked' },
    { n: 5, name: 'A large row', says: 'The same, on its picture with everyone in it' },
    { n: 6, name: 'Quiet lines', says: 'Small things lose their glass' },
    { n: 7, name: 'Days close', says: 'Only today is open' },
    { n: 8, name: 'One row per request', says: 'It moves along instead of adding four', pick: 'Picked' },
  ] },
  { title: 'The right moment', message: 'Party invites for right now still come through.', ideas: [
    { n: 9, name: 'After the movie', says: 'Nothing while you watch, then one note', pick: 'Picked' },
    { n: 10, name: 'Quiet for a while', says: 'Busy gets an end, and then one note', pick: 'Picked' },
  ] },
  { title: 'Admin things for admins', message: 'Nobody else hears of any of these.', ideas: [
    { n: 11, name: 'Backstage keeps it', says: 'Never in the pill, only a number on its row' },
    { n: 12, name: 'Only what needs you', says: 'What fixes itself is a quiet line', pick: 'Our pick' },
    { n: 13, name: 'Once a day', says: 'What matters comes right away, the rest only counts', pick: 'Picked' },
  ] },
  { title: 'You decide', message: 'For each kind of thing.', ideas: [
    { n: 14, name: 'Say it, keep it, or off', says: 'Per kind, with three ready sets', pick: 'Picked' },
    { n: 15, name: 'Coast asks', says: 'Send a few away, and it offers fewer', pick: 'Picked' },
  ] },
  { title: 'New kinds', message: 'Rows like the rest, each in place of several.', ideas: [
    { n: 16, name: 'On their way', says: 'All your downloads as one ring', pick: 'Our pick' },
    { n: 17, name: 'Who’s coming', says: 'Every answer to your plan in one row', pick: 'Our pick' },
    { n: 18, name: 'New this week', says: 'Your shows, once a week', pick: 'Picked' },
    { n: 19, name: 'Same episode', says: 'A friend is where you are, or almost', pick: 'Picked' },
  ] },
];
export const ideas = parts.flatMap((part) => part.ideas);
