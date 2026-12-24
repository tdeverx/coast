<!-- The sidebar's own pages for this demo: one chart, live; one day; an evening to plan. The rest is the hub as it was. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import Group from '../../sidebar/parts/Group.svelte'; import Rows from '../../sidebar/parts/Rows.svelte'; import DayList from '../../charts/kit/calendar/DayList.svelte'; import TearOff from '../../charts/kit/calendar/TearOff.svelte'; import HubPage from '../../demo/hub/HubPage.svelte'; import Head from '../../demo/hub/Head.svelte'; import PartyCell from '../../demo/hub/PartyCell.svelte'; import MusicCell from '../../demo/hub/MusicCell.svelte'; import Waiting from '../../demo/hub/Waiting.svelte'; import type { HubPage as Kind } from '../../demo/coast.svelte'; import { useMoves } from '../../../system/feel'; import { people, titles } from '../../shared/data';
  import Chart from '../parts/Chart.svelte'; import Tray from '../parts/Tray.svelte'; import Nights from '../kit/Nights.svelte'; import Meet from '../kit/Meet.svelte'; import Piece from '../kit/Piece.svelte'; import Wall from '../kit/Wall.svelte'; import { nights } from '../parts/cells'; import { between, lines, taste } from '../parts/facts'; import { dateOf, nice, pages, say, TODAY } from '../parts/time'; import { add, catalogue, useStats, type Full, type Here, type Id } from '../wall.svelte';
  let { page: given, phone }: { page: Kind | Here; phone: boolean } = $props(); const page = given as Here | { kind: 'home' } | { kind: 'other' }, coast = useStats(), moves = useMoves();
  let at = $state<number | null>(null), kept = $state<number | null>(null); $effect(() => { if (at !== null) kept = at; });
  // svelte-ignore state_referenced_locally
  let n = $state(page.kind === 'day' ? page.n : TODAY); const day = $derived(coast.days[n]), sheets = $derived(pages(coast.days.slice(0, 420))); let pad = $state<TearOff>();
  const more = $derived(page.kind === 'stat' ? lines(page.id, at ?? kept, coast.days) : null), heading = $derived(page.kind === 'stat' ? catalogue[page.id].name : page.kind === 'plan' ? 'Plan the week' : '');
  const out: Full = $derived(page.kind === 'stat' ? { kind: 'stats' } : page.kind === 'plan' ? { kind: 'calendar', view: 'week' } : { kind: 'calendar', view: 'day', n });
  const tall: Partial<Record<Id, number>> = { rates: 360, year: 420, clock: 440, record: 440, rings: 440, taste: 420, run: 300, finish: 300, month: 420, coin: 360 };
  // The week is usually out on the wall or on the calendar. When it is not, it comes along.
  const inside = $derived(phone || coast.app.now.page.kind as string !== 'calendar' && !(coast.dashing && coast.wall.some(w => w.id === 'plan')));
  const tab = $derived(between(coast.friend)), who = $derived(people[coast.friend]);
