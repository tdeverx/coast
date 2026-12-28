<!-- A new party, or one that changes, one page at a time: how it goes, what is on, when, and who comes. From the second on its ticket stands over that. The way back is the sidebar's own. -->
<script lang="ts">
  import { Card, Cell, Cells, Crowd, Empty, Field, Section, Stack, Switch, Waiting, Weeks } from 'coastal';
  import type { MediaView } from '#lib/ui/types.js';
  import { most, reminders, tones } from '#lib/planning/parties.js';
  import { shownOf } from '../titles';
  import type { Draft, Step } from './draft.svelte';
  import { ahead, FAR, isOver, isoOf, startsAt, times, WEEK } from './moments';
  import Night from './Night.svelte';
  import { coverOf, faceOf, toneOf, whenOf, type Planning } from './planning.svelte';
  import Ticket from './Ticket.svelte';
  let { draft, planning, step, onfind }: { draft: Draft; planning: Planning; step: Step; /** The ticket is pressed, for something to watch. */ onfind: () => void } = $props();

  const who = $derived(draft.who.join());
  // Someone more, or someone less: another list.
  $effect(() => { const gone = new AbortController(); void planning.look(who ? who.split(',') : [], '', gone.signal); return () => gone.abort(); });
  const named = $derived(planning.friends?.map(({ id }) => id).join());
  $effect(() => { if (!named || who) return; const gone = new AbortController(); void planning.hints(gone.signal); return () => gone.abort(); });
  const picked = $derived(draft.who.flatMap((id) => planning.named(id) ?? []));
  /** Popcorn for who comes. Eyes say that what is on is on their list. */
  const people = $derived((planning.friends ?? []).map((one) => { const comes = draft.who.includes(one.id); return { ...faceOf(one), near: comes ? 1 : 0, sign: comes ? '🍿' : draft.titles.some(({ id }) => planning.theirs?.wants[id]?.includes(one.id)) ? '👀' : undefined, open: () => draft.brings(one.id) }; }));

  const given = $derived(planning.shared);
  /** What is picked stays in sight, also when it is on nobody's list. */
  const all = $derived(!given ? [] : [...draft.titles.filter(({ id }) => !given.titles.some((one) => one.id === id)), ...given.titles]);
  const label = $derived(!picked.length ? 'On your list' : picked.length === 1 ? `On ${picked[0]!.name}’s list` : 'On their lists');
  /** Nobody is picked yet, so what their friends want helps too. by hand: a few to choose from, the search has the rest */
  const theirs = $derived(draft.who.length ? [] : (planning.theirs?.titles ?? []).filter((one) => !all.some(({ id }) => id === one.id)).slice(0, 8));
  const wants = (id: string) => ((draft.who.length ? given : planning.theirs)?.wants[id] ?? []).flatMap((one) => planning.named(one) ?? []);

  const open = $derived(draft.picked.filter((one) => !isOver(one)).map(isoOf).sort()), one = $derived(open.length === 1 ? open[0]! : null), art = $derived(draft.titles[0] && (shownOf(draft.titles[0], true).wide || undefined));
  const colors: Record<(typeof tones)[number], string> = { info: 'Blue', success: 'Green', warning: 'Amber', danger: 'Red' }, tone = $derived(toneOf(draft));
  const before: Record<(typeof reminders)[number], string> = { 5: '5 min before', 15: '15 min before', 30: '30 min before', 60: '1 hr before', 1440: '1 day before' };
</script>

