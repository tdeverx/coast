<!-- The end of what was shared, on the whole screen. Your stars are the large number, cut out of its picture, and once you have sent them the sender's stand beside them. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Dock, Field, Kept, Rating, Stack, Stub, Swap, Text, reactions, type Face } from 'coastal';
  import type { SharedLink } from './link.svelte';
  import { coverOf } from './shown';
  let { link, onplay }: { link: SharedLink; onplay: () => void } = $props();
  const card = $derived(link.card!), art = $derived(coverOf(card)), answer = $derived(link.guest?.answer), theirs = $derived(link.guest?.theirs), { sender } = $derived(link);
  /** Only asked for when nobody knows it, as the sender would not know who it is from. */
  const known = $derived(!!link.guest?.you.name);
</script>

{#snippet number(who: Face, stars: number)}<Kept many={stars} name={who.name} line="Out of 5" {art} faces={[who]} marks={false} />{/snippet}

<Dock at="center" wide={!!answer}>
  <Stack>
    {#if answer}
      <Stack center><Stack across="wrap" gap="section" center>
        <Stack center>
          {#if answer.stars}{@render number(link.you, answer.stars)}{:else}<Card shape="circle" name={link.you.name} art={link.you.art} />{/if}
          {#if answer.words || answer.felt}<Text as="p" role="read">{[answer.felt, answer.words].filter(Boolean).join('  ')}</Text>{/if}
        </Stack>
        {#if theirs && sender}{@render number(sender, theirs)}{/if}
      </Stack></Stack>
      <Stack center><Button icon="replay" label={link.reads ? 'Read again' : 'Watch again'} busy={link.busy} onclick={onplay} /></Stack>
    {:else}
      <Swap id={link.stars ? 'stars' : 'title'} what={{ stars: link.stars }}>{#snippet children({ stars })}<Stack center>
        {#if stars}{@render number(link.you, link.stars || stars)}
        {:else if link.when}<Stub day={link.when.day} line={link.when.at} {art} faces={link.people.filter((one) => !one.you)}><Card name={card.title} {art} onclick={onplay} /></Stub>
        {:else}<Card shape="poster" name={card.title} {art} onclick={onplay} />{/if}
      </Stack>{/snippet}</Swap>
      <Stack center><Text as="h1" role="hero">How was it?</Text></Stack>
      <Cells label="Your answer" disabled={link.busy} state={link.wrong ? 'wrong' : undefined} message={link.wrong}>
        <Cell icon="star" label="Your stars" only><Rating bind:value={link.stars} /></Cell>
        <Cell label="What you felt" only>{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} pressed={link.felt === sign} passed={!!link.felt && link.felt !== sign} onclick={() => (link.felt = link.felt === sign ? undefined : sign)} />{/each}</Cell>
        <Cell icon="chat" label="Words"><Field bind:value={link.words} length={500} note={link.words ? undefined : 'Optional'} /></Cell>
        {#if !known}<Cell icon="user" label="You are"><Field bind:value={link.name} length={40} note={link.name ? undefined : 'Your name'} /></Cell>{/if}
      </Cells>
      <Stack center><Button tinted icon="send" label={sender ? `Send to ${sender.name}` : 'Send'} disabled={!link.says} busy={link.busy} hint={sender ? `Then you see what ${sender.name} gave it` : undefined} onclick={() => void link.send()} /></Stack>
    {/if}
  </Stack>
</Dock>
