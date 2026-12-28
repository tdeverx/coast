<!-- The page of a game: your time in it, everything there is to get as one picture that fills in, and what is like it. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Hero, Mosaic, Page, Section, screen } from 'coastal';
  import type { GameAnswer } from '#lib/games/pages.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import WorkMarks from '../card/menu/WorkMarks.svelte';
  import Title from '../card/Title.svelte';
  import { useAlong } from '../foot.svelte';
  import { picturesOf } from '../pictures';
  import { wholeLine } from '../title/lines';
  import Friends from '../title/Friends.svelte';
  import { shownOf } from '../titles';
  import { gameHero, gotOf, timeIn, wonAt } from './words';
  let { game, known }: { game: GameAnswer; known: Known } = $props();
  const thing = $derived(shownOf(game.card).thing), can = $derived(canOf(page.data)), art = $derived(picturesOf(game.card, true)), all = $derived(`/games/${game.id}/achievements`), got = $derived(gotOf(game.prizes));
  const mine = $derived(timeIn(game)), last = $derived(game.prizes.filter(({ done }) => done).slice(0, 6)); // by hand: two lines of three
  $effect(() => known.show([game.id, ...game.alike.map(({ id }) => id)]));
  // The same bar as every page has: how far someone is, in hours, of how long it takes most people. Coast starts no games, so it has no button.
  useAlong(() => wholeLine({ id: game.id, name: game.name, one: 'hour', at: game.finished ? Math.max(game.takes ?? 0, game.minutes) / 60 : game.minutes / 60, length: Math.max(game.takes ?? 0, game.minutes) / 60 }));
</script>

{#snippet actions()}
  <!-- Coast starts no games. What has it does, and that is a computer. -->
  {#if game.opens && !screen.narrow}<Button material="clear" icon="gamepad" label={`Play on ${game.opens.name}`} href={game.opens.href} />{/if}
  {#if thing}{#key thing.id}<WorkMarks {thing} stars={game.finished && can.use && !screen.narrow} />{/key}{/if}
{/snippet}
{#snippet lead()}<Hero titles={[gameHero(game)]} {actions} />{/snippet}

<Page hero={lead}>
  {#if mine.length}<Section title="Your time in it" list><Cells label="Your time in it">{#each mine as { icon, label, value } (label)}<Cell {icon} {label} {value} />{/each}</Cells></Section>{/if}
  {#if game.prizes.length}
    <Section title={`${got} of ${game.prizes.length} achievements`} href={all} list="whole">
      {#if art[0]}<Mosaic art={art[0]} pieces={game.prizes} onpick={(at) => void goto(`${all}?at=${game.prizes[at]!.id}`)} />{:else}<Cell icon="trophy" label="All of them" href={all} />{/if}
    </Section>
    {#if last.length}<Section title="The last ones you got" list>{#each last as one (one.id)}<Cell icon="trophy" label={one.name} line={one.line} value={wonAt(one)} href={`${all}?at=${one.id}`} />{/each}</Section>{/if}
  {/if}
  <Friends of={known.social[game.id]} art={art[0]} quiet={!game.finished} />
  {#if game.alike.length}<Section title="More like it" steps>{#each game.alike as one (one.id)}<Title title={shownOf(one)} {known} />{/each}</Section>{/if}
  {#if game.facts.length}<Section title="About" list><Cells label="Details">{#each game.facts as { label, value }, i (i)}<Cell {label} line={value} long />{/each}</Cells></Section>{/if}
</Page>
