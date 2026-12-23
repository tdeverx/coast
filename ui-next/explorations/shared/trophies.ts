// Made up. None of this exists in Coast yet: docs/social.md asks for a design pass on it first.
export type Trophy = { id: string; name: string; art: string; shape: 'round' | 'scallop' | 'hex' | 'soft'; how: string; when?: string; at: number; of: number; friends: string[] };
export const trophies: Trophy[] = [
  { id: 'owl', name: 'Night owl', art: 'kestrel-station', shape: 'round', how: 'Five nights past midnight', when: '12 Dec', at: 5, of: 5, friends: ['wren', 'joss'] },
  { id: 'ferry', name: 'Regular', art: 'night-ferry', shape: 'scallop', how: 'Ten parties with friends', when: '2 Dec', at: 10, of: 10, friends: ['joss', 'devi'] },
  { id: 'pages', name: 'Lamp on', art: 'paper-astronomers', shape: 'soft', how: 'A book in a week', when: '19 Nov', at: 7, of: 7, friends: ['ana'] },
  { id: 'album', name: 'Side A, side B', art: 'hollow-tide', shape: 'round', how: 'An album, start to end', when: '8 Nov', at: 1, of: 1, friends: ['wren', 'mira', 'ana'] },
  { id: 'ash', name: 'Ash walker', art: 'emberline', shape: 'hex', how: 'Half of Emberline’s own', when: '30 Oct', at: 15, of: 15, friends: ['oskar'] },
  { id: 'shore', name: 'Whole shore', art: 'saltglass', shape: 'soft', how: 'A season in a week', at: 7, of: 8, friends: ['mira'] },
  { id: 'glass', name: 'Green thumb', art: 'glasshouse-nine', shape: 'hex', how: 'Nine comics', at: 6, of: 9, friends: [] },
  { id: 'road', name: 'Long road', art: 'amber-route', shape: 'scallop', how: 'A film over three hours', at: 0, of: 1, friends: ['theo'] }
];
export const race = { name: 'Twelve before New Year', art: 'winterkeep', how: 'Twelve films by the 31st', left: '8 days', of: 12, people: [['morgan', 9], ['mira', 10], ['joss', 7], ['ana', 5]] as [string, number][], seen: ['low-sun', 'night-ferry', 'amber-route', 'understory', 'low-sun', 'night-ferry', 'amber-route', 'understory', 'low-sun', 'night-ferry', 'amber-route', 'understory'] };
export const solo = [{ name: 'Something from the sixties', shape: 'hex' as const, art: 'low-sun', at: 1, of: 3 }, { name: 'One book a month', shape: 'soft' as const, art: 'paper-astronomers', at: 11, of: 12 }];
export const evenings = ['saltglass', 'night-ferry', 'emberline', 'amber-route', '', 'kestrel-station', 'saltglass'];
