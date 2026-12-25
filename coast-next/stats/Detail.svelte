<!-- What stands in the sidebar: one widget, big enough to use, with what is behind it. Or one day, or which widgets there are. -->
<script lang="ts">
  import { Button, Cell, Cells, Picker, Rows, Segmented, Slider, Stack, Swap, Switch, Text, type NoteContent } from '../../coastal';
  import { Sheet, Tray, Widget } from '../../coastal/charts';
  import Chart from './Chart.svelte';
  import { album, asked, back, carry, doneBy, times, called, episodes, game, hourName, hours, hourTitle, months, mostly, NEXT, nice, past, picks, rated, split, stars, taste, titleOf, TODAY, weeks, dayMonth } from './days';
  import { catalogue, ids, kinds, news, reaches, sizes, spans, type Id, type Reach, type Size, type Stats } from './stats.svelte';
  let { stats, what }: { stats: Stats; /** `day`, `widgets`, or the widget. */ what: string } = $props();
  const id = $derived(what as Id);
  let at: number | undefined = $state(), pad: Sheet | undefined = $state();
  const day = $derived(stats.days[stats.day]);
  const note = (id: string, title: string, line: string, art: string): NoteContent => ({ id, title, line, art });
  const made = (list: ReturnType<typeof mostly>) => list.map(({ title, name, minutes, art }) => note(title, name, nice(minutes), art));
  /** The few things behind what is chosen. */
  const more = $derived.by((): { title: string; notes: NoteContent[] } | undefined => {
    if (id === 'week') { const days = stats.span === 'week' ? past.slice(-7) : stats.span === 'month' ? past.slice(-30) : at === undefined ? past : months[at]; return { title: 'Mostly', notes: made(mostly(days, 4)) }; }
    if (id === 'month') return { title: 'Mostly this month', notes: made(mostly(months[11], 4)) };
    if (id === 'year') return { title: 'Mostly this year', notes: made(mostly(past, 4)) };
    if (id === 'clock') { const hour = at ?? hours[stats.kind].indexOf(Math.max(...hours[stats.kind])); return { title: `Around ${hourName(hour).toLowerCase().replace(/ (am|pm)$/, (part) => part.toUpperCase())}`, notes: [...new Set([hourTitle(hour).id, 'kestrel-station', 'hollow-tide'])].slice(0, 3).map((title, i) => note(title, titleOf(title).name, i ? 'Now and then' : 'Most evenings', titleOf(title).tall)) }; }
    if (id === 'rates') { const pile = at ?? 9; return { title: `${stars[pile]} ${stars[pile] === '1' ? 'star' : 'stars'}`, notes: [...new Map(rated.filter((one) => one.pile === pile).map((one) => [one.name, one])).values()].slice(0, 5).map((one) => note(one.id, one.name, `${stars[pile]} stars`, one.art)) }; }
    if (id === 'rings') { const week = at ?? 50; return { title: `The week of ${dayMonth(week * 7)}`, notes: weeks[week] ? made(mostly(past.slice(week * 7, week * 7 + 7), 4)) : [] }; }
    if (id === 'split') return { title: at === undefined ? 'This week' : `${split[at].name}, this week`, notes: at === undefined ? split.filter(({ most }) => most[0]).map(({ name, value, most }) => note(name, most[0].name, `${name}, ${nice(value)}`, most[0].art)) : made(split[at].most) };
    if (id === 'fits') { const span = times.find(({ value }) => value === stats.time)!; return { title: `Fits in ${span.long.toLowerCase()}`, notes: carry.filter(({ minutes }) => minutes <= span.minutes).map(({ id, name, minutes }) => note(id, name, `${nice(minutes)} left, done by ${doneBy(minutes)}`, titleOf(id).tall)) }; }
    if (id === 'coming') return { title: 'You asked for', notes: asked.map(({ id, name, line, art }) => note(id, name, line, art)) };
    if (id === 'then') return { title: 'Looking back', notes: back.map(({ id, name, when, line }) => note(id, name, `${when}. ${line}`, titleOf(id).tall)) };
    if (id === 'coin') return { title: 'Earned with', notes: [note('ferry', 'Night Ferry', 'Watched the night it came out', titleOf('night-ferry').tall)] };
    return undefined;
  });
  const choices = $derived(id === 'week' ? spans : id === 'clock' ? kinds : undefined);
  const things = $derived(day.things.map(({ id, name, line, art, faces }): NoteContent => ({ id, title: name, line, art, faces })));
  const later = $derived(stats.later.map((id) => ({ id, name: titleOf(id).name, art: titleOf(id).tall })));
</script>

