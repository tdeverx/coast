// The ways "See all" can work, and what each is good and bad at. No looks in here.
export type Way = { n: number; name: string; line: string; good: string; bad: string; /** For You stays where it is. */ stays?: boolean };
export const ways: Way[] = [
  { n: 1, name: 'Whole page', line: 'Opens a page with the same segments and all of the part you were in, as a grid.', good: 'You already know how it works, and a profile can use the very same page.', bad: 'You only see one part at a time.' },
  { n: 2, name: 'One long page', line: 'All parts stand under each other on one page. The segments stay on top and jump to a part.', good: 'Nothing is hidden behind a segment.', bad: 'Favourites is a long way down.' },
  { n: 3, name: 'What is left', line: 'One list without parts, with the quickest to finish first.', good: 'It answers what you have time for.', bad: 'Only what you started or have next. Later and Favourites are not in it.' },
  { n: 4, name: 'Opens in place', line: 'The row itself turns into the grid, and the rest of For You moves down.', good: 'You never leave For You.', bad: 'A long part pushes everything else far away.', stays: true },
  { n: 5, name: 'In the sidebar', line: 'A list slides in beside For You. Its title leads on to the whole page of 1.', good: 'The quickest look, from anywhere.', bad: 'Small pictures, and a second step for the whole page.', stays: true },
  { n: 6, name: 'Each goes home', line: 'Continue, Next and Paused share a page. Later opens the Later page, Favourites one of its own.', good: 'Later exists once, not twice.', bad: 'The same button goes to different places, and Favourites needs a new page.' },
];
