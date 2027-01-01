<!-- A party everyone is asked to. For the host: who said what, and what can still change. For whoever is asked: when, with whom, and another time if that does not fit. -->
<script lang="ts">
  import { Card, Cell, Cells, Crowd, Rows, Section, Stack, Weeks, type NoteContent } from 'coastal';
  import { best, most, type PlannedParty } from '#lib/planning/parties.js';
  import type { Going } from '../hub/going.svelte';
  import { shownOf } from '../titles';
  import { ahead, amid, FAR, isOver, isoOf, momentOf, only, says, startsAt, times, WEEK } from './moments';
  import Night from './Night.svelte';
  import { faceOf, whenOf, type Planning } from './planning.svelte';
  import Ticket from './Ticket.svelte';
  let { party, planning, going }: { party: PlannedParty; planning: Planning; going: Going } = $props();
  const mine = $derived(planning.mine(party)), own = $derived(planning.own(party)), art = $derived((party.titles[0] && shownOf(party.titles[0], true).wide) || undefined);
  let more = $state(false), along = $state(false), other = $state(false), days = $state(WEEK);
  // Who else there is to ask is only looked up once someone wants to.
  $effect(() => { if (!more) return; const gone = new AbortController(); void planning.look([], '', gone.signal, party.club?.id ?? ''); return () => gone.abort(); });

  // What someone who comes could say, once they may.
  const lets = $derived(party.lets), id = $derived(party.id);
  $effect(() => { if (mine || !(lets.suggest || lets.bring)) return; const gone = new AbortController(); void planning.joins(id, gone.signal); return () => gone.abort(); });
  const around = $derived(planning.around?.of === id ? planning.around : undefined);
  const fans = (likes: string[]) => [party.host, ...party.asked].filter((one) => likes.includes(one.id));
  /** What is suggested, and for someone who may that too what is on their own list. by hand: a row to look through, not a library */
  const ideas = $derived([...party.ideas, ...(mine || !lets.suggest ? [] : (around?.titles ?? []).filter((one) => ![...party.titles, ...party.ideas.map(({ title }) => title)].some(({ id }) => id === one.id)).slice(0, 12).map((title) => ({ title, likes: [] as string[] })))]);
  const likes = (titleId: string, on: boolean) => void planning.tell(party, mine ? { action: 'take', titleId } : { action: 'like', titleId, on }, mine ? 'Putting that on' : 'Suggesting that');

  const word = { yes: 'Coming', no: 'Can’t', asked: 'Asked' } as const;
  const people = $derived([
    { ...faceOf(party.host), line: mine ? 'You' : 'Host' },
    ...party.asked.map((one) => ({ ...faceOf(one), line: one.id === own?.id ? 'You' : word[one.answer], near: one.answer === 'yes' ? 1 : 0, sign: one.answer === 'yes' ? '🍿' : undefined })),
  ]);
  const wishes = $derived<NoteContent[]>(!mine ? [] : party.asked.flatMap((one) => (!one.wish ? [] : [{ id: `wish-${one.id}`, title: `${says(one.wish)}?`, line: one.name, faces: [faceOf(one)], actions: [
    { text: 'Move it', tone: 'success', run: () => void planning.tell(party, { action: 'move', friendId: one.id }, 'Moving it') }, { text: `Keep the time, and tell ${one.name}`, icon: 'close', tone: 'danger', run: () => void planning.tell(party, { action: 'keep', friendId: one.id }, 'That answer') },
  ] }])));

  /** The moments there are to choose from, who can make them, and which count: what most can, or what you can yourself. */
  const slots = $derived(party.slots.map(momentOf)), room = $derived(only(slots)), makes = $derived(planning.made(party));
  const faces = $derived(Object.fromEntries(party.slots.map((slot, i) => [slots[i]!, party.asked.filter((one) => (one.id === own?.id ? makes : one.slots).includes(slot)).map(faceOf)])));
  const lit = $derived(mine ? (party.asked.some((one) => one.slots.length) ? [momentOf(best(party)!)] : []) : makes.map(momentOf));
  const press = (moment: string) => { const at = party.slots[slots.indexOf(moment)]!; if (mine) void planning.tell(party, { action: 'settle', at }, 'Picking the time'); else planning.makes = { ...planning.makes, [party.id]: makes.includes(at) ? makes.filter((one) => one !== at) : [...makes, at] }; };

  const others = $derived((mine ? planning.friends : around?.friends)?.filter(({ id }) => !party.asked.some((one) => one.id === id) && id !== party.host.id) ?? []);
  const begin = (at: number) => void planning.start(party, at, going.invite, going.with);
