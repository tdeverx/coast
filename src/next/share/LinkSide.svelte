<!-- The side of a shared link: who sent it and how long it is open, or tonight's ticket and who comes. -->
<script lang="ts">
  import { Avatar, Button, Card, Cell, Cells, Crowd, Field, Profile, Rows, Side, Stack, Stub, Text, clock } from 'coastal';
  import { feltBy } from '../hub/party';
  import Picture from '../settings/yours/Picture.svelte';
  import { packs } from '../settings/yours/pictures';
  import type { SharedLink } from './link.svelte';
  import { callOf, coverOf, untilOf } from './shown';
  let { link, shown, does, onplay, onsign }: {
    link: SharedLink;
    /** Nothing lies over the page. */
    shown: boolean;
    does: { icon: 'play' | 'book'; label: string };
    onplay: () => void;
    /** Someone who has Coast too wants to go in. Not for whoever is in already. */
    onsign?: () => void;
  } = $props();
  const card = $derived(link.card!), art = $derived(coverOf(card)), { sender, party } = $derived(link);
  let pack = $state<string>();
  const picking = $derived(link.picking && !!party);
  const felt = $derived(feltBy(link.said));
  const people = $derived(link.people.map(({ id, you, ...one }) => ({ ...one, sign: felt.get(id), open: link.host ? (you ? undefined : () => (link.meeting = id)) : you ? () => (link.picking = true) : undefined })));
  // On its way out it stays who it was.
  let last = $state.raw<typeof link.met>();
  $effect.pre(() => { if (link.met) last = link.met; });
  const says = $derived(link.runs && !link.host ? `${sender?.name ?? 'The host'} has started` : link.here ? 'Everyone is ready' : link.left ? `Starts in ${clock(link.left)}` : 'Any moment now');
</script>

{#snippet picture()}<Picture name={link.you.name} face={link.art} own={false} wear={link.wear} onopen={(id) => (pack = id)} />{/snippet}
{#snippet set()}<Picture name={link.you.name} face={link.art} {pack} own={false} wear={link.wear} onopen={() => {}} />{/snippet}

{#snippet guest()}{#if last}<Stack>
  <Profile name={last.name} art={last.art} line={last.line} />
  <Cells label="In your party"><Cell icon="logout" label="Take out of the party" danger onclick={() => link.takeOut(last!)} /></Cells>
</Stack>{/if}{/snippet}

<Side label={sender ? `From ${sender.name}` : 'Shared with you'} open={shown && link.open} onclose={() => (link.open = false)} footed={!picking && !link.met}
  page={picking ? { id: 'picture', title: 'Your picture', named: true, content: picture } : link.met ? { id: link.met.id, title: link.met.name, named: true, content: guest } : undefined}
  deeper={picking && pack ? { id: pack, title: packs.find(({ id }) => id === pack)?.name ?? 'Pictures', content: set } : undefined}
  back={picking ? () => { if (pack) pack = undefined; else link.picking = false; } : link.met ? () => { link.meeting = undefined; } : undefined}>
  {#snippet foot()}
    {#if party && !link.starts}<Button tinted icon="ticket" label="I’ll be there" pressed={link.coming} whenOn={{ icon: 'check', label: 'You’re in' }} busy={link.busy} onclick={() => void link.come()} />
    {:else}<Button tinted tone={party && link.here ? 'success' : undefined} icon={does.icon} label={does.label} busy={link.busy} onclick={onplay} />{/if}
  {/snippet}
  <Stack>
    {#if party}
      <Stack center>
        {#if link.when}<Stub day={link.when.day} line={link.when.at} {art} faces={people.slice(0, 1)}><Card size="alone" name={card.title} {art} onclick={link.starts ? onplay : undefined} /></Stub>
        {:else}<Card size="alone" name={card.title} {art} onclick={link.starts ? onplay : undefined} />{/if}
      </Stack>
      <Stack center gap="tight"><Text as="h1" role="title" counts>{says}</Text></Stack>
      {#if !link.host}<Cells label="About you" state={link.wrong ? 'wrong' : undefined} message={link.wrong}>
        <Cell icon="user" label="You are"><Field bind:value={link.name} length={40} note={link.name ? undefined : 'Your name'} ondone={link.call} /></Cell>
        <Cell icon="image" label="Your picture" opens onclick={() => (link.picking = true)}><Avatar name="" art={link.art} /></Cell>
      </Cells>{/if}
      <Crowd label="Who is coming" {people} />
    {:else}
      <Card size="alone" shape={card.kind === 'track' ? 'square' : 'poster'} name={card.title} {art} onclick={onplay} />
      <Rows label="Who sent it" notes={[{ id: 'from', title: link.host ? 'You shared this' : sender ? `${sender.name} sent you this` : 'Someone sent you this', line: callOf(card), faces: sender && !link.host ? [sender] : undefined, icon: 'link' }]} />
      <Cells label="About the link"><Cell icon="clock" label="Open until" value={untilOf(card.expiresAt, new Date(link.now))} />{#if !link.host}<Cell icon="user" label="Just for you" line="Nobody sees where you are in it" />{/if}</Cells>
      {#if onsign}<Cells label="Coast"><Cell icon="arrow" label="Sign in" line="If you have Coast too" opens onclick={onsign} /></Cells>{/if}
    {/if}
  </Stack>
</Side>
