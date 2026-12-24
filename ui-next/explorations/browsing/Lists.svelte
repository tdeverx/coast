<!-- Lists as a pile you leaf through. Full: pull one out and it opens. Beside: it slides out, and what is in it is on the left. -->
<script lang="ts">
  import Deck from '../../system/Deck.svelte'; import Glow from '../../system/Glow.svelte'; import Faces from '../../system/Faces.svelte'; import Words from '../../system/hero/Words.svelte'; import Button from '../../components/Button.svelte'; import Card from '../sidebar/parts/Card.svelte'; import Strip from '../sidebar/parts/Strip.svelte'; import { useMoves } from '../../system/feel'; import { people, tall, titles, wide } from '../shared/data'; import { useCoast } from '../demo/coast.svelte'; import { lists, type List } from './data'; import { useBrowse } from './browse.svelte';
  let { phone }: { phone: boolean } = $props(); const coast = useCoast(), browse = useBrowse(), moves = useMoves(), beside = $derived(browse.way === 'beside'), now = $derived(lists.find(l => l.id === browse.list) ?? lists[0]);
  const start = (l: List) => { if (l.go === 'Pick one') { browse.first = l.titles[1]; coast.app.go({ kind: 'place', medium: 'watch', name: 'Pick for me' }); } else if (l.id === 'loud') coast.play('hollow-tide'); else browse.start(l.titles[0], titles[l.titles[0]].name); };
</script>
{#snippet acts(l: List)}<div class="do"><Button actionSize="regular" contentSpec={{ text: l.go, icon: l.icon }} onclick={() => start(l)} /><Button actionSize="regular" finish="clear" iconShape="circle" contentSpec={{ icon: 'plus', label: 'Add something' }} onclick={() => coast.finding = true} /><Button actionSize="regular" finish="clear" iconShape="circle" contentSpec={{ icon: 'share', label: 'Share' }} /></div>{/snippet}
{#snippet picture(l: List)}<div class="cuts">{#each l.titles.slice(0, 5) as id}<img src={tall(id)} alt="" />{/each}</div>{/snippet}
{#snippet head(l: List)}<strong>{l.name}</strong>{#if l.people}<Faces list={l.people.map(p => people[p])} size={28} />{/if}<span class="nums">{l.count}</span>{/snippet}
<div class="lists" class:beside class:phone style:--tint={now.tint}>
  <h1 class="unseen">Lists</h1><Glow src={wide(now.titles[0])} />
  {#key beside}<div class="deck-box" in:moves.pop={{ from: 1 }}>
    {#if beside}<Deck items={lists} bind:open={() => now.id, v => browse.list = v} mode="aside" label="Your lists" {head} {picture} />
    {:else}<Deck items={lists} bind:open={browse.list} label="Your lists" {head} {picture}>{#snippet body(l)}<div class="open"><p>{#each l.facts as f}<span>{f}</span>{/each}</p>{@render acts(l)}<div class="wall">{#each l.titles as id, i (id)}<span in:moves.arrive={{ i: Math.min(i + 1, 6) }}><Card {id} width="100%" /></span>{/each}</div></div>{/snippet}</Deck>{/if}</div>{/key}
  {#if beside}{#key now.id}<div class="say"><Words hero={{ id: now.id, title: now.name, path: now.people ? [`With ${now.people.map(p => people[p].name).join(' and ')}`] : undefined, facts: now.facts, line: { state: 'none' }, actions: [] }} sizes={phone ? [28, 20] : [58, 34, 28]} />{@render acts(now)}<div class="row" in:moves.arrive={{ i: 4 }}><Strip gap={12} bleed={false}>{#each now.titles as id (id)}<Card {id} width={phone ? '84px' : '120px'} />{/each}</Strip></div></div>{/key}{/if}
</div>
<style>
  .lists { position: relative; height: 100dvh; overflow: hidden; color: #fff; } .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .deck-box { position: absolute; top: 104px; bottom: 0; left: calc(var(--page) + var(--slide) + max(0px, (var(--room) - 760px) / 2)); width: min(760px, var(--room)); }
  strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 850 24px/28px var(--font-sans); letter-spacing: -.025em; text-shadow: 0 1px 8px rgb(0 0 0 / .7); } .nums { font: 750 14px/28px var(--font-sans); text-shadow: 0 1px 8px rgb(0 0 0 / .7); }
  .cuts { display: flex; gap: 2px; height: 100%; } .cuts img { flex: 1; min-width: 0; height: 100%; object-fit: cover; object-position: 50% 30%; }
  .open { display: grid; gap: 20px; padding: 160px 20px 140px; } p { color: #fff; display: flex; gap: 16px; font: 650 14px/20px var(--font-sans); text-shadow: 0 1px 8px rgb(0 0 0 / .7); } .do { display: flex; gap: 8px; } .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 16px 12px; }
  .beside .deck-box { left: auto; right: calc(var(--page) + var(--right)); width: min(420px, var(--room) * .4); top: 112px; bottom: 72px; } .beside strong { font-size: 20px; }
  .say { position: absolute; left: calc(var(--page) + var(--slide)); width: calc(var(--room) * .5); max-width: 640px; top: 0; bottom: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; gap: 24px; }
  .phone .deck-box { top: 84px; left: 16px; width: calc(100vw - 32px); } .phone strong { font-size: 20px; } .phone .open { padding: 120px 14px 140px; } .phone .wall { grid-template-columns: repeat(3, 1fr); }
  .phone.beside .deck-box { --deck-out: 0px; top: 380px; bottom: 76px; right: 16px; left: 16px; width: auto; } .phone .say { left: 16px; width: calc(100vw - 32px); top: 84px; bottom: auto; gap: 14px; }
</style>
