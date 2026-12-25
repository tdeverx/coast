<!-- The page of one party in the hub: who is in it, what you can do about it, and once you are in, what everyone feels, what is next and who else could come. The picture of the film is in the corner behind it, which is up to the side. -->
<script lang="ts">
  import { Button, Card, Crowd, Rows, Section, Stack, Surface, Swap, reactions, type NoteContent } from '../../coastal';
  import { from } from '../for-you/media';
  import type { Hub } from '../hub/sidebar.svelte';
  import { face, type Page } from './going.svelte';
  let { hub, party, strip = false }: { hub: Hub; party: Page; /** Beside the strip, where one you are in starts with only who is there and the line about it, which leads to the rest. */ strip?: boolean } = $props();
  const { going, friends } = $derived(hub);
  const known = $derived(new Map(friends.all.map((friend) => [friend.name, friend])));
  const people = $derived(party.people.map((name) => { const friend = known.get(name); return { ...face(name), line: name === party.host ? 'Host' : undefined, near: friend && friend.match / 100, sign: party.inside ? going.felt[name] : undefined, open: friend && (() => (hub.open ? hub.meet(friend.id) : hub.peek('friends', [friend.id]))) }; }));
  /** Made up: what each of them picked to watch after this. */
  const next = $derived(from(3).filter(({ id }) => id !== party.party.film).slice(0, 3).map((title, i) => { const who = party.people[(i + 1) % party.people.length]!; return { ...title, line: who === party.you ? 'Your pick' : `${who}’s pick` }; }));
  const others = $derived(friends.around.filter(({ name }) => !party.people.includes(name)).map(({ note, name }): NoteContent => ({ ...note, sign: undefined, actions: [{ text: 'Invite', tone: 'success', run: () => going.invite(party.party.film, name) }] })));
  const feel = (sign: string) => { going.react(sign); hub.feels?.(sign); };
  let more = $state(false);
  // On its way out it stays as it was.
  $effect.pre(() => { if (hub.place === 'party') more = !!hub.at[1]; });
  const brief = $derived(strip && party.inside && !more);
</script>

{#snippet feels()}<Surface material="glass" size="row" nest><Stack across spread gap="nest">{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} onclick={() => feel(sign)} />{/each}</Stack></Surface>{/snippet}
{#snippet rest()}
  <Section title="Up next">{#each next as { id, name, wide, line } (id)}<Card shape="wide" art={wide} {name} caption {line} onclick={hub.shows && (() => hub.shows?.(id))} />{/each}</Section>
  {#if party.inside && others.length}<Stack><Rows named label="Ask someone in" notes={others} /></Stack>{/if}
{/snippet}

<Stack>
  <Crowd label={`In ${party.name}`} {people} />
  <Rows label="This party" notes={[going.line(party, brief ? hub.more : undefined)]} />
  {#if party.inside && !strip}{@render feels()}{/if}
</Stack>
{#if strip}<Swap fit="high" what={brief ? undefined : 'rest'}>{#snippet children()}{#if party.inside}{@render feels()}{/if}{@render rest()}{/snippet}</Swap>{:else}{@render rest()}{/if}
