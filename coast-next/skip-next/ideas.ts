// Every idea by its number. 0 is what the app has today.
export type Kind = 'skip' | 'next';
export type Idea = { name: string; says: string };
export const ideas: Record<Kind, Idea[]> = {
  skip: [
    { name: 'Today', says: 'The button beside the controls' },
    { name: 'Drain', says: 'The button empties as the intro runs' },
    { name: 'Preview', says: 'See where you land' },
    { name: 'Words', says: 'No box, only words on a soft edge' },
    { name: 'Strip', says: 'The intro as a line of its own' },
    { name: 'Circle', says: 'Says it once, then shrinks to a circle' },
    { name: 'Edge', says: 'The whole side of the screen' },
    { name: 'Always', says: 'Skip once, then keep it that way' },
    { name: 'In the pill', says: 'The controls say it themselves' },
    { name: 'Line in the pill', says: 'The intro’s own line, in the controls' },
  ],
  next: [
    { name: 'Today', says: 'The note at the foot' },
    { name: 'Card', says: 'The next episode as a card' },
    { name: 'Curtain', says: 'The credits lift, what’s next is behind them' },
    { name: 'Takeover', says: 'What’s next fills the screen, credits shrink' },
    { name: 'Season', says: 'The rest of the season comes up' },
    { name: 'Slice', says: 'It moves in as time runs out' },
    { name: 'Words', says: 'Only its name, large' },
    { name: 'Bubble', says: 'A small round picture' },
    { name: 'In the pill', says: 'The controls turn into it' },
    { name: 'Hero', says: 'What’s next as a hero, the credits as a card' },
  ],
};
/** What is left on the page: today's, the new one, and what that came from. The rest still opens by its number in the address. */
export const round: Record<Kind, number[]> = { skip: [0, 9, 4, 8], next: [0, 9, 3] };
/** The ones that move the film itself, so its controls step aside for them. */
export const moves = (kind: Kind, idea: number) => kind === 'next' && [2, 3, 9].includes(idea);
/** The ones that take the place of the controls. */
export const inPill = (kind: Kind, idea: number) => idea === 8 || (kind === 'skip' && idea === 9);