{#if what === 'day'}
  <Stack>
    <Widget live bare name="A page for each day"><Sheet bind:this={pad} days={stats.days} bind:at={() => stats.day, (to) => (stats.day = to)} label="Days, a page each" pulls /></Widget>
    <Stack across spread>
      <Button bare icon="left" label="The day before" onclick={() => pad?.before()} />
      <Button label={stats.day === TODAY ? `${nice(day.minutes)} so far` : 'Today'} material={stats.day === TODAY ? 'none' : 'glass'} onclick={stats.day === TODAY ? undefined : () => (stats.day = TODAY)} />
      <Button bare icon="right" label="The day after" onclick={() => pad?.next()} />
    </Stack>
    {#if things.length}<Rows named label={`${called(stats.day)}${day.minutes && stats.day !== TODAY ? `, ${nice(day.minutes)}` : ''}`} notes={things} />{:else}<Cells title={called(stats.day)}><Cell icon="moon" label={stats.day > TODAY ? 'Nothing planned yet' : 'A day off'} /></Cells>{/if}
    {#if stats.day >= TODAY}<Button wide icon="plus" label="Plan something" onclick={() => (stats.beside = { kind: 'widget', id: 'plan' })} />{/if}
  </Stack>
{:else if what === 'widgets'}
  <Stack>
    <Cells title="New">{#each news as id (id)}<Cell icon={catalogue[id].icon} label={catalogue[id].name}><Switch bind:on={() => stats.has(id), (on) => stats.put(id, on)} /></Cell>{/each}</Cells>
    <Cells title="Earlier" message="Hold a widget to move it.">{#each ids as id (id)}<Cell icon={catalogue[id].icon} label={catalogue[id].name}><Switch bind:on={() => stats.has(id), (on) => stats.put(id, on)} /></Cell>{/each}</Cells>
    <Cells title="The blur behind them"><Picker icon="layers" label="It reaches" options={reaches} bind:value={() => stats.reach, (to) => (stats.reach = to as Reach)} /></Cells>
  </Stack>
{:else}
  <Stack>
    {#if choices}<Segmented label={catalogue[id].name} options={[...choices]} bind:value={() => (id === 'week' ? stats.span : stats.kind), (to) => { at = undefined; if (id === 'week') stats.span = to as typeof stats.span; else stats.kind = to as typeof stats.kind; }} />{/if}
    {#if !(news as string[]).includes(id) && !(id === 'plan' && stats.halved && stats.wall.some((one) => one.id === 'plan'))}<Chart {stats} {id} live bind:at />{/if}
    {#if id === 'plan'}
      <Stack gap="nest"><Text as="h3">{stats.held ? `${stats.held.name}, which night?` : 'Later'}</Text>{#if later.length}<Tray label="Later" things={later} bind:picked={stats.hand} bind:over={stats.over} ondrop={stats.plan} />{:else}<Text quiet>Everything has a night.</Text>{/if}</Stack>
      {#if stats.mine.length}<Rows named label="You planned" notes={stats.mine.map(({ day, title }): NoteContent => ({ id: title, title: titleOf(title).name, line: called(day), art: titleOf(title).tall, actions: [{ text: `Take ${titleOf(title).name} back`, icon: 'undo', run: () => stats.unplan(title) }] }))} />{/if}
    {:else if id === 'pick'}
      <Button wide icon="shuffle" label="Another" onclick={() => (stats.picked = (stats.picked + 1) % picks.length)} />
      <Cells title={picks[stats.picked].name}><Cell icon="clock" label={picks[stats.picked].line} /><Cell icon="sparkle" label={picks[stats.picked].why} /></Cells>
    {:else if id === 'finish'}
      <Cells title="Emberline" message={`${nice(game.left)} left to play.`}>
        <Cell icon="calendar" label="Done by" value={dayMonth(TODAY + stats.finish)} />
        <Cell icon="clock" label="A day" value={nice(game.left / stats.finish)} />
        <Cell icon="ruler" label="Days"><Slider min={3} max={30} bind:value={stats.finish} says={(days) => `${days} days, ${nice(game.left / days)} a day`} /></Cell>
      </Cells>
    {:else if id === 'record'}
      <Cells title="Played most">{#each album.map((track, i) => ({ ...track, i })).sort((a, b) => b.value - a.value).slice(0, 5) as { name, value, i } (name)}<Cell label={name} value={`${value} plays`} pressed={at === i || undefined} onclick={() => (at = at === i ? undefined : i)} />{/each}</Cells>
    {:else if id === 'run'}
      <Cells title="Up next">{#each episodes.slice(NEXT, NEXT + 5) as { name, code }, i (code)}<Cell label={name} line={code} value={['Ready now', 'Tonight'][i]} />{/each}</Cells>
    {:else if id === 'taste'}
      <Cells title="Friends">{#each taste as friend (friend.id)}<Cell art={friend.art} label={friend.name} value={`${friend.match}%`} pressed={stats.friend === friend.id} onclick={() => (stats.friend = friend.id)} />{/each}</Cells>
    {:else if more}<Swap fit="high" id={more.title} what={more}>{#snippet children({ title, notes })}{#if notes.length}<Rows named label={title} notes={notes} />{:else}<Cells {title}><Cell icon="moon" label="A week off" line="The ring still grows" /></Cells>{/if}{/snippet}</Swap>{/if}
    <Cells title="In the left half">
      <Cell icon="layers" label="Show it there"><Switch bind:on={() => stats.has(id), (on) => stats.put(id, on)} /></Cell>
      {#if catalogue[id].sizes.length > 1 && stats.has(id)}<Picker icon="ruler" label="Size" options={sizes.filter(({ value }) => catalogue[id].sizes.includes(value))} bind:value={() => stats.sizeOf(id), (to) => stats.resize(id, to as Size)} />{/if}
    </Cells>
  </Stack>
{/if}
