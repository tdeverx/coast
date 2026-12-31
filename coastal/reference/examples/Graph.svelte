<script module lang="ts">
  import type { GraphForm } from '../../index';
  import type { About } from '../examples';
  import { album, june, morgan, pip, rowan, sol, titles } from '../made-up';
  const [salt, ferry] = titles as [(typeof titles)[number], (typeof titles)[number]], who = (one: typeof june) => ({ name: one.name, art: one.face });
  const eps = Array.from({ length: 12 }, (_, i) => ({ art: titles[i % 6]!.wide, big: `Episode ${i + 1}`, line: titles[i % 6]!.name })), tall = titles.map(({ name, tall }, i) => ({ art: tall, big: name, line: `Number ${i + 1}` }));
  const songs = album.tracks.map(({ name, length }, i) => ({ big: `${[92, 163, 31, 74, 48, 57, 22, 90][i % 8]} plays`, line: name, name, long: length, much: [0.56, 1, 0.19, 0.45, 0.29, 0.35, 0.13, 0.55][i % 8]! }));
  const all: [string, GraphForm][] = [
    ['years', { as: 'years', says: { big: '4 times', line: 'About once every three years' }, parts: [2015, 2018, 2021, 2026].map((year, i) => ({ text: String(year), art: titles[i]!.wide, big: String(year), line: 'With June, on 26 April' })) }],
    ['made', { as: 'made', says: { big: 'More than a night', line: '9 hours and 47 minutes in all' }, text: '9h 47m', arts: titles.map(({ wide }) => wide), parts: [] }],
    ['within', { as: 'within', says: { big: 'Almost 4 times back', line: 'It cost $365 million and made $1.41 billion' }, art: ferry.wide, parts: [{ much: 1405, label: '$1.41 billion', big: 'It made $1.41 billion', line: 'In cinemas' }, { much: 365, label: '$365 million', big: 'It cost $365 million', line: 'To make' }] }],
    ['wall', { as: 'wall', says: { big: '4.1 on average', line: 'Two episodes got all five' }, parts: eps.map((one, i) => { const stars = [4, 4, 3, 5, 4.5, 4, 3.5, 4, 2.5, 4.5, 4, 5][i]!; return { ...one, much: (stars - 2.5) / 2.5, label: String(stars) }; }) }],
    ['nights', { as: 'nights', says: { big: 'Done on Monday', line: '9 episodes left' }, days: ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'], each: 2, parts: eps.slice(3) }],
    ['road', { as: 'road', says: { big: 'June is with you', line: 'Rowan is done' }, you: 5, on: [{ who: who(morgan), at: 5 }, { who: who(june), at: 5 }, { who: who(rowan), at: 11 }, { who: who(sol), at: 3 }], parts: eps }],
    ['record', { as: 'record', says: { big: '577 plays', line: 'Worn out at the second song' }, art: album.art, parts: songs }],
    ['names', { as: 'names', says: { big: 'Slow Harbour', line: 'One play in four is this song' }, art: album.art, parts: songs }],
    ['wave', { as: 'wave', says: { big: 'You skip Gulls', line: 'Slow Harbour is never left out' }, art: album.art, parts: songs }],
    ['dots', { as: 'dots', says: { big: 'Nearly there', line: '690 plays, 210 more and it is whole' }, art: salt.tall, across: 30, have: 690, parts: [] }],
    ['flows', { as: 'flows', says: { big: 'You stay by the sea', line: 'Most often Night Ferry comes next' }, art: album.art, parts: titles.slice(0, 5).map(({ name, tall }, i) => ({ art: tall, much: [41, 33, 24, 12, 8][i]!, big: name, line: `${[41, 33, 24, 12, 8][i]} times right after this one` })) }],
    ['block', { as: 'block', says: { big: '234 pages to go', line: 'You are on page 168 of 402' }, art: salt.tall, at: 168, of: 402, label: 'Page 168', parts: Array.from({ length: 20 }, (_, i) => ({ from: i * 20, to: Math.min(402, (i + 1) * 20 + (i === 19 ? 2 : 0)), big: `Pages ${i * 20 + 1} to ${(i + 1) * 20}`, line: i < 8 ? 'Read' : 'Still ahead' })) }],
    ['filled', { as: 'filled', says: { big: '1,035 pages to go', line: 'Sol is already in the last book' }, on: [{ who: who(morgan), at: 0, far: 0.42 }, { who: who(june), at: 1, far: 0.82 }, { who: who(sol), at: 2, far: 0.6 }], parts: tall.slice(0, 3).map((one, i) => ({ ...one, far: i ? 0 : 0.42 })) }],
    ['card', { as: 'card', says: { big: 'Your second time', line: 'It took you 37 days in summer' }, art: salt.tall, parts: [[june, '3 Feb', '14 Feb', 5], [morgan, '2 Jun', '9 Jul', 3], [rowan, '20 Aug', '1 Sep', 4], [morgan, '20 Dec', 'Still out', 0]].map((row) => { const [one, from, to, stars] = row as [typeof june, string, string, number]; return { who: who(one), from, to, open: !stars, stars, big: stars ? `${stars} of 5 stars` : 'Not back yet', line: one.name }; }) }],
    ['panels', { as: 'panels', says: { big: '3h 18m', line: 'Issue 12 held you longest' }, parts: eps.map((one, i) => ({ ...one, much: [14, 11, 19, 9, 12, 24, 16, 13, 10, 22, 17, 31][i]! })) }],
    ['printed', { as: 'printed', says: { big: 'Page 9 of 22', line: 'The dots are what you have not seen yet' }, parts: tall.slice(0, 5).map((one, i) => ({ ...one, far: [1, 9 / 22, 0, 0, 0][i]! })) }],
    ['gates', { as: 'gates', says: { big: '18 hours to the end', line: 'You are 12 hours in' }, art: ferry.wide, from: 12, parts: [[30, 'The story'], [42, 'With the extras'], [58, 'Everything']].map(([at, line]) => ({ at: at as number, label: `${at}h`, big: `${(at as number) - 12} hours from here`, line: line as string })) }],
    ['scores', { as: 'scores', says: { big: 'Third place', line: '29 more hours and you are past June' }, parts: [[rowan, 64], [june, 41], [morgan, 12], [pip, 9], [sol, 3]].map((row, i) => { const [one, hours] = row as [typeof june, number]; return { who: who(one), much: String(hours), you: i === 2, big: `${hours} hours`, line: one.name }; }) }],
    ['marks', { as: 'marks', says: { big: 'June is 7 ahead', line: 'You are in issue 4' }, you: 3.4, on: [{ who: who(sol), at: 1, far: 0.6 }, { who: who(morgan), at: 3, far: 0.4 }, { who: who(june), at: 10, far: 0.8 }], parts: Array.from({ length: 12 }, (_, i) => ({ art: titles[i % 6]!.tall, big: `Issue ${i + 1}`, line: i < 3 ? 'You read it' : 'Still ahead of you' })) }],
    ['ridge', { as: 'ridge', says: { big: 'June is past the end', line: 'You are 12 hours up' }, art: ferry.wide, tops: [{ at: 30, name: 'The story', label: '30h' }, { at: 42, name: 'Extras', label: '42h' }, { at: 58, name: 'Everything', label: '58h' }], parts: [[sol, 3], [morgan, 12], [june, 41], [rowan, 58]].map((row, i) => { const [one, hours] = row as [typeof june, number]; return { who: who(one), at: hours, you: i === 1, big: `${one.name}, ${hours} hours`, line: 'On the way' }; }) }],
  ];
  export const about: About = { wide: true, base: { name: 'Stats', form: all[0]![1] }, more: [{ title: 'form', all: Object.fromEntries(all.map(([name, form]) => [name, { form }])) }] };
</script>
<script lang="ts">
  import { Graph } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Graph name={options.name} form={options.form} />
