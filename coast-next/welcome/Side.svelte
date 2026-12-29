<!-- The sidebar after you were away: it opens with the greeting, and once that is skipped it is what it always is, what is going on and your friends, in the order of what matters most: what you are in or go to, what came in lately, with what cannot wait at the top of it, your week, your friends and what they pass on, what is yours and, at the foot, everything there is to set. Whoever looks after the server has the same, with the way Backstage before what came in lately, which says who uses the line. What waits for an answer there stands in there. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Page, Rows, Section, Stack, Swap, type NoteContent } from '../../coastal';
  import { useLink, useMotion } from '../../coastal/materials/linked.svelte';
  import Title from '../card/Title.svelte';
  import { from } from '../for-you/media';
  import { face } from '../hub-rows/going.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
  import Mini from '../settings/Mini.svelte';
  import { passed, week } from './list';
  import Arrives from './new/Arrives.svelte';
  import Bars from './new/Bars.svelte';
  import Briefing from './new/Briefing.svelte';
  import Entry from './new/Entry.svelte';
  import Near from './new/Near.svelte';
  import Part from './new/Part.svelte';
  import Widget from './new/Widget.svelte';
  import Yours from './new/Yours.svelte';
  import type { Welcome } from './welcome.svelte';
  let { welcome, hub }: { welcome: Welcome; hub: Hub } = $props();
  const film = (id: string) => from(0).find((title) => title.id === id)!;
  const time = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(' ');
  const link = useLink(), { follow } = useMotion();
  let element = $state<HTMLElement>(), foot = $state<HTMLElement>();
  const column = () => element?.closest<HTMLElement>('[role="group"]');
  // What comes in its place starts at its top.
  $effect(() => { if (welcome.greets) return; return top(); });
  const top = () => { const at = column(); if (at?.scrollTop) return link.glideTo(at, () => 0); };
  /** Everything in it is made, not only what is near. */
  let whole = $state(false);
  // The settings stand at its foot, so the settings button goes there.
  $effect(() => { if (welcome.greets) return; hub.inline = () => { whole = true; const at = column(); if (at && foot) link.glideTo(at, () => at.scrollHeight - at.clientHeight - Math.max(0, foot!.offsetHeight - at.clientHeight)); }; return () => { hub.inline = undefined; }; });
  /** What came in lately and does not stand above already. Answered in the greeting, it is dealt with. */
  const few = 3; // by hand: enough to see what is new, the rest is in Activity
  const news = $derived(hub.history.own.filter(({ note }) => note.id !== 'party' && !(note.id === 'bea' && welcome.answers.friend !== undefined)).toSorted((a, b) => b.at - a.at));
  const activity = () => { if (hub.place !== 'activity') hub.go('activity'); };
  /** Quick links: each to a page in here that people come back to. Some of those stand under Settings too. */
  const ways = $derived([
    { name: 'Later', line: String(welcome.later.length), art: film('amber-route').wide, onclick: () => welcome.into('later') },
    { name: 'Lists', line: String(welcome.lists.length), art: film('glasshouse-nine').wide, onclick: () => welcome.into('lists') },
    { name: 'Taste', line: `${welcome.likes} you like`, art: film('hollow-tide').wide, onclick: () => welcome.into('taste') },
    { name: 'Requests', line: String(welcome.asked.length), art: film('understory').wide, onclick: () => welcome.into('requests') },
  ]);
  /** The way Backstage, with who uses the line on it and all that waits in there. */
  const owner = $derived(hub.running.people.me.role === 'owner');
  const server = $derived.by(() => { const note = hub.pinned.find(({ id }) => id === 'server'); return note && { ...note, news: hub.behind + (owner ? hub.running.open : 0) }; }), parties = $derived(hub.pinned.filter(({ id }) => id !== 'server'));
  /** What you are in, or said yes to, is written large. An invite is not, and waits in what came in. */
  const going = $derived(parties.filter(({ big }) => big)), invites = $derived(parties.filter(({ big }) => !big));
  // Whatever you join goes to the top, and so do you, from where you were: the row that takes the focus over would scroll to itself.
  const many = $derived(going.length);
  let was = 0;
  $effect(() => {
    const more = many > was, at = column(), from = at?.scrollTop ?? 0;
    was = many;
    if (more && at && !untrack(() => welcome.greets)) void tick().then(tick).then(() => { at.scrollTo({ top: from, behavior: 'instant' }); link.moved([at]); top(); });
  });
  /** Requests are answered Backstage, and what you asked for has its own way in under Yours. What is left of those rows is what Coast wants to know. */
  const urgent = $derived(owner ? [] : hub.rows.filter(({ id }) => id !== 'requests' && !id.startsWith('mine-')));
  /** What cannot wait stands at the top of it, for as long as it does: invites, what Coast wants to know before it takes something away, and who waits for a yes or a no. */
  const asks = ({ note }: (typeof news)[number]) => !!note.actions?.some(({ tone }) => tone === 'danger');
  const pinned = $derived([...invites, ...urgent, ...news.filter(asks).map(({ note }): NoteContent => ({ ...note, open: activity }))]), rest = $derived(news.filter((one) => !asks(one)));
  const lately = $derived([...pinned, ...rest.slice(0, few).map(({ note }): NoteContent => ({ ...note, open: activity })), { id: 'activity', icon: 'bell', title: 'All activity', line: `${Math.max(0, rest.length - few)} more`, open: activity } as NoteContent]);
  let day = $state<string>();
  const most = Math.max(...week.map(({ minutes }) => minutes)), all = week.reduce((sum, { minutes }) => sum + minutes, 0);
  const one = $derived(week.find((one) => one.day === day));
