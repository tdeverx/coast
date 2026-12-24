<!-- The empty space beside the hub, put to use. It never stands between two sidebars. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import { reduced, useMoves } from '../../../system/feel'; import Wall from '../kit/Wall.svelte'; import Chart from '../parts/Chart.svelte'; import { add, catalogue, useStats, type Id } from '../wall.svelte'; import { dateOf, say, TODAY } from '../parts/time';
  let { phone }: { phone: boolean } = $props(); const coast = useStats(), moves = useMoves(); let width = $state(innerWidth), tray = $derived(coast.editing);
  const shown = $derived(phone ? coast.right && coast.dash : coast.dashing), missing = $derived((Object.keys(catalogue) as Id[]).filter(i => i !== 'friends' && !coast.wall.some(w => w.id === i)));
  $effect(() => { coast.dashed = shown && !phone; });
  // Planning needs the week in view.
  $effect(() => { if (shown && coast.side.now.page.kind as string === 'plan') document.querySelector('.dash [aria-label="Plan the week"]')?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); });
  const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.wall, button, .tray') && !phone) coast.away = true; };
</script>
<svelte:window bind:innerWidth={width} />
<div class="haze" class:phone style:opacity={phone ? +shown : coast.dashing ? Math.min(1, coast.amount.right) : 0}></div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if shown}<div class="dash scroller" class:phone onclick={close} out:moves.pop={{ from: 1 }}>
  <header in:moves.arrive><h1>{say(dateOf(TODAY), phone ? { weekday: 'long' } : undefined)}</h1><i></i>{#if !phone}<Button actionSize="regular" contentSpec={{ text: 'Stats' }} onclick={e => coast.fullPage({ kind: 'stats' }, e)} /><Button actionSize="regular" contentSpec={{ text: 'Calendar' }} onclick={e => coast.fullPage({ kind: 'calendar', view: 'month' }, e)} />{:else}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'calendar', label: 'Calendar' }} onclick={e => coast.fullPage({ kind: 'calendar', view: 'month' }, e)} />{/if}<Button actionSize="regular" iconShape="circle" active={coast.editing} activeIcon="check" contentSpec={{ icon: 'sliders', label: coast.editing ? 'Done' : 'Change your widgets' }} onclick={() => coast.editing = !coast.editing} />{#if !phone}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Put the widgets away' }} onclick={() => coast.away = true} />{/if}</header>
  {#if tray && missing.length}<div class="tray" transition:moves.fold={{ gap: 0 }}>{#each missing as id (id)}<span in:moves.pop><Button actionSize="small" contentSpec={{ text: catalogue[id].name, icon: 'plus' }} onclick={() => coast.wall = add(coast.wall, id)} /></span>{/each}</div>{/if}
  <Wall bind:items={coast.wall} unit={phone ? 172 : width > 1700 ? 200 : 168} name={id => catalogue[id as Id].name} bind:editing={coast.editing} onremove={id => coast.wall = coast.wall.filter(i => i.id !== id)}>{#snippet tile(it)}<Chart id={it.id as Id} />{/snippet}</Wall>
</div>{/if}
{#if phone && coast.right}<div class="flip" in:moves.arrive><SegmentedControl label="Show" value={coast.dash ? 'dash' : 'hub'} onchange={v => coast.dash = v === 'dash'} options={[{ value: 'hub', label: 'You' }, { value: 'dash', label: 'Widgets' }]} /></div>{/if}
<style>
  .haze { position: fixed; inset: 0; z-index: 10; pointer-events: none; background: linear-gradient(90deg, rgb(3 5 10 / .5), rgb(3 5 10 / .68)); backdrop-filter: blur(28px) saturate(1.35); transition: opacity .2s; } .haze.phone { z-index: 21; background: rgb(4 5 9 / .8); }
  .dash :global(.piece-of) { scroll-margin-block: 100px; } .dash { position: fixed; inset: 0 408px 0 0; z-index: 11; padding: 84px 16px 96px 24px; box-sizing: border-box; display: grid; align-content: start; gap: 16px; } .dash:not(.phone) { mask-image: linear-gradient(transparent 60px, #000 88px); } header { display: flex; align-items: center; gap: 8px; min-height: 40px; } header i { flex: 1; } h1 { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; white-space: nowrap; } .tray { display: flex; flex-wrap: wrap; gap: 8px; }
  .phone.dash { inset: 0; z-index: 22; padding: 16px 16px 152px; } .flip { position: fixed; z-index: 24; bottom: 84px; left: 50%; translate: -50% 0; }
</style>
