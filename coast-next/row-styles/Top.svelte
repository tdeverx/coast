<!-- What stands on top of a page a row can be on, so the row is seen where it belongs. -->
<script lang="ts">
  import { Button, Hero, type Featured } from '../../coastal';
  import * as pool from './pool';
  import type { PlaceId } from './styles';
  let { on }: { on: PlaceId } = $props();
  const of = (id: string, start = 0): Featured => { const title = pool.one(id, start); return { id: `${on} ${title.id}`, name: title.name, logo: title.logo ?? undefined, art: title.large ?? pool.wideOf(title), tint: title.tint ?? undefined, story: title.story ?? undefined, facts: [pool.lengthOf(title), String(title.year ?? ''), title.certificate ?? '', ...title.genres].filter(Boolean) }; };
  const made = (at: number): Featured => { const { kind, name, since, story, ids } = pool.houses[at]!; return { id: name, name, wall: pool.pick(ids, 18).map(pool.tallOf), facts: [kind, `Since ${since}`], story }; };
  const top = $derived.by((): Featured => {
    if (on === 'movie') return of('avengers-age-of-ultron', 1);
    if (on === 'show') return of('loki', 2);
    if (on === 'later') return { ...of('zootopia', 3), note: 'One for tonight' };
    if (on === 'network' || on === 'studio') return made(on === 'network' ? 0 : 1);
    if (on === 'collection') return { ...of('avengers-endgame', 4), id: 'set', name: pool.set.name, logo: undefined, story: pool.set.story, facts: ['Collection', `${pool.set.ids.length} movies`] };
    if (on === 'person') return { id: 'person', name: pool.person.name, face: { name: pool.person.name, art: pool.person.face }, wall: pool.pick(pool.roles.map(({ id }) => id), 18).map(pool.tallOf), facts: [pool.person.born, pool.person.from], story: pool.person.story };
    if (on === 'profile') return { id: 'profile', name: 'Morgan', face: pool.some(3, 1)[0], art: pool.wideOf(pool.one('wildwood', 5)), facts: ['This page isn’t built yet'] };
    return of('forgotten-island');
  });
</script>

<Hero titles={[top]}>{#snippet actions()}{#if on === 'movie' || on === 'later' || on === 'show'}<Button material="clear" icon="play" label="Play" onclick={() => {}} />{:else if on === 'for-you'}<Button material="clear" icon="info" label="Learn more" onclick={() => {}} />{/if}{/snippet}</Hero>