{#snippet card(title: MediaView)}
  {@const shown = shownOf(title)}{@const by = wants(title.id)}
  <Card name={shown.name} caption art={shown.talls} picked={draft.titles.length ? draft.titles.some(({ id }) => id === title.id) : undefined} badges={by.length ? [{ id: 'wants', label: `On the list of ${by.map(({ name }) => name).join(', ')}`, faces: by.map(faceOf) }] : []} corners={{ 'top-left': ['wants'] }} onclick={() => draft.shows(title)} />
{/snippet}
{#snippet nothing()}
  {#if planning.failed}<Empty icon="warning" title="Coast can’t be reached" line="It asks again when you change something." />
  {:else}<Empty icon="bookmark" title="Nothing you can watch here" line="Search for something instead." />{/if}
{/snippet}
{#snippet comes()}<Waiting as="tiles" many={2} />{/snippet}
{#snippet looks()}
  {#each draft.titles as title (title.id)}{@const shown = shownOf(title, true)}<Cell art={shown.wide || undefined} label={draft.titles.length > 1 ? shown.name : 'Its picture'} pressed={!tone && coverOf(draft) === title} onclick={() => (draft.look = title.id)} />{:else}<Cell icon="image" label="Its picture" pressed={!tone} onclick={() => (draft.look = null)} />{/each}
  {#each tones as id (id)}<Cell icon="ticket" tone={id} label={colors[id]} pressed={tone === id} onclick={() => (draft.look = id)} />{/each}
{/snippet}
{#snippet earlier()}{#each reminders as minutes (minutes)}<Cell label={before[minutes]} pressed={draft.remind === minutes} onclick={() => (draft.remind = minutes)} />{/each}{/snippet}

{#snippet ticket()}<Ticket party={draft} when={open.length ? whenOf({ startsAt: one, slots: open }) : 'When?'} startsAt={one} faces={picked.map(faceOf)} onclick={onfind} />{/snippet}

{#if step === 'how'}
  <Stack gap="section">
    <Cells>
      <Cell icon="ticket" label="Name"><Field label="What the party is called" placeholder="Optional" length={most.name} bind:value={draft.name} /></Cell>
      <Cell icon="chat" label="Note"><Field label="A note with the invite" placeholder="Bring snacks" length={most.note} bind:value={draft.note} /></Cell>
      <Cell icon="sparkle" label="Ticket" value={tone ? colors[tone] : 'Its picture'} menu={looks} />
      <Cell icon="bell" label="Reminder" value={before[draft.remind as keyof typeof before]} menu={earlier} />
    </Cells>
    <Cells>
      <Cell icon="friends" label="Friends can bring someone"><Switch label="Friends can bring someone" bind:on={draft.lets.bring} /></Cell>
      <Cell icon="bookmark" label="Friends can suggest more"><Switch label="Friends can suggest more" bind:on={draft.lets.suggest} /></Cell>
      <Cell icon="play" label="Everyone can pause and skip"><Switch label="Everyone can pause and skip" bind:on={draft.lets.control} /></Cell>
    </Cells>
  </Stack>
{:else if step === 'what'}
  {@render ticket()}
  {#if draft.titles.length > 1}<Section title="Your night" alone list="whole"><Night titles={draft.titles} pause={draft.pause} startsAt={one} onpause={(pause) => (draft.pause = pause)} onmove={draft.shifts} onout={(id) => draft.shows(draft.titles.find((one) => one.id === id)!)} /></Section>{/if}
  <Section title={label} list="cards" size="large" instead={all.length ? undefined : given || planning.failed ? nothing : comes}>{#each all as title (title.id)}{@render card(title)}{/each}</Section>
  {#if theirs.length}<Section title="On your friends’ lists" list="cards" size="large">{#each theirs as title (title.id)}{@render card(title)}{/each}</Section>{/if}
{:else}
  <Stack>
    {@render ticket()}
    {#if step === 'when'}
      <Weeks label="When" days={ahead(draft.days)} {times} {art} from={draft.picked[0]?.split(' ')[1] ?? startsAt(draft.titles.length)} picked={draft.picked} past={isOver} onpick={draft.picks} />
      {#if draft.days < FAR}<Cells><Cell icon="down" label="More days" onclick={() => (draft.days += WEEK)} /></Cells>{/if}
    {:else if people.length}<Crowd label="Who comes" {people} />
    {:else if planning.friends}<Empty icon="friends" title="Nobody to ask yet" line="Friends who have parties turned on show up here." />
    {:else if planning.failed}{@render nothing()}
    {:else}<Waiting as="tiles" many={3} />{/if}
  </Stack>
{/if}
