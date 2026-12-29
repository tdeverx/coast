/** What the page knows about a title. The same as About has today, so the takes only differ in how they show it. `goes`: it leads to a page of its own. */
export type Fact = { icon: 'sparkle' | 'calendar' | 'globe' | 'film' | 'hd' | 'layers'; label: string; values: string[]; goes?: boolean; line?: string };
export type About = { name: string; story: string; facts: Fact[] };

export const full: About = {
  name: 'Spirited Away',
  story: 'A young girl, Chihiro, becomes trapped in a strange new world of spirits. When her parents undergo a mysterious transformation, she must call upon the courage she never knew she had to free her family.',
  facts: [
    { icon: 'sparkle', label: 'Match', values: ['87%'], line: 'You love witches and magic' },
    { icon: 'calendar', label: 'Released', values: ['20 July 2001'] },
    { icon: 'globe', label: 'Language', values: ['Japanese'] },
    { icon: 'film', label: 'Studio', values: ['Studio Ghibli', 'Tokuma Shoten', 'Nippon TV'], goes: true },
    { icon: 'hd', label: 'Your copy', values: ['1080p'] },
    { icon: 'layers', label: 'Genre', values: ['Animation', 'Family', 'Fantasy'], goes: true },
  ],
};
/** One that is not in the library, and that hardly anyone knows. */
export const little: About = { name: 'Little known', story: 'Two sisters keep a lighthouse that no ship has passed in years.', facts: [full.facts[1]!, full.facts[2]!].map((one, i) => (i ? { ...one, values: ['Norwegian'] } : { ...one, values: ['3 March 2024'] })) };

export const reviews = [
  { id: 'a', from: 'June', stars: 5, words: 'The train over the water. I could stay on it for hours.' },
  { id: 'b', from: 'Trakt', stars: 4.5, words: 'Every corner of the bathhouse has somebody living in it.' },
  { id: 'c', from: 'TMDB', stars: 4, words: 'Strange, warm, and never in a hurry to explain itself.' },
  { id: 'd', from: 'Rowan', stars: 5, words: 'I still think about No-Face when I eat too much.' },
];
