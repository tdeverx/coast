// What happened while you were away, as sentences. The most pressing first. All made up.
export type Away = 'day' | 'week' | 'quiet';
/** A name in a sentence. It opens who or what it is. */
export type Word = { text: string; who?: string; title?: string };
export type Act = 'party' | 'friend' | 'play' | 'save' | 'remind' | 'backstage';
export type Story = {
  id: string;
  /** The picture of what it is about, which Play opens. */
  art: string;
  says: (string | Word)[];
  /** What it says once you have answered yes, or no. */
  after?: { yes: (string | Word)[]; no: (string | Word)[] };
  act?: Act;
  when: Away[];
  /** Only for whoever looks after the server. */
  admin?: boolean;
};
const who = (name: string): Word => ({ text: name, who: name }), what = (title: string, text: string): Word => ({ text, title });

export const stories: Story[] = [
  { id: 'party', art: 'night-ferry', says: [who('Joss'), ' saved you a seat for ', what('night-ferry', 'Night Ferry'), '.'], after: { yes: ['You’re in. ', who('Joss'), ' will press play.'], no: [who('Joss'), ' knows you can’t make it.'] }, act: 'party', when: ['day', 'week'] },
  { id: 'friend', art: 'low-sun', says: [who('Bea'), ' wants to be friends. You both know ', who('Mira'), ' and ', who('Ana'), '.'], after: { yes: ['You and ', who('Bea'), ' are friends now.'], no: ['You said no to ', who('Bea'), '.'] }, act: 'friend', when: ['day', 'week'] },
  { id: 'ready', art: 'winterkeep', says: [what('winterkeep', 'Winterkeep'), ' is ready. You asked for it on Monday.'], act: 'play', when: ['day', 'week'] },
  { id: 'server', art: 'parallax-motel', says: ['The server was fine without you. Requests are waiting for you.'], act: 'backstage', when: ['day', 'week'], admin: true },
  { id: 'soon', art: 'kestrel-station', says: [what('kestrel-station', 'Kestrel Station'), ' is back tonight at 9.'], act: 'remind', when: ['day', 'week', 'quiet'] },
  { id: 'mira', art: 'saltglass', says: [who('Mira'), ' is only one episode behind you on ', what('saltglass', 'Saltglass'), '.'], when: ['day', 'week'] },
  { id: 'ana', art: 'paper-astronomers', says: [who('Ana'), ' started ', what('paper-astronomers', 'Paper Astronomers'), ' because you loved it.'], when: ['day', 'week'] },
  { id: 'theo', art: 'understory', says: [who('Theo'), ' thinks you’d like ', what('understory', 'Understory'), '.'], act: 'save', when: ['week'] },
  { id: 'oskar', art: 'emberline', says: [who('Oskar'), ' put 19 hours into ', what('emberline', 'Emberline'), '.'], when: ['week'] },
  { id: 'wren', art: 'hollow-tide', says: [who('Wren'), ' has had ', what('hollow-tide', 'Hollow Tide'), ' on repeat.'], act: 'save', when: ['week'] },
];
export const since: Record<Away, string> = { day: 'You were away a day.', week: 'You were away a week.', quiet: 'It was quiet without you.' };

/** Your last seven days: what you watched most on each, and for how many minutes. */
export const week = [
  { day: 'Wednesday', title: 'saltglass', minutes: 96 }, { day: 'Thursday', title: 'low-sun', minutes: 131 }, { day: 'Friday', title: 'night-ferry', minutes: 214 }, { day: 'Saturday', title: 'emberline', minutes: 248 },
  { day: 'Sunday', title: 'hollow-tide', minutes: 172 }, { day: 'Monday', title: 'kestrel-station', minutes: 62 }, { day: 'Tuesday', title: 'understory', minutes: 28 },
];
/** What you put away, what you put together and what you asked for. Each opens in the sidebar. */
export const later = [
  { title: 'amber-route', line: 'Movie, 1 h 52 m' }, { title: 'low-sun', line: 'Movie, 2 h 4 m' }, { title: 'glasshouse-nine', line: 'Show, 2 seasons' }, { title: 'hollow-tide', line: 'Movie, 1 h 38 m' }, { title: 'emberline', line: 'Show, 1 season' },
];
export const lists = [
  { id: 'rainy', name: 'Rainy Sundays', titles: ['low-sun', 'understory', 'saltglass', 'winterkeep'] },
  { id: 'mira', name: 'With Mira', titles: ['saltglass', 'night-ferry', 'paper-astronomers'] },
  { id: 'again', name: 'Again and again', titles: ['parallax-motel', 'kestrel-station'] },
];
export const asked = [
  { title: 'winterkeep', line: 'Ready to watch', state: 'ready' }, { title: 'understory', line: 'On its way', state: 'coming' }, { title: 'amber-route', line: 'Waiting for an answer', state: 'asked' },
] as const;
/** What you said you like or not, with the picture that stands for it. */
export const tastes: { name: string; art: string; how: string; line?: string }[] = [
  { name: 'Slow science fiction', art: 'kestrel-station', how: 'love' }, { name: 'The sea', art: 'hollow-tide', how: 'love' }, { name: 'Stop motion', art: 'paper-astronomers', how: 'like' },
  { name: 'Mysteries', art: 'parallax-motel', how: 'like' }, { name: 'Disaster movies', art: 'emberline', how: 'dislike', line: 'Except Emberline' },
];
/** What friends pass on, and what is known about it. */
export const passed = [{ title: 'understory', by: 'Theo', facts: { match: 92 } }, { title: 'paper-astronomers', by: 'Ana', facts: { rating: 4.5 } }, { title: 'glasshouse-nine', by: 'Wren', facts: { behind: 2 } }, { title: 'hollow-tide', by: 'Mira', facts: { match: 84 } }];
/** Who is watching from the server. `rate` is what it takes, in megabits a second. */
export const streams = [
  { who: 'Mira', title: 'saltglass', where: 'Living room', how: 'Plays as it is', rate: 18, done: 0.62 },
  { who: 'Joss', title: 'night-ferry', where: 'Chrome', how: 'Being converted', rate: 9, done: 0.37 },
  { who: 'Pip', title: 'glasshouse-nine', where: 'iPad', how: 'Plays as it is', rate: 2, done: 0.2 },
];
/** What the line out of the house can carry. */
export const room = 100;
