<!-- What stands on top of a page a row can be on, so the row is seen where it belongs. -->
<script lang="ts">
  import { Button, Hero, type Featured } from '../../coastal';
  import * as pool from './pool';
  import type { PlaceId } from './styles';
  let { on }: { on: PlaceId } = $props();
  const of = (id: string, start = 0): Featured => { const title = pool.one(id, start); return { id: `${on} ${title.id}`, name: title.name, logo: title.logo ?? undefined, art: title.large ?? pool.wideOf(title), tint: title.tint ?? undefined, story: title.story ?? undefined, facts: [pool.lengthOf(title), String(title.year ?? ''), title.certificate ?? '', ...title.genres].filter(Boolean) }; };
  const made = (at: number): Featured => { const { kind, name, since, story, ids } = pool.houses[at]!; return { id: name, name, wall: pool.pick(ids, 18).map(pool.tallOf), facts: [kind, `Since ${since}`], story }; };
  const pageOf = { book: 'Book', audiobook: 'Audiobook', comic: 'Comic', game: 'Game', achievements: 'Achievements' };
  const top = $derived.by((): Featured => {
    if (on === 'movie') return of('avengers-age-of-ultron', 1);
    if (on === 'show' || on === 'episode') { const show = of('loki', 2), [first] = pool.seasons[0]!.episodes; return on === 'show' ? show : { ...show, id: 'episode', name: first!.name, logo: undefined, art: first!.art, path: [show.name, 'season 1', 'episode 1'], story: undefined }; }
    if (on === 'discover') return of('zootopia', 3);
    if (on === 'genre') return of('wildwood', 5);
    if (on === 'album' || on === 'artist') { const one = pool.albums[0]!, who = pool.artists[0]!; return on === 'album' ? { id: 'album', name: one.name, path: one.by, cover: { art: one.art, as: 'record' }, facts: ['2021', '16 songs'] } : { id: 'artist', name: who.name, face: { name: who.name, art: who.art }, facts: ['Artist', '3 records'] }; }
    if (on === 'book' || on === 'audiobook' || on === 'comic') { const one = (on === 'comic' ? pool.comics : pool.books)[0]!; return { id: on, name: one.name, path: one.line, cover: { art: one.art, as: on === 'comic' ? 'comic' : 'book' }, facts: [pageOf[on]] }; }
    if (on === 'game' || on === 'achievements') { const one = pool.games.find(({ wide }) => wide)!; return { id: on, name: one.name, art: one.wide, facts: [pageOf[on], one.line] }; }
    if (on === 'later') return { ...of('zootopia', 3), note: 'One for tonight' };
    if (on === 'network' || on === 'studio') return made(on === 'network' ? 0 : 1);
    if (on === 'collection') return { ...of('avengers-endgame', 4), id: 'set', name: pool.set.name, logo: undefined, story: pool.set.story, facts: ['Collection', `${pool.set.ids.length} movies`] };
    if (on === 'person') return { id: 'person', name: pool.person.name, face: { name: pool.person.name, art: pool.person.face }, wall: pool.pick(pool.roles.map(({ id }) => id), 18).map(pool.tallOf), facts: [pool.person.born, pool.person.from], story: pool.person.story };
    if (on === 'profile') return { id: 'profile', name: 'Morgan', face: pool.some(3, 1)[0], art: pool.wideOf(pool.one('wildwood', 5)), facts: ['Here since March 2025', '6 friends'] };
    return of('forgotten-island');
  });
</script>

<Hero titles={[top]}>{#snippet actions()}{#if on === 'movie' || on === 'later' || on === 'show' || on === 'episode'}<Button material="clear" icon="play" label="Play" onclick={() => {}} />{:else if on === 'for-you' || on === 'discover' || on === 'genre'}<Button material="clear" icon="info" label="Learn more" onclick={() => {}} />{/if}{/snippet}</Hero>
