<!-- One calendar, near or far: a day, a week or a month. What is on a day opens in the sidebar, and what waits can be dragged onto one. -->
<script lang="ts">
  import { Button, Cell, Cells, Page, Rows, Section, Segmented, Stack, Swap, screen, type NoteContent } from '../../coastal';
  import { Days, Tray, Widget, Month, Nights } from '../../coastal/charts';
  import { called, dateOf, FROM, LAST, monthOf, nice, say, titleOf, TODAY, total } from './days';
  import type { Stats, View } from './stats.svelte';
  let { stats }: { stats: Stats } = $props();
  const views = [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }];
  const day = $derived(stats.days[stats.day]), monday = $derived(stats.day - ((day.date.getDay() + 6) % 7)), week = $derived(stats.days.slice(monday, monday + 7)), month = $derived(stats.days.filter(({ at }) => monthOf(at) === monthOf(stats.day)));
  const within = (to: number) => Math.min(LAST - 15, Math.max(FROM, to));
  function go(by: number) {
    if (stats.view !== 'month') return void (stats.day = within(stats.day + by * (stats.view === 'week' ? 7 : 1)));
    const to = new Date(2026, monthOf(stats.day) + by, Math.min(28, day.date.getDate()));
    stats.day = within(Math.round((to.getTime() - dateOf(0).getTime()) / 86_400_000));
  }
  const title = $derived(stats.view === 'day' ? say(day.date, { weekday: 'long', day: 'numeric', month: 'long' }) : stats.view === 'week' ? `${week[0].date.getDate()} to ${say(week[6].date, { day: 'numeric', month: 'long' })}` : say(day.date, { month: 'long', year: 'numeric' }));
  const pointed = $derived(stats.look === undefined ? undefined : stats.days[stats.look]);
  const sentence = $derived.by(() => {
    if (stats.held) return { says: 'Which night?', note: stats.held.name };
    if (pointed) return { says: called(pointed.at), note: pointed.things.map(({ name }) => name).join(', ') || 'nothing on' };
    const days = stats.view === 'week' ? week : month, seen = total(days), coming = days.filter(({ at, things }) => at >= TODAY && things.some(({ wait }) => wait)).length;
    return { says: seen ? nice(seen) : `${coming} days`, note: seen ? (coming ? `so far, and ${coming} ${coming === 1 ? 'day' : 'days'} with something coming` : 'in all') : 'with something coming' };
  });
  const things = $derived(day.things.map(({ id, name, line, art, faces }): NoteContent => ({ id, title: name, line, art, faces })));
  const later = $derived(stats.later.map((id) => ({ id, name: titleOf(id).name, art: titleOf(id).tall })));
  const turn = (to?: number) => { stats.look = to; };
  const press = (to?: number) => { if (to !== undefined) stats.press(to); };
</script>

{#snippet choose()}<Stack across>
  <Segmented label="How much of it" options={views} bind:value={() => stats.view, (to) => (stats.view = to as View)} />
  <Stack across><Button bare icon="left" label={`The ${stats.view} before`} onclick={() => go(-1)} /><Button bare icon="right" label={`The ${stats.view} after`} onclick={() => go(1)} /></Stack>
  {#if stats.day !== TODAY && !screen.phone}<Button label="Today" onclick={() => (stats.day = TODAY)} />{/if}
</Stack>{/snippet}

<Page aside={stats.hub.open}>
  <Section {title} list="whole" end={choose}>
    <Swap id={`${stats.view}${stats.view === 'month' ? monthOf(stats.day) : stats.view === 'week' ? monday : ''}`} what={{ view: stats.view, week, month }}>{#snippet children(shown)}
      {#if shown.view === 'day'}<Days days={stats.days.slice(FROM, LAST - 14)} bind:at={() => stats.day, (to) => (stats.day = to)} label="Days" />
      {:else}<Widget live large name={title} {...sentence} at={stats.look} from={(shown.view === 'week' ? shown.week : shown.month)[0].at} to={(shown.view === 'week' ? shown.week : shown.month).at(-1)!.at} onat={turn} onpress={press}>{#if shown.view === 'week'}<Nights days={shown.week} on={stats.look} over={stats.over} ready={!!stats.hand} />{:else}<Month names days={shown.month} on={stats.look} over={stats.over} />{/if}</Widget>{/if}
    {/snippet}</Swap>
  </Section>
  {#if stats.view === 'day'}<Section title={called(stats.day)} list>{#if things.length}<Rows label={title} notes={things} />{:else}<Cells label={title}><Cell icon="moon" label={stats.day > TODAY ? 'Nothing planned yet' : 'A day off'} /></Cells>{/if}</Section>
  {:else}<Section title={stats.held ? `${stats.held.name}, which night?` : 'Later'} list="whole">{#if later.length}<Tray label="Later" things={later} bind:picked={stats.hand} bind:over={stats.over} ondrop={stats.plan} />{:else}<Cells label="Later"><Cell icon="check" label="Everything has a night" /></Cells>{/if}</Section>{/if}
</Page>