</script>

{#snippet asks()}
  {#each others as one (one.id)}<Cell art={one.avatar ?? undefined} label={one.name} onclick={() => void planning.tell(party, { action: mine ? 'ask' : 'bring', friendId: one.id }, `Asking ${one.name}`)} />
  {:else}<Cell label={(mine ? planning.friends : around) ? 'Everyone is asked' : 'Looking'} busy={!(mine ? planning.friends : around)} />{/each}
{/snippet}

{#snippet does()}
  <Cells>
    {#if mine}
      <Cell icon="clock" label="Change it" opens onclick={() => planning.alter(party)} />
      {#if party.asked.length < most.asked}<Cell icon="friends" label="Ask someone else" details={asks} bind:open={more} />{/if}
      <Cell icon="close" label="Call it off" danger busy={planning.busy} onclick={() => void planning.tell(party, { action: 'off' }, 'Calling it off')} />
    {:else}
      {#if party.startsAt}<Cell icon="clock" label="Another time" value={own?.wish ? amid(says(own.wish)) : ''} pressed={other} onclick={() => (other = !other)} />{/if}
      {#if lets.bring && party.asked.length < most.asked}<Cell icon="friends" label="Bring someone" details={asks} bind:open={along} />{/if}
      <!-- With a time that is set, whoever comes has this at the foot. -->
      {#if own?.answer !== 'yes' || party.slots.length}<Cell icon="close" label="Can’t go" danger busy={planning.busy} onclick={() => void planning.tell(party, { action: 'answer', answer: 'no' }, 'That answer')} />{/if}
    {/if}
  </Cells>
  {#if other && !mine && party.startsAt}
    <Weeks label="When you would rather" days={ahead(days)} {times} {art} from={momentOf(party.startsAt).split(' ')[1] ?? startsAt(party.titles.length)} picked={own?.wish ? [momentOf(own.wish)] : []} past={isOver} onpick={(moment) => { const at = isoOf(moment); void planning.tell(party, { action: 'wish', at: own?.wish === at ? null : at }, 'Asking for that'); }} />
    {#if days < FAR}<Cells><Cell icon="down" label="More days" onclick={() => (days += WEEK)} /></Cells>{/if}
  {/if}
{/snippet}

<Stack>
  <Ticket {party} when={whenOf(party)} startsAt={party.startsAt} />
  {#if party.note}<Rows label="What they say" notes={[{ id: 'note', title: party.note, line: mine ? 'Your note' : party.host.name, faces: [faceOf(party.host)] }]} />{/if}
  {#if slots.length}<Weeks label={mine ? 'Who can make which time' : 'When you can'} days={room.days} times={room.times} {art} picked={slots} only {lit} {faces} onpick={press} />
  {:else}<Crowd label="Who comes" {people} />{/if}
  <Rows label="What they ask" notes={wishes} />
  {#if party.titles.length > 1}<Night titles={party.titles} pause={party.pause} startsAt={party.startsAt} onopen={mine && !slots.length ? (id) => begin(party.titles.findIndex((one) => one.id === id)) : undefined} />{/if}
  {#if !ideas.length}{@render does()}{/if}
</Stack>
{#if ideas.length}<Section title={mine ? 'They suggest' : 'What else?'}>{#each ideas as { title, likes: by } (title.id)}
  {@const shown = shownOf(title)}{@const who = fans(by)}
  <Card name={shown.name} art={shown.talls} badges={who.length ? [{ id: 'likes', label: `${who.map(({ name }) => name).join(', ')} would like it`, faces: who.map(faceOf) }] : []} corners={{ 'top-left': ['likes'] }} onclick={() => likes(title.id, !by.includes(own?.id ?? ''))} />
{/each}</Section>
<Stack>{@render does()}</Stack>{/if}
