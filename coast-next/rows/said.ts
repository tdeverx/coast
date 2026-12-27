// What the rows about reviews, friends and streaks are made of. All of it is made up.
import { chart, faceOf, people } from './rows';
import type { Film } from '../places/pens';

const pic = (id: string) => chart.find((one) => one.id === id)!;
const who = (name: string) => people.find((one) => one.name === name)?.face;
/** `best` is the line that says it all, `text` the rest, `spoils` what it gives away. */
export type Review = { name: string; face?: string; value: number; when: string; best: string; text: string; art: string; spoils?: string };
const review = (name: string, value: number, when: string, best: string, text: string, look: string, spoils?: string): Review => ({ name, face: who(name), value, when, best, text, art: pic(look).wide!, spoils });
export const reviews: Review[] = [
  review('June', 5, 'Yesterday', 'I have not looked at the sea the same way since.', 'It takes its time, and then it takes yours. Watch it late, with the lights off, and leave your phone in another room.', 'saltglass'),
  review('halfpast', 4.5, '3 days ago', 'Nothing happens for an hour and I was never bored.', 'The keeper makes tea, the fog comes in, somebody lies. By the fourth episode I was making tea with him.', 'hollow-tide'),
  review('Ines K.', 3.5, 'Last week', 'Beautiful to look at, a little pleased with itself.', 'Every shot could hang on a wall and it knows. The last half hour makes up for most of it.', 'low-sun'),
  review('Rowan', 5, 'Last week', 'It was his brother in the lamp room all along.', 'Go back to the second episode and look at the coat. It was there the whole time.', 'kestrel-station', 'Gives away episode 6'),
  review('orchardist', 5, '2 weeks ago', 'The second time, I noticed the clock.', 'Watched it twice in one weekend. It is another show once you know what he is counting.', 'night-ferry'),
  review('Sol', 4, '2 weeks ago', 'Bring a blanket.', 'I was cold for six episodes. That is a compliment.', 'winterkeep'),
  review('tin.roof', 2, 'Last month', 'A lot of fog for very little ship.', 'I kept waiting for it to begin. People tell me that was it.', 'understory'),
  review('Pip', 4, 'Last month', 'The dog lives. You are welcome.', 'I looked it up before I went on, and now you do not have to.', 'amber-route'),
];
const quick = (name: string, value: number, best: string) => review(name, value, '', best, '', 'saltglass');
export const everyone: Review[] = [...reviews, quick('M. Vale', 4.5, 'Best sound of anything this year.'), quick('late bus', 3, 'Good. I would not take the boat out for it.'), quick('Noor', 4.5, 'I called my brother afterwards.'), quick('fern', 5, 'I live by the sea. This is what it is like.'), quick('Otto', 1.5, 'Slow is not the same as deep.'), quick('Wim', 4, 'Come for the lighthouse, stay for the soup.'), quick('Ada', 3.5, 'Two episodes too long.'), quick('K. Moss', 4.5, 'That last shot.')];
export type Mention = { word: string; many: number; says: string; faces: { name: string; art?: string }[]; art?: string };
const mention = (word: string, many: number, says: string, look: string, ...names: string[]): Mention => ({ word, many, says, art: pic(look).wide!, faces: names.map((name) => ({ name, art: who(name) })) });
export const mentions = [
  mention('the sea', 41, 'I have not looked at it the same way since.', 'saltglass', 'June', 'Rowan', 'Sol'), mention('slow', 33, 'It takes its time, and then it takes yours.', 'low-sun', 'Pip', 'June'), mention('that ending', 28, 'I had to go for a walk.', 'night-ferry', 'Rowan', 'Morgan'), mention('the fog', 19, 'You can almost smell it.', 'hollow-tide', 'Sol'),
  mention('brothers', 15, 'I called mine afterwards.', 'kestrel-station', 'Morgan', 'Pip'), mention('the clock', 12, 'Look at it in the second episode.', 'parallax-motel', 'June'), mention('cold', 11, 'Bring a blanket.', 'winterkeep', 'Sol', 'Rowan'), mention('soup', 7, 'I made it. It is good.', 'amber-route', 'Pip'), mention('the dog', 6, 'The dog lives.', 'understory', 'Pip'),
];
export const loved = [reviews[0]!, reviews[4]!, reviews[1]!], less = [reviews[6]!, everyone.find(({ name }) => name === 'Otto')!, reviews[2]!].map((one, i) => ({ ...one, art: pic(['understory', 'hollow-tide', 'low-sun'][i]!).wide! }));
export const stills = ['saltglass', 'hollow-tide', 'night-ferry', 'winterkeep'].map((id) => pic(id).wide!);
export const saltglass = pic('saltglass').wide!;

