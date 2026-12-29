// What happened while you were away. The most pressing first. All made up.
export type Away = 'day' | 'week' | 'quiet';
export type Act = 'party' | 'friend' | 'play' | 'save' | 'remind' | 'backstage';
/** One sentence in two parts, the way every row in the sidebar has them: its name, which has all of the ink, and what it did under that. */
export type Story = {
  id: string;
  name: string; did: string;
  /** Who it is about, or else what. */
  who?: string; title?: string;
  /** What it says once you have answered yes, or no. */
  after?: { yes: [name: string, did: string]; no: [name: string, did: string] };
  act?: Act;
  when: Away[];
  /** Only for whoever looks after the server. */
  admin?: boolean;
};

export const stories: Story[] = [
  { id: 'party', name: 'Joss', did: 'saved you a seat for Night Ferry', who: 'Joss', title: 'night-ferry', after: { yes: ['You’re in', 'Joss will press play'], no: ['Joss', 'knows you can’t make it'] }, act: 'party', when: ['day', 'week'] },
  { id: 'friend', name: 'Bea', did: 'wants to be friends, and knows Mira', who: 'Bea', after: { yes: ['You and Bea', 'are friends now'], no: ['Bea', 'won’t hear that you said no'] }, act: 'friend', when: ['day', 'week'] },
  { id: 'ready', name: 'Winterkeep', did: 'is ready, you asked for it on Monday', title: 'winterkeep', act: 'play', when: ['day', 'week'] },
  { id: 'server', name: 'The server', did: 'was fine without you, requests are waiting', act: 'backstage', when: ['day', 'week'], admin: true },
  { id: 'soon', name: 'Kestrel Station', did: 'is back tonight at 9', title: 'kestrel-station', act: 'remind', when: ['day', 'week', 'quiet'] },
  { id: 'mira', name: 'Mira', did: 'is one episode behind you on Saltglass', who: 'Mira', title: 'saltglass', when: ['day', 'week'] },
  { id: 'ana', name: 'Ana', did: 'started Paper Astronomers because of you', who: 'Ana', title: 'paper-astronomers', when: ['day', 'week'] },
  { id: 'theo', name: 'Theo', did: 'thinks you’d like Understory', who: 'Theo', title: 'understory', act: 'save', when: ['week'] },
  { id: 'oskar', name: 'Oskar', did: 'put 19 hours into Emberline', who: 'Oskar', title: 'emberline', when: ['week'] },
  { id: 'wren', name: 'Wren', did: 'has had Hollow Tide on repeat', who: 'Wren', title: 'hollow-tide', act: 'save', when: ['week'] },
];
export const since: Record<Away, string> = { day: 'You were away a day', week: 'You were away a week', quiet: 'It was quiet without you' };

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
