// The six ideas and the one page made out of all of them, with what is good about each and what is not. The numbers stay with them.
export type Idea = { n: number; name: string; line: string; good: string; bad: string };
export const ideas: Idea[] = [
  { n: 1, name: 'One page', line: 'Their background, then a row for each side of them.', good: 'One order for everyone. Whatever someone doesn’t share is a row that isn’t there.', bad: 'The longest of the six.' },
  { n: 2, name: 'What you love', line: 'A wall of favourites. Taste first, what is going on last.', good: 'Says the most about someone, even when they haven’t watched in weeks.', bad: 'Changes the least from one visit to the next.' },
  { n: 3, name: 'Right now', line: 'What they are on stands at the top, ready to join.', good: 'A reason to come back, and one press from watching together.', bad: 'Quiet when someone hasn’t been on, or hides it.' },
  { n: 4, name: 'In parts', line: 'Now, Loves, Lists and Together, chosen at the foot.', good: 'Short pages, and stats get a part of their own.', bad: 'You see a quarter of someone at a time.' },
  { n: 5, name: 'By kind', line: 'Movies and shows, music, books and games, chosen at the foot.', good: 'Someone who mostly reads gets a profile that says so.', bad: 'Thin for whoever only watches.' },
  { n: 6, name: 'The two of you', line: 'On a friend, the foot goes from them to both of you.', good: 'The only one that is about you two, and finds something for tonight.', bad: 'Needs a few things in common before it says much.' },
  { n: 7, name: 'All six in one', line: 'One page to scroll. Rows that say nearly the same are one row with segments, and the filter at the foot turns all of it to one kind.', good: 'Everything about someone in one go, in about half as many rows.', bad: 'Still long for someone who shares everything.' },
];