</script>
{#if page.kind === 'home' && coast.board}<div class="content">
    <Head /><div class="live">{#if coast.invite || coast.joined}<div in:moves.pop out:moves.fold><PartyCell /></div>{/if}{#if coast.music}<div in:moves.pop out:moves.fold><MusicCell /></div>{/if}<Waiting /></div>
    <Wall bind:items={coast.shelf} unit={158} name={id => catalogue[id as Id].name} bind:editing={coast.shelving} onremove={id => coast.shelf = coast.shelf.filter(i => i.id !== id)}>{#snippet tile(it)}<Chart id={it.id as Id} />{/snippet}</Wall>
    <div class="mid"><Button actionSize="small" contentSpec={{ text: coast.shelving ? 'Done' : 'Edit', icon: coast.shelving ? 'check' : 'sliders' }} onclick={() => coast.shelving = !coast.shelving} />{#if coast.shelving}{#each Object.keys(catalogue).filter(i => !coast.shelf.some(s => s.id === i) && i !== 'coin') as id (id)}<Button actionSize="small" contentSpec={{ text: catalogue[id as Id].name, icon: 'plus' }} onclick={() => coast.shelf = add(coast.shelf, id)} />{/each}{/if}</div>
  </div>
{:else if page.kind === 'stat' || page.kind === 'day' || page.kind === 'plan'}<div class="content chart">
    <div class="bar"><span data-back><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => coast.side.back()} /></span>{#if heading}<h1>{heading}</h1>{/if}<span class="out"><Button actionSize="regular" contentSpec={{ text: page.kind === 'stat' ? 'Full stats' : 'Full calendar', icon: 'arrow' }} onclick={e => coast.fullPage(out, e)} /></span></div>
    {#if page.kind === 'stat'}<div class="chart-box" style:height={`${tall[page.id] ?? 360}px`}><Chart id={page.id} live bind:at size="small" /></div>
      {#if page.id === 'taste'}<Group title={`You and ${who.name}`} i={1}><div class="meet"><Meet rows={tab} a={people.morgan.face} b={who.face} /></div></Group><Rows rows={taste.map(p => ({ label: p.name, note: `${p.match}%`, icon: 'user' as const, current: p.id === coast.friend, onclick: () => coast.friend = p.id }))} />
      {:else if more}<Group title={more.title} i={1}>{#key more.title}<DayList entries={more.rows} most={5} empty="A week off. The ring still grows." />{/key}</Group>{/if}
    {:else if page.kind === 'plan'}{#if inside}<div class="seven" class:phone><Nights nights={nights(coast.days, TODAY)} over={coast.over} ready={!!coast.hand} roomy onpick={(d, e) => { if (coast.hand) coast.plan(coast.hand, d); else coast.show({ kind: 'day', n: d }, e); }} /></div>{/if}
      <Group title={coast.hand ? `${titles[coast.hand].name}, which night?` : 'Later'} i={1}><Tray /></Group>
      {#if coast.mine.length}<Group title="You planned" i={2}><Rows rows={coast.mine.map(m => ({ label: titles[m.title].name, note: `${say(dateOf(m.n), { weekday: 'short', day: 'numeric' })}, undo`, icon: 'calendar' as const, onclick: () => coast.unplan(m.title) }))} /></Group>{/if}
    {:else}<div class="pad"><TearOff bind:this={pad} days={sheets} today={dateOf(TODAY)} bind:at={n} label="Days, one page each" /></div>
      <div class="turn"><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'left', label: 'The day before' }} onclick={() => pad?.back()} />{#if n !== TODAY}<Button actionSize="regular" contentSpec={{ text: 'Today' }} onclick={() => n = TODAY} />{:else}<span class="sum">{nice(day.v)} so far today</span>{/if}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'right', label: 'The day after' }} onclick={() => pad?.next()} /></div>
      {#key n}<DayList entries={day.things} most={5} empty={n > TODAY ? 'Nothing planned yet' : 'Nothing on, a day off'} />{/key}
      {#if n >= TODAY}<div class="mid"><Button actionSize="regular" contentSpec={{ text: 'Plan something', icon: 'plus' }} onclick={e => coast.show({ kind: 'plan' }, e)} /></div>{/if}{/if}
  </div>
{:else}<HubPage page={given as Kind} {phone} />{/if}
<style>
  .content { display: grid; gap: var(--group-gap); align-content: start; padding: 24px var(--hub-gutter) 104px; min-width: 0; } .content > :global(*) { min-width: 0; } .live { display: grid; gap: var(--hub-gap); } .live:empty { display: none; }
  .bar { position: sticky; top: 24px; z-index: 5; display: flex; align-items: center; gap: 12px; height: 40px; } h1 { font: var(--page-title); } .out { margin-left: auto; } .meet { position: relative; height: 336px; } .seven { position: relative; height: 480px; container-type: size; } .mid { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
  .pad { width: 72%; justify-self: center; padding-top: 12px; container-type: inline-size; } .turn { display: flex; align-items: center; justify-content: space-between; } .sum { font: var(--title); color: var(--quiet-ink); }
</style>
