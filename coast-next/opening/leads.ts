// What a hero says about a title or one of its episodes.
import type { Featured } from '../../coastal';
import { long } from '../card/badges';
import { heroOf } from '../search/brain/library';
import { pageOf } from '../title/library';
import { nextOf } from '../title/pages';
import { yoursOf } from '../title/play';
import { episodeOf, titleOf, type Step } from './going.svelte';

const day = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
export function leadOf(step: Pick<Step, 'id' | 'episode'>): Featured {
  const title = titleOf(step.id), { seasons = [], facts = {} } = pageOf(step.id)!.page, one = heroOf(title), [kind, year, ...rest] = one.facts ?? [], at = episodeOf(step);
  if (at) {
    const { episode, season } = at, yours = yoursOf(episode);
    return {
      id: episode.id, name: episode.name, art: episode.art ?? one.art, tint: one.tint, path: `${title.name}, ${season.name.toLowerCase()}, episode ${at.at + 1}`, story: episode.story,
      facts: [episode.out && day(episode.out), episode.minutes && long(episode.minutes)].filter((fact) => !!fact) as string[],
      note: yours.comes ? 'Still to come' : yours.left ? `${long(yours.left)} left` : yours.watched ? 'You have seen it' : 'Not seen yet',
    };
  }
  const next = nextOf(seasons, yoursOf), left = next ? yoursOf(next.episode).left : facts.left;
  return {
    ...one, trailer: undefined, facts: seasons.length ? [kind, year, `${seasons.length} season${seasons.length > 1 ? 's' : ''}`, ...rest].filter((fact) => fact !== undefined) : one.facts,
    note: facts.comes ? `Comes ${day(facts.comes)}` : next ? `${next.season.name}, episode ${next.at + 1}${left ? `, ${long(left)} left` : ''}` : left ? `${long(left)} left` : facts.watched ? 'You have seen it' : !title.here ? 'Not in your library' : facts.match ? `${facts.match}% your taste` : undefined,
  };
}
