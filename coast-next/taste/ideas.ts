// The ideas by number, and what each is good and less good at. No looks in here.
export type Idea = { n: number; part: string; name: string; line: string; good: string; bad: string };
const tell = 'Tell it what you like', after = 'What it does with that';
export const ideas: Idea[] = [
  { n: 1, part: tell, name: 'In the sidebar', line: 'Everything you said in one list, from love to hate. Add something with the search on top.', good: 'Always at hand, and it says where it makes an exception.', bad: 'You have to know what to look for.' },
  { n: 2, part: tell, name: 'A wall', line: 'Every genre and theme as a poster. Pick an answer on top, then press all it goes for.', good: 'Quick for many at once, and you see what there is.', bad: 'Takes a whole page.' },
  { n: 3, part: tell, name: 'Bubbles', line: 'The same as circles. What you love grows, what you hate shrinks.', good: 'You see your taste as one picture.', bad: 'Only room for about twenty.' },
  { n: 4, part: tell, name: 'One at a time', line: 'One question after another, with a skip. Stop whenever you like.', good: 'Easiest for someone new, and fits the first run.', bad: 'Slow when you already know what you want to say.' },
  { n: 5, part: tell, name: 'From movies', line: 'Rate a few movies you know. Coast says what it makes of it, and you say if that is right.', good: 'Nobody has to think in genres.', bad: 'Needs a few ratings before it can say anything.' },
  { n: 6, part: after, name: 'Not interested', line: 'In the menu of every card. It is gone at once, and you can say why.', good: 'Without a reason only that one movie goes. Nothing is guessed behind your back.', bad: 'A reason is one more press.' },
  { n: 7, part: after, name: 'Why this one', line: 'A short reason under every card. Press a card for all of it, and correct it right there.', good: 'You can see what is wrong and fix it in the same place.', bad: 'One more line under every card.' },
  { n: 8, part: after, name: 'Before and after', line: 'The same ratings, today and with this, for five made-up people.', good: 'Shows what changes.', bad: 'Only for us, it does not go into Coast.' },
];
