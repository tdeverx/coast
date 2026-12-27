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
  ],
};
/** The ones that move the film itself, so its controls step aside for them. */
export const moves = (kind: Kind, idea: number) => kind === 'next' && (idea === 2 || idea === 3);
/** The ones that take the place of the controls. */
export const inPill = (idea: number) => idea === 8;
