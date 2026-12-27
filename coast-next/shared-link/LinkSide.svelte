<!-- The side of a shared link: who sent it and how long it is open, tonight's ticket and who comes, or what they thought when it was over. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Crowd, Field, Rating, reactions, Rows, Side, Stack, Stub, Text, clock } from '../../coastal';
  import { answer, others, sender, until, type Given } from './given';
  import type { Moment, SharedLink } from './link.svelte';
  let { link, moment, it, shown, minutes, onplay, onsign }: {
    link: SharedLink; moment: Moment; it: Given;
    /** Nothing plays over it. */
    shown: boolean;
    /** How long the link is still open. */
    minutes: number;
    onplay: () => void;
    /** Someone who has Coast too wants to go in. */
    onsign: () => void;
  } = $props();
  const shape = $derived(it.sort === 'song' ? 'square' as const : 'poster' as const);
  const crowd = $derived([{ ...sender, line: 'Has the controls' }, { ...others[1]!, line: 'Is here' }, { ...link.you, line: link.joined ? 'You’re in' : 'New picture', open: link.other }]);
  const both = $derived([{ ...link.you, sign: link.felt }, { ...sender, sign: link.sent ? answer.felt : undefined }]);
</script>

{#snippet ticket()}<Stack center><Stub day="Tonight" line="21:00" art={it.tall} faces={others}><Card size="alone" name={it.name} art={it.tall} onclick={onplay} /></Stub></Stack>{/snippet}

{#snippet thought(name: string, stars: number, words: string)}<Cell icon={stars ? 'star' : 'chat'} tone={stars ? 'warning' : undefined} label={words || name} line={[words && name, stars && `${stars} of 5 stars`].filter(Boolean).join(', ') || undefined} long />{/snippet}

<Side label={moment === 'after' ? 'After the end' : `From ${sender.name}`} open={shown && link.open} onclose={() => (link.open = false)}>
  {#snippet foot()}
    {#if moment === 'after'}{#if link.sent}<Button tinted icon="replay" label="Watch again" onclick={onplay} />{:else}<Button tinted icon="send" label={`Send to ${sender.name}`} disabled={!link.answered} onclick={() => (link.sent = true)} />{/if}
    {:else if moment === 'tonight'}<Button tinted tone={link.ready ? 'success' : undefined} icon={link.ready ? 'play' : 'ticket'} label={link.ready ? 'Play together' : 'I’ll be there'} pressed={link.joined && !link.ready} whenOn={{ icon: 'check', label: 'You’re in' }} onclick={() => { if (link.ready) onplay(); else if (link.joined) link.joined = false; else link.join(); }} />
    {:else}<Button tinted icon={it.does.icon} label={it.does.label} onclick={onplay} />{/if}
  {/snippet}
  <Stack>
    {#if moment === 'tonight'}
      {@render ticket()}
      <Stack center gap="tight"><Text as="h1" role="title" counts>{link.ready ? 'Everyone is ready' : `Starts in ${clock(link.left)}`}</Text></Stack>
      <Cells label="About you"><Cell icon="user" label="You are"><Field bind:value={link.name} note={link.name ? undefined : 'Your name'} /></Cell></Cells>
      <Crowd label="Who is coming" people={crowd} />
    {:else if moment === 'after'}
      {#if link.together && !link.sent}{@render ticket()}{:else}<Crowd label="What you both thought" people={both} />{/if}
      <Stack center><Text as="h1" role="title">{link.sent ? `You and ${sender.name}` : 'What did you think?'}</Text></Stack>
      {#if link.sent}
        <Cells label="What you both thought">{@render thought(link.you.name, link.stars, link.back)}{@render thought(sender.name, answer.stars, answer.words)}</Cells>
      {:else}
        <Cells label="Your answer">
          <Cell icon="star" label="Your stars" only><Rating bind:value={link.stars} /></Cell>
          <Cell label="What you felt" only>{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} pressed={link.felt === sign} passed={!!link.felt && link.felt !== sign} onclick={() => (link.felt = link.felt === sign ? undefined : sign)} />{/each}</Cell>
          <Cell icon="chat" label="Words"><Field bind:value={link.back} note={link.back ? undefined : 'Optional'} /></Cell>
        </Cells>
        <Stack center><Text role="small" quiet>{sender.name}’s answer shows once yours is sent</Text></Stack>
      {/if}
    {:else}
      <Card size="alone" {shape} name={it.name} art={it.tall} onclick={onplay} />
      <Rows label="Who sent it" notes={[{ id: 'from', title: `${sender.name} sent you this`, line: it.name, faces: [sender] }]} />
      <Cells label="About the link"><Cell icon="clock" label="Open until" value={until(minutes)} /><Cell icon="user" label="Just for you" line="Nobody sees where you are in it" /></Cells>
      <Cells label="Coast"><Cell icon="arrow" label="Sign in" line="If you have Coast too" opens onclick={onsign} /></Cells>
    {/if}
  </Stack>
</Side>
