<!-- The hub when it is put away: a sliver of the same blur, with who is around and what is going on. No plate behind it.
     In one take a card pops out and travels up and down it; in the other, pressing something opens the hub right there. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import type { Snippet } from 'svelte'; import { setNav, type Nav, type Page as Side } from '../../sidebar/system/hub.svelte'; import { useMoves } from '../../../system/feel'; import { liquidGlass } from '../../../components/internal/glass.ts';
  import Face from '../../../system/Face.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import PersonRow from '../../sidebar/parts/PersonRow.svelte'; import Reactions from '../../sidebar/parts/Reactions.svelte'; import WeekWeave from '../../sidebar/parts/WeekWeave.svelte'; import NewsRow from '../../sidebar/parts/NewsRow.svelte'; import NextUp from '../../sidebar/parts/NextUp.svelte'; import Card from '../../sidebar/parts/Card.svelte'; import Waiting from '../hub/Waiting.svelte';
  import { people, wide, week } from '../../shared/data'; import { useCoast, type HubPage } from '../coast.svelte';
  let { phone }: { phone: boolean } = $props(); const coast = useCoast(), moves = useMoves();
  let what = $state<string | null>(null), y = $state(0), h = $state(0), high = $state(innerHeight);
  const shown = $derived(!phone && coast.take.slim !== 'pill' && coast.amount.right < .98), top = $derived(Math.max(84, Math.min(high - h - 16, y - h / 2)));
  const page = (id: string): HubPage => id === 'next' ? { kind: 'title', id: 'saltglass' } : id === 'week' ? { kind: 'week' } : id === 'activity' ? { kind: 'activity' } : { kind: 'friend', id };
  function press(id: string, e: MouseEvent) { if (coast.take.slim === 'opens') { coast.open(page(id)); return; } const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); what = what === id ? null : id; y = r.top + r.height / 2; }
  // Anything pressed inside the card carries on in the hub.
  setNav({ go: (p: Side) => { what = null; coast.open(p); }, back() {}, home() {} } as unknown as Nav);
  $effect(() => { if (coast.right || coast.take.slim !== 'pops') what = null; });
</script>
<svelte:window bind:innerHeight={high} onkeydown={e => { if (e.key === 'Escape') what = null; }} onpointerdown={e => { if (what && !(e.target as HTMLElement).closest('.rail, .pop')) what = null; }} />
{#snippet item(id: string, label: string, body: Snippet)}<button class="item" type="button" aria-label={label} aria-expanded={coast.take.slim === 'pops' ? what === id : undefined} onclick={e => press(id, e)}>{@render body()}</button>{/snippet}
{#if shown}<nav class="rail" aria-label="Your people, at a glance" inert={coast.right || coast.picking}><div class="sliver"><ProgressiveBlur edge="right" size="100%" radius={14} steps={4} tint="black" tintOpacity={.72} /></div>
  <div class="items">
    {#each coast.online.slice(0, high < 760 ? 4 : 6) as p (p.id)}{#snippet face()}<Face person={p} size={44} />{/snippet}{@render item(p.id, `${p.name}, ${p.status}`, face)}{/each}
    <span class="gap"></span>
    {#snippet art()}<img src={wide('saltglass')} alt="" />{/snippet}{@render item('next', 'Continue Saltglass', art)}
    {#snippet wk()}<span class="bars">{#each week as d}<i style:height={`${Math.max(18, d.items.reduce((a, [, m]) => a + m, 0) / 2.8)}%`}></i>{/each}</span>{/snippet}{@render item('week', 'Your week', wk)}
    {#snippet bell()}<span class="ic"><Icon name="bell" />{#if coast.unread}<em>{coast.unread}</em>{/if}</span>{/snippet}{@render item('activity', 'Activity', bell)}
  </div></nav>{/if}
{#if what && shown}<section class="pop" aria-label="Details" style:top={`${top}px`} style:--y={`${y - top}px`} in:moves.pop out:moves.pop><i class="skin" use:liquidGlass={{ variant: 'clear' }}></i><div class="fit" style:height={`${Math.min(h, high - 100)}px`}>{#key what}<div class="body scroller" bind:offsetHeight={h} in:moves.arrive={{ y: 10 }}>
  {#if what === 'next'}<NextUp height={190} /><div class="cards"><Card id="kestrel-station" shape="wide" width="100%" progress={.2} /><Card id="emberline" shape="wide" width="100%" progress={.4} /></div>{:else if what === 'week'}<WeekWeave tallness={150} />{:else if what === 'activity'}<Waiting />{#each coast.news.slice(0, 4) as n (n.id)}<NewsRow item={n} />{/each}{:else}<PersonRow person={people[what]} ring={false} /><Reactions id={what} />{/if}</div>{/key}</div></section>{/if}
<style>
  .rail { position: fixed; z-index: 14; inset: 0 0 0 auto; width: 96px; pointer-events: none; opacity: calc(1 - var(--r) * 2.4); translate: calc(var(--r) * 40px) 0; } .sliver { position: absolute; inset: 0 0 0 -24px; } .items { position: absolute; inset: 84px 20px 20px auto; width: 48px; display: flex; flex-direction: column; align-items: center; gap: 10px; pointer-events: auto; } .rail:global([inert]) .items { pointer-events: none; } .gap { flex: 1; }
  .item { border: 0; background: none; padding: 0; display: grid; place-items: center; width: 48px; min-height: 48px; border-radius: 50%; cursor: pointer; transition: scale var(--move); } .item:hover, .item[aria-expanded=true] { scale: 1.1; } .item:active { scale: .94; }
  img { width: 44px; height: 44px; border-radius: 12px; object-fit: cover; box-shadow: 0 0 0 .5px rgb(255 255 255 / .3); } .bars { display: flex; align-items: flex-end; justify-content: center; gap: 2px; width: 28px; height: 22px; } .bars i { width: 3px; border-radius: 3px; background: #fff; } .ic { position: relative; display: grid; place-items: center; } .ic :global(svg) { width: 22px; height: 22px; } em { position: absolute; top: -8px; right: -10px; min-width: 18px; height: 18px; border-radius: 9px; background: var(--accent); color: #0a1024; font: 750 11px/18px var(--font-sans); text-align: center; }
  .pop { position: fixed; z-index: 21; right: 84px; width: 340px; border-radius: 28px; transform-origin: 100% var(--y); transition: top var(--move); } .skin { position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .1), inset 0 1px 1px -.5px rgb(255 255 255 / .4); background: rgb(12 14 20 / .62); backdrop-filter: blur(24px) saturate(1.4) !important; } .fit { position: relative; overflow: hidden; border-radius: inherit; transition: height var(--move); } .body { position: absolute; inset: 0 0 auto; display: grid; gap: 8px; padding: 12px; max-height: calc(100vh - 100px); box-sizing: border-box; --hub-gutter: 12px; } .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
