<!-- One of the ideas as the whole page. -->
<script lang="ts">
  import { Button, Hero, Page, type Featured } from '../../coastal';
  import Acts from './Acts.svelte';
  import Channels from './Channels.svelte';
  import Club from './Club.svelte';
  import ClubBeside from './ClubBeside.svelte';
  import Days from './Days.svelte';
  import Edges from './Edges.svelte';
  import { faces, posts, talks } from './feed';
  import type { Does } from './ideas';
  import Moments from './Moments.svelte';
  import Now from './Now.svelte';
  import Plans from './Plans.svelte';
  import { lengthOf, one, pick, tallOf, wideOf } from './pool';
  import Room from './Room.svelte';
  import Round from './Round.svelte';
  import Social from './Social.svelte';
  import { featured, type Told } from './told.svelte';
  import Together from './Together.svelte';
  import WeekBetween from './WeekBetween.svelte';
  let { number, told, does, covered }: { number: number; told: Told; does: Does; covered: boolean } = $props();
  const said = $derived(told.posts.filter(({ says }) => says)), fresh = $derived(told.posts.filter(({ says, stars, days }) => (says || stars) && days < 2).slice(0, 4));
  const shown = (id: string, start: number, more: Partial<Featured>): Featured => { const title = one(id, start); return { id: `${number} ${id}`, name: title.name, logo: title.logo ?? undefined, art: title.large ?? wideOf(title), tint: title.tint ?? undefined, facts: [lengthOf(title), String(title.year ?? ''), ...title.genres.slice(0, 2)].filter(Boolean), ...more }; };
  const tomorrow = shown('forgotten-island', 1, { face: faces('Mira')[0], note: 'Tomorrow at 20:00, with Mira, Joss and Ana' });
  const seen = shown('lanterns', 1, { note: 'You just finished episode 3' });
  const club: Featured = { id: 'club', name: 'The Sunday Scaries', wall: pick(['lanterns', 'loki', 'black-mirror', 'agatha-all-along', 'mayfair-witches', 'game-of-thrones', 'raised-by-wolves', 'the-gilded-age', 'cyberpunk-edgerunners', 'snowfall', 'archer', 'the-passage']).map(tallOf), facts: ['Club', '5 people', 'Every other Sunday'], story: 'One show at a time, two episodes an evening, and nobody watches ahead. Except Mira.' };
  let coming = $state(false);
</script>

{#snippet lead()}
  {#if number === 2 && said[0]}<Hero {covered} titles={[featured(said[0])]}>{#snippet actions()}<Acts post={said[0]!} {does} {told} />{/snippet}</Hero>
  {:else if number === 3}<Moments {told} {does} {covered} posts={fresh} full />
  {:else if number === 7}<Hero {covered} titles={[tomorrow]}>{#snippet actions()}<Button material="clear" icon="check" label={coming ? 'You’re coming' : 'I’m coming'} pressed={coming} onclick={() => (coming = !coming)} /><Button bare material="none" icon="calendar" label="Another evening" onclick={() => {}} /><Button bare material="none" icon="chat" label="Ask something" onclick={() => does.meet('Mira')} />{/snippet}</Hero>
  {:else if number === 8}<Hero {covered} titles={[{ ...featured(posts[0]!), facts: ['Said best this week', 'Mira', posts[0]!.title.name] }]}>{#snippet actions()}<Acts post={posts[0]!} {does} {told} />{/snippet}</Hero>
  {:else if number === 9 || number === 13}<Hero {covered} titles={[club]}>{#snippet actions()}<Button material="clear" icon="chat" label="Say something" onclick={() => does.say(one('lanterns', 1))} /><Button bare material="none" icon="plus" label="Ask someone in" onclick={() => {}} />{/snippet}</Hero>
  {:else if number === 10}<Hero {covered} titles={[seen]}>{#snippet actions()}<Button material="clear" icon="chat" label="Say something" onclick={() => does.say(one('lanterns', 1))} /><Button bare material="none" icon="skip" label="Next episode" onclick={() => does.play(one('lanterns', 1))} />{/snippet}</Hero>
  {:else if number === 11}<Moments {told} {does} {covered} posts={fresh} />{/if}
{/snippet}

{#if number === 12}<Social {told} {does} {covered} />
{:else if number === 3}<Page hero={lead} />
{:else}<Page hero={number === 2 || (number > 6 && (number !== 11 || fresh.length)) ? lead : undefined}>
  {#if number === 1}<Days {told} {does} />
  {:else if number === 2}<Edges {told} {does} {covered} posts={said.slice(1)} />
  {:else if number === 4}{#each talks as talk (talk.title.id)}<Round {talk} {does} {told} />{/each}
  {:else if number === 5}<Room {does} /><Days {told} {does} />
  {:else if number === 6}<Channels {does} /><Days {told} {does} from={1} />
  {:else if number === 7}<Together {does} />
  {:else if number === 8}<WeekBetween {does} />
  {:else if number === 9}<Club {does} {told} />
  {:else if number === 10}<Round talk={talks[0]!} {does} {told} />
  {:else if number === 13}<ClubBeside {told} {does} />
  {:else if number === 11}<Now {does} /><Round talk={talks[0]!} {does} {told} /><Plans {does} /><Days {told} {does} />{/if}
</Page>{/if}
