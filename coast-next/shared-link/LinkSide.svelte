<!-- The side of a shared link: who sent it and how long it is open, tonight's ticket and who comes. -->
<script lang="ts">
  import { Avatar, Button, Card, Cell, Cells, Crowd, Field, Rows, Side, Stack, Stub, Text, clock } from '../../coastal';
  import LinkPicture from './LinkPicture.svelte';
  import { others, sender, until, type Given } from './given';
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
  const crowd = $derived([{ ...sender, line: 'Has the controls' }, { ...others[1]!, line: 'Is here' }, { ...link.you, line: link.joined ? 'You’re in' : undefined, open: () => (link.picking = true) }]);
  const picking = $derived(link.picking && moment === 'tonight');
</script>

{#snippet picture()}<LinkPicture name={link.you.name} bind:art={link.art} />{/snippet}
{#snippet ticket()}<Stack center><Stub day="Tonight" line="21:00" art={it.tall} faces={others}><Card size="alone" name={it.name} art={it.tall} onclick={onplay} /></Stub></Stack>{/snippet}

<Side label={`From ${sender.name}`} open={shown && link.open && moment !== 'after'} onclose={() => (link.open = false)} footed={!picking} page={picking ? { id: 'picture', title: 'Your picture', named: true, content: picture } : undefined} back={picking ? () => (link.picking = false) : undefined}>
  {#snippet foot()}
    {#if moment === 'tonight'}<Button tinted tone={link.ready ? 'success' : undefined} icon={link.ready ? 'play' : 'ticket'} label={link.ready ? 'Play together' : 'I’ll be there'} pressed={link.joined && !link.ready} whenOn={{ icon: 'check', label: 'You’re in' }} onclick={() => { if (link.ready) onplay(); else if (link.joined) link.joined = false; else link.join(); }} />
    {:else}<Button tinted icon={it.does.icon} label={it.does.label} onclick={onplay} />{/if}
  {/snippet}
  <Stack>
    {#if moment === 'tonight'}
      {@render ticket()}
      <Stack center gap="tight"><Text as="h1" role="title" counts>{link.ready ? 'Everyone is ready' : `Starts in ${clock(link.left)}`}</Text></Stack>
      <Cells label="About you"><Cell icon="user" label="You are"><Field bind:value={link.name} note={link.name ? undefined : 'Your name'} /></Cell><Cell icon="image" label="Your picture" opens onclick={() => (link.picking = true)}><Avatar name="" art={link.art} /></Cell></Cells>
      <Crowd label="Who is coming" people={crowd} />
    {:else}
      <Card size="alone" {shape} name={it.name} art={it.tall} onclick={onplay} />
      <Rows label="Who sent it" notes={[{ id: 'from', title: `${sender.name} sent you this`, line: it.name, faces: [sender] }]} />
      <Cells label="About the link"><Cell icon="clock" label="Open until" value={until(minutes)} /><Cell icon="user" label="Just for you" line="Nobody sees where you are in it" /></Cells>
      <Cells label="Coast"><Cell icon="arrow" label="Sign in" line="If you have Coast too" opens onclick={onsign} /></Cells>
    {/if}
  </Stack>
</Side>
