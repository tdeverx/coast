<!-- The card in the back of a library book: a line for every time. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import { aside, range } from './draw';
  import Icon from '../elements/Icon.svelte';
  import Text from '../elements/Text.svelte';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  import Who from './Who.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'card'> = $props();
  const back = useAside();
  const { h, box, phone, at } = $derived(on), { nest, gap, edge, tight, control } = $derived(on.tokens);
  /** A line is never higher than one of five, so one line stands at the top of the card like the first of many. */
  const lines = $derived(Math.max(3, form.parts.length)), high = $derived(h / lines), pad = $derived(phone ? gap : edge), size = $derived(Math.min(control, high - nest)), role = $derived(phone ? 'body' as const : high < 72 ? 'title' as const : 'hero' as const), x = $derived(box.x + pad + size + (phone ? nest : gap)), star = $derived(role === 'hero' ? 28 : 14), stars = $derived(5 * star + 4 * (role === 'hero' ? tight : 0)), room = $derived(box.x + box.w - pad - stars - x);
</script>

<Pic art={form.art} x={box.x} y={0} w={box.w} {h} dim="words" />
{#each form.parts as { who, from, to, open, stars: given = 0 }, i (i)}
  {@const y = (i + 0.5) * high}{@const n = i / lines}{@const off = aside(at, i)}
  {#if i}<span class="line comes" style:--n={n} style:left="{box.x + pad}px" style:width="{box.w - 2 * pad}px" style:top="{i * high}px"></span>{/if}
  <Who {who} x={box.x + pad + size / 2} {y} {size} {n} aside={off} />
  <Words {x} {y} middle side="start" {role} text={from} {n} aside={off} />
  <Words x={x + room / 2} {y} middle side="start" {role} text={to} quiet={open} n={n + 0.1} aside={off} />
  <span class="stars comes" {@attach back(() => off)} style:--n={n + 0.2} style:left="{box.x + box.w - pad - stars}px" style:top="{y - star / 2}px" style:width="{stars}px">{#each range(5) as s (s)}<span class="star"><Text quiet={s >= given}><Icon name="star" size={role === 'hero' ? 'large' : 'small'} /></Text>{#if s < given}<span class="got" class:half={s + 1 > given}><Icon name="star" size={role === 'hero' ? 'large' : 'small'} on tone="warning" /></span>{/if}</span>{/each}</span>
  <span class="over" data-at={i} style:left="{box.x}px" style:top="{i * high}px" style:width="{box.w}px" style:height="{high}px"></span>
{/each}

<style>
  .stars { position: absolute; display: flex; justify-content: space-between; }
  .star { position: relative; display: block; }
  .got { position: absolute; inset: 0; }
  /* The left half of it. */
  .half { overflow: hidden; right: calc(100% / 2); }
  .line, .over { position: absolute; }
  .line { height: var(--size-line); background: var(--fill-ahead); }
</style>