const watches = (name: string, line: string, look: string, much?: number, then?: string): Film => ({ id: name, name, line, wide: pic(look).wide!, tall: who(name) ?? '', much, then });
/** The larger `much`, the more they loved it. */
export const hearts = [watches('June', 'Loved it, 5 stars', 'saltglass', 3.6), watches('Noor', 'Liked it, 3.5 stars', 'hollow-tide', 1.7), watches('Rowan', 'Loved it, 5 stars', 'low-sun', 3.4), watches('Wim', 'Gave up after episode 2', 'winterkeep', 1), watches('Sol', 'Really liked it, 4 stars', 'kestrel-station', 2.5), watches('Ada', 'On episode 3', 'emberline', 1.5), watches('Pip', 'Really liked it, 4 stars', 'amber-route', 2.4), watches('Otto', 'Not for them, 1.5 stars', 'understory', 1)];
/** The show, then who sits where. `much` is who already does. */
export const seats = [{ ...watches('Saltglass', 'Three of you want to watch this', 'saltglass', 1), tall: '' }, watches('Morgan', 'You', 'night-ferry', 1), watches('June', 'Has it on their list too', 'amber-route', 1), watches('Pip', 'Free tonight, press to ask', 'understory', 0, 'Asked, and they said yes'), watches('Rowan', 'Wants to see it again', 'kestrel-station', 1), watches('Sol', 'Has not seen it, press to ask', 'emberline', 0, 'Asked, and they said yes')];
export const homes = [watches('June', 'Saltglass, 20 min left', 'saltglass'), watches('Wim', 'Winterkeep, just started', 'winterkeep'), watches('Rowan', 'Low Sun, nearly over', 'low-sun'), watches('Noor', 'Saltglass too, episode 4', 'hollow-tide'), watches('Sol', 'Emberline, 40 min left', 'emberline'), watches('Pip', 'Parallax Motel, paused', 'parallax-motel')];
const seasons = [8, 8, 6], names = ['Low water', 'The keeper', 'Salt', 'Two lamps', 'Fog signal', 'The long night', 'Wreck', 'Spring tide'];
export const stops = seasons.flatMap((many, s) => Array.from({ length: many }, (_, i) => ({ id: `s${s}e${i}`, name: names[(i + s * 3) % names.length]!, art: chart[(i * 3 + s * 2) % chart.length]!.wide!, season: s + 1, at: i + 1 })));
export const standing = [{ name: 'You', face: who('Morgan'), at: 10 }, { name: 'June', face: who('June'), at: 21 }, { name: 'Rowan', face: who('Rowan'), at: 10 }, { name: 'Sol', face: who('Sol'), at: 3 }, { name: 'Pip', face: who('Pip'), at: 15 }, { name: 'Noor', at: 15 }];
export const cards = ([['Saltglass', 'saltglass', 'June', 'It rains here every day and I never want to leave. Pack a coat and start tonight.', '14 DEC', -1.6], ['Low Sun', 'low-sun', 'Rowan', 'We had one good summer and it lasted. You would like the grandmother.', '19 DEC', 1.2], ['Winterkeep', 'winterkeep', 'Sol', 'Snowed in for three episodes. Send tea.', '21 DEC', -0.8], ['Emberline', 'emberline', 'Pip', 'Hot. Loud. I ran the whole way. 10 out of 10.', '23 DEC', 1.7], ['Night Ferry', 'night-ferry', 'June', 'I missed my stop because of this one. Come and get me.', '26 DEC', -1.3]] as const).map(([place, look, name, text, day, lean]) => ({ place, art: pic(look).wide!, name, face: who(name), text, day, lean }));

const week = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The days up to today, 27 December, and what was on. An empty one is a day off. */
const diary = (many: number, off: number[]): Film[] => Array.from({ length: many }, (_, i) => { const back = many - 1 - i, day = new Date(2026, 11, 27 - back), one = chart[(i * 7 + (i >> 2)) % chart.length]!, free = off.includes(back), when = back ? back === 1 ? 'Yesterday' : back < 7 ? week[day.getDay()]! : `${day.getDate()} ${day.toLocaleString('en', { month: 'long' })}` : 'Tonight'; return { id: free || !back ? `off-${i}` : `${one.id}`, name: free ? 'A night off' : back ? one.name : 'Tonight', line: back ? when : 'Press to light it', then: 'Lit, 8 nights in a row', wide: free ? '' : one.wide!, tall: free ? '' : one.tall!, much: free || !back ? 0 : 1 + ((i * 5) % 3) }; });
export const nights = diary(20, [8, 14, 15]);
export const leaves = diary(30, [5, 6, 13, 21, 22, 23]).map((one, i, all) => (i === all.length - 1 ? { ...one, name: 'Today', line: 'A new leaf, once you watch something' } : one.much ? { ...one, line: one.much! >= 3 ? `Finished on ${one.line.replace('Yesterday', 'Saturday')}` : one.line } : one));
export const days = diary(18, [4, 9, 10]).map((one, i, all) => ({ id: one.id, day: i === all.length - 1 ? 'Today' : one.line, name: i === all.length - 1 ? 'Night Ferry' : one.name, line: '', art: i === all.length - 1 ? pic('night-ferry').wide! : one.wide || undefined }));
/** A year so far, by weeks. */
export const weeks: Film[] = Array.from({ length: 30 }, (_, i) => { const one = chart[(i * 3 + (i >> 1)) % chart.length]!, hours = [6, 9, 4, 12, 7, 0, 3, 10, 5, 8, 14, 2, 6, 0, 0, 5, 11, 7, 4, 9, 13, 6, 3, 8, 5, 0, 7, 10, 12, 6][i]!; return { id: one.id, name: hours ? `${hours} hours, mostly ${one.name}` : 'A quiet week', line: i === 29 ? 'This week' : `${29 - i} week${i === 28 ? '' : 's'} ago`, wide: one.wide!, tall: one.tall!, much: hours / 6 }; });
export const kept = [
  { many: 12, name: 'Nights in a row', line: 'Tonight makes 13', arts: ['night-ferry', 'low-sun', 'saltglass', 'emberline'].map((id) => pic(id).wide!) },
  { many: 6, name: 'Fridays at the movies', line: 'Next one in 5 days', arts: ['emberline', 'parallax-motel', 'amber-route'].map((id) => pic(id).wide!) },
  { many: 9, name: 'Weeks with June', line: 'Always Saltglass', arts: ['saltglass', 'hollow-tide', 'night-ferry'].map((id) => pic(id).wide!), faces: [faceOf(people[0]!), faceOf(people[3]!)] },
  { many: 31, name: 'New directors this year', line: 'Your widest year yet', arts: ['understory', 'winterkeep', 'kestrel-station', 'low-sun'].map((id) => pic(id).wide!) },
];
