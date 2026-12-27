<!-- The end of what was shared, on the whole screen. Your stars are the large number, cut out of its picture, and once you have sent them the sender's stand beside them. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Dock, Field, Kept, Rating, reactions, Stack, Stub, Swap, Text, type Face } from '../../coastal';
  import { answer, others, sender, type Given } from './given';
  import type { SharedLink } from './link.svelte';
  let { link, it, onplay }: { link: SharedLink; it: Given; onplay: () => void } = $props();
</script>

{#snippet number(who: Face, stars: number)}<Kept many={stars} name={who.name} line="Out of 5" art={it.tall} faces={[who]} marks={false} />{/snippet}
{#snippet thought(who: Face, stars: number, words: string, felt?: string)}
  <Stack center>
    {#if stars}{@render number(who, stars)}{:else}<Card shape="circle" name={who.name} art={who.art} />{/if}
    {#if words || felt}<Text as="p" role="read">{[felt, words].filter(Boolean).join('  ')}</Text>{/if}
  </Stack>
{/snippet}

<Dock at="center" wide={link.sent}>
  <Stack>
    {#if link.sent}
      <Stack center><Stack across="wrap" gap="section" center>{@render thought(link.you, link.stars, link.back.trim(), link.felt)}{@render thought(sender, answer.stars, answer.words, answer.felt)}</Stack></Stack>
      <Stack center><Button icon="replay" label="Watch again" onclick={onplay} /></Stack>
    {:else}
      <Swap id={link.stars ? 'stars' : 'title'} what={link.stars}>{#snippet children(stars)}<Stack center>
        {#if stars}{@render number(link.you, link.stars || stars)}
        {:else if link.together}<Stub day="Tonight" line="21:00" art={it.tall} faces={others}><Card name={it.name} art={it.tall} onclick={onplay} /></Stub>
        {:else}<Card shape={it.sort === 'song' ? 'square' : 'poster'} name={it.name} art={it.tall} onclick={onplay} />{/if}
      </Stack>{/snippet}</Swap>
      <Stack center><Text as="h1" role="hero">How was it?</Text></Stack>
      <Cells label="Your answer">
        <Cell icon="star" label="Your stars" only><Rating bind:value={link.stars} /></Cell>
        <Cell label="What you felt" only>{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} pressed={link.felt === sign} passed={!!link.felt && link.felt !== sign} onclick={() => (link.felt = link.felt === sign ? undefined : sign)} />{/each}</Cell>
        <Cell icon="chat" label="Words"><Field bind:value={link.back} note={link.back ? undefined : 'Optional'} /></Cell>
      </Cells>
      <Stack center><Button tinted icon="send" label={`Send to ${sender.name}`} disabled={!link.answered} hint={`Then you see what ${sender.name} thought`} onclick={() => (link.sent = true)} /></Stack>
    {/if}
  </Stack>
</Dock>
