<!-- The sidebar after you were away: it opens with the greeting, and once that is skipped it is what it always is: what is yours, your week and what friends pass on. Whoever looks after the server has that under it. -->
<script lang="ts">
  import { Card, Cell, Cells, Page, Rows, Section, Stack, Swap, type NoteContent } from '../../coastal';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { from } from '../for-you/media';
  import { face } from '../hub-rows/going.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
  import { passed, room, week, yours } from './list';
  import Arrives from './new/Arrives.svelte';
  import Bars from './new/Bars.svelte';
  import Briefing from './new/Briefing.svelte';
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
  let day = $state<string>(), stream = $state<string>();
  const most = Math.max(...week.map(({ minutes }) => minutes)), all = week.reduce((sum, { minutes }) => sum + minutes, 0);
  const one = $derived(week.find((one) => one.day === day)), line = $derived(welcome.playing.find(({ who }) => who === (stream ?? welcome.picked)));
  /** Everyone who watches. The one that is picked says more, and one that was stopped can still be brought back. */
  const watching = $derived(welcome.streams.map((one): NoteContent => {
    const { name, wide } = film(one.title), open = () => { welcome.picked = welcome.picked === one.who ? undefined : one.who; };
    if (one.who === welcome.stopped) return { id: one.who, title: `Stopped for ${one.who}`, line: name, faces: [face(one.who)], big: false, actions: [{ text: 'Undo', run: welcome.back }] };
    const picked = welcome.picked === one.who;
    return { id: one.who, title: one.who, line: picked ? `${name}. ${one.how}, ${one.where}` : name, art: wide, faces: [face(one.who)], done: one.done, big: picked, open, actions: picked ? [{ text: 'Stop', icon: 'stop', tone: 'danger', run: () => welcome.stop(one.who) }] : [] };
  }));

  let backup = $state<'fine' | 'busy' | 'now'>('fine'), job = $state<'wrong' | 'busy' | 'fine'>('wrong'), copied = $state(false);
  /** by hand: long enough to see it at work */
  const work = 2600;
  const save = () => { backup = 'busy'; setTimeout(() => { backup = 'now'; }, work); };
  const again = () => { job = 'busy'; setTimeout(() => { job = 'fine'; }, work); };
  const copy = () => { copied = true; setTimeout(() => { copied = false; }, work); };
</script>

<div bind:this={element}><Swap fit="high" id={welcome.greets ? `greeting ${welcome.times}` : 'sidebar'} what={{ greets: welcome.greets }}>{#snippet children({ greets })}{#if greets}<Briefing {welcome} {hub} />{:else}<Arrives>
  <Stack>
    <Yours title="Yours" ways={yours.map(({ name, count, title }) => ({ name, count, art: film(title).wide, onclick: () => hub.shows?.(title) }))} />
    <Widget title="Your week" number={time(one?.minutes ?? all)} word={one?.day ?? 'This week'}>
      <Bars label="Your week" bars={week.map(({ day, title, minutes }) => ({ id: day, label: `${day}, ${time(minutes)}, mostly ${film(title).name}`, short: day[0], art: film(title).tall, much: minutes / most }))} onpoint={(id) => { day = id; }} />
    </Widget>
    <Part title="From friends"><Page><Section title="From friends" alone>{#each passed as { title, by } (title)}{@const { name, tall } = film(title)}<Card caption {name} art={tall} by={{ ...face(by) }} onclick={() => hub.shows?.(title)} />{/each}</Section></Page></Part>
    {#if hub.admin}
      <Widget title="Bandwidth" number={`${line?.now ?? welcome.rate} Mb/s`} word={line?.who ?? `${room - welcome.rate} free`}>
        <Bars lying label="Who uses it" picked={welcome.picked} bars={welcome.playing.map(({ who, title, now }) => ({ id: who, label: `${who}, ${film(title).name}, ${now} megabits a second`, art: film(title).wide, much: now / room }))} onpoint={(id) => { stream = id; }} onpick={(id) => { welcome.picked = welcome.picked === id ? undefined : id; }} />
      </Widget>
      <Rows named label="Playing now" notes={watching} />
      <Cells title="Look after">
        <Cell icon="save" label="Backup" busy={backup === 'busy'} value={{ fine: 'Last night', busy: 'Backing up', now: 'Just now' }[backup]} hint="Back up now" onclick={save} />
        <Cell icon={job === 'wrong' ? 'warning' : 'checkCircle'} tone={job === 'wrong' ? 'warning' : job === 'fine' ? 'success' : undefined} label="Jobs" busy={job === 'busy'} value={{ wrong: '1 failed', busy: 'Trying again', fine: 'All done' }[job]} hint="Try it again" onclick={() => { if (job === 'wrong') again(); }} />
        <Cell icon="ticket" label="Invite" value={copied ? 'Copied' : '1 unused'} hint="Copy its link" onclick={copy} />
        <Cell icon="link" label="Shared links" value="2 open" opens onclick={() => hub.into(['server'])} />
      </Cells>
    {/if}
  </Stack>
</Arrives>{/if}{/snippet}</Swap></div>