</script>

{#snippet recent()}<Rows label="Recent" notes={lately} />{/snippet}

<div class="side" bind:this={element}><Swap fit="high" id={welcome.greets ? `greeting ${welcome.times}` : 'sidebar'} what={{ greets: welcome.greets }}>{#snippet children({ greets })}{#if greets}<Briefing {welcome} {hub} />{:else}<Arrives>
  <Stack>
    <div class="top">
      <div class="going" {@attach follow('--held', () => Number(!!going.length), 'push', '')}><Rows label="Where you are going" notes={going} /></div>
      {#if server}<Entry {welcome} note={server} />{:else}{@render recent()}{/if}
    </div>
    {#if server}{@render recent()}{/if}
    <Widget title="Your week" number={time(one?.minutes ?? all)} word={one?.day ?? 'This week'}>
      <Bars label="Your week" bars={week.map(({ day, title, minutes }) => ({ id: day, label: `${day}, ${time(minutes)}, mostly ${film(title).name}`, short: day[0], art: film(title).tall, much: minutes / most }))} onpoint={(id) => { day = id; }} />
    </Widget>
    {#if hub.settings.now.social}<Near now={whole}><Rows named label="Friends" notes={hub.friends.rows} /></Near>{/if}
    <Near now={whole}><Part title="From friends"><div class="cards"><Page><Section title="From friends" alone>{#each passed as { title, by, facts } (title)}<Title title={{ ...film(title), facts }} caption owner={hub.admin} more={{ by: face(by) }} onplay={() => hub.shows?.(title)} />{/each}</Section></Page></div></Part></Near>
    <Near now={whole}><Yours title="Yours" {ways} /></Near>
    <div bind:this={foot}><Near now={whole}><Part title="Settings"><Mini settings={hub.settings} managed={hub.managed} says={hub.says} onopen={(tab) => (tab === 'requests' ? welcome.into('requests') : hub.into([tab]))} /></Part></Near></div>
  </Stack>
</Arrives>{/if}{/snippet}</Swap></div>

<style>
  /* What joins at the top, or is made on the way down, moves nothing by itself: a glide on its way would take that for a hand. */
  .side { overflow-anchor: none; }
  /* Its gap comes and goes with what is in it. */
  .top { display: grid; grid-template-columns: minmax(0, 1fr); }
  .going { --held: 0; margin-block-end: calc(var(--held) * var(--space-gap)); }
  /* The column makes room for a row that is a section right in it. This one stands deeper, so it asks for the same: the cards go on past the side and run out along with the blur behind it. */
  :global([role='group']:has(.cards)) { --lead: clamp(0px, (100vw - var(--width-side)) * 1000, var(--reach-blur)); left: calc(var(--space-section) - var(--lead)); padding-inline-start: var(--lead); }
  /* As high as every card on a page, where a side would have them smaller. */
  .cards { --outer-card: var(--size-card); }
</style>
