<!-- The sidebar after you were away: it opens with the greeting, and once that is skipped it is what it always is, what is going on and your friends, with what came in lately, what is yours, your week and what friends pass on between those. Whoever looks after the server has the same, with the way Backstage saying who uses the line. -->
<script lang="ts">
  import { Cell, Cells, Page, Rows, Section, Stack, Swap, type NoteContent } from '../../coastal';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import Title from '../card/Title.svelte';
  import { from } from '../for-you/media';
  import { face } from '../hub-rows/going.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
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
  const link = useLink();
  let element = $state<HTMLElement>();
  // What comes in its place starts at its top.
  $effect(() => { if (welcome.greets) return; const column = element?.closest<HTMLElement>('[role="group"]'); if (column?.scrollTop) return link.glideTo(column, () => 0); });
  /** What came in lately and does not stand above already. Answered in the greeting, it is dealt with. */
  const recent = 3; // by hand: enough to see what is new, the rest is in Activity
  const news = $derived(hub.history.own.filter(({ note }) => note.id !== 'party' && !(note.id === 'bea' && welcome.answers.friend !== undefined)).toSorted((a, b) => b.at - a.at));
  const activity = () => { if (hub.place !== 'activity') hub.go('activity'); };
  const lately = $derived([...news.slice(0, recent).map(({ note }): NoteContent => ({ ...note, open: activity })), { id: 'activity', icon: 'bell', title: 'All activity', line: `${news.length - recent} more`, open: activity } as NoteContent]);
  const ways = $derived([
    { name: 'Later', count: welcome.later.length, art: film('amber-route').wide, onclick: () => welcome.into('later') },
    { name: 'Lists', count: welcome.lists.length, art: film('glasshouse-nine').wide, onclick: () => welcome.into('lists') },
    { name: 'Requests', count: welcome.asked.length, art: film('winterkeep').wide, onclick: () => welcome.into('requests') },
  ]);
  /** The way Backstage stands where it always does, with who uses the line on it. */
  const server = $derived(hub.pinned.find(({ id }) => id === 'server')), parties = $derived(hub.pinned.filter(({ id }) => id !== 'server'));
  /** What you asked for has its own way in under Yours. */
  const rest = $derived(hub.rows.filter(({ id }) => hub.running.people.me.role === 'owner' || id !== 'requests'));
  const unused = $derived(hub.mine.invites.filter(({ used }) => !used).length);
  let day = $state<string>();
  const most = Math.max(...week.map(({ minutes }) => minutes)), all = week.reduce((sum, { minutes }) => sum + minutes, 0);
  const one = $derived(week.find((one) => one.day === day));
</script>

<div bind:this={element}><Swap fit="high" id={welcome.greets ? `greeting ${welcome.times}` : 'sidebar'} what={{ greets: welcome.greets }}>{#snippet children({ greets })}{#if greets}<Briefing {welcome} {hub} />{:else}<Arrives>
  <Stack>
    <Rows label="What’s going on" notes={parties} />{#if server}<Entry {welcome} note={server} />{/if}<Rows label="Requests" notes={rest} />
    <Rows named label="Recent" notes={lately} />
    <Near><Yours title="Yours" {ways} /></Near>
    <Near><Widget title="Your week" number={time(one?.minutes ?? all)} word={one?.day ?? 'This week'}>
      <Bars label="Your week" bars={week.map(({ day, title, minutes }) => ({ id: day, label: `${day}, ${time(minutes)}, mostly ${film(title).name}`, short: day[0], art: film(title).tall, much: minutes / most }))} onpoint={(id) => { day = id; }} />
    </Widget></Near>
    <Near><Part title="From friends"><Page><Section title="From friends" alone>{#each passed as { title, by, facts } (title)}<Title title={{ ...film(title), facts }} caption owner={hub.admin} more={{ by: face(by) }} onplay={() => hub.shows?.(title)} />{/each}</Section></Page></Part></Near>
    {#if hub.settings.now.social}<Near><Rows named label="Friends" notes={hub.friends.rows} /></Near>{/if}
    <Near><Cells title="Look after">
      <Cell icon="refresh" label="Services" value={hub.mine.differs.length ? `${hub.mine.differs.length} don’t match` : 'All match'} opens onclick={() => hub.into(['services'])} />
      <Cell icon="ticket" label="Your invites" value={`${unused} unused`} opens onclick={() => hub.into(['account'])} />
      <Cell icon="share" label="Your shared links" value={`${hub.mine.links.length} open`} opens onclick={() => hub.into(['playback'])} />
    </Cells></Near>
  </Stack>
</Arrives>{/if}{/snippet}</Swap></div>
