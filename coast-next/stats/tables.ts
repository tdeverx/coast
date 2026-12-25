// Everything a chart draws, in words, for whoever would rather read it.
import { album, average, dateOf, dayMonth, episodes, game, hourName, hours, months, mostly, NEXT, nice, past, rated, split, say, stars, taste, TODAY, total, weeks } from './days';
import type { Id } from './stats.svelte';

export type Line = { label: string; line?: string; value: string; art?: string };
export function table(id: Id, finish: number): Line[] {
  if (id === 'week') return past.slice(-7).reverse().map(({ date, minutes, things }) => ({ label: say(date, { weekday: 'long' }), line: things.find((thing) => thing.minutes)?.name, value: nice(minutes) }));
  if (id === 'clock') return hours.all.map((minutes, hour) => ({ label: hourName(hour), value: `${Math.round(minutes)}m` }));
  if (id === 'year') return months.map((days) => ({ label: say(days[0].date, { month: 'long' }), line: mostly(days, 1)[0]?.name, value: nice(total(days)) }));
  if (id === 'record') return [...album].sort((a, b) => b.value - a.value).map(({ name, value, skips = 0 }) => ({ label: name, line: skips > 0.25 ? `Skipped ${Math.round(skips * 10)} times in 10` : undefined, value: `${value} plays` }));
  if (id === 'rates') return [{ label: 'Average', value: `${average} stars` }, ...stars.map((star, pile) => ({ label: `${star} ${star === '1' ? 'star' : 'stars'}`, value: String(rated.filter((one) => one.pile === pile).length) })).reverse()];
  if (id === 'finish') return [{ label: 'To go', value: nice(game.left) }, { label: 'A day', value: nice(game.left / finish) }, { label: 'Done by', value: dayMonth(TODAY + finish) }];
  if (id === 'run') return episodes.map(({ code, name }, i) => ({ label: name, line: code, value: i < NEXT ? 'Watched' : i === NEXT ? 'Up next' : '' }));
  if (id === 'rings') return weeks.map((minutes, week) => ({ label: `Week of ${say(dateOf(week * 7), { day: 'numeric', month: 'long' })}`, value: minutes ? nice(minutes) : 'A rest' })).reverse();
  if (id === 'taste') return taste.map(({ name, art, match }) => ({ label: name, art, value: `${match}%` }));
  if (id === 'split') return split.map(({ name, value, most }) => ({ label: name, line: most[0]?.name, value: nice(value) }));
  return [];
}
