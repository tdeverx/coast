<!-- One row of titles in any of the designs a row has, by itself or at the foot of a full-width feature. What its title names is cut out of a picture and leads there. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Card, Cutout, Deck, Rank, Section, Swap, Text } from '../../coastal';
  import { opens } from '../card/opens';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import type { Item, Person } from './pages';
  import type { Design, Says } from './uses';
  let { title, as = 'cards', items = [], people = [], n, href, foot = false, within = false, onpoint, children }: {
    /** Plain words, or words round a name: what is before it, the name, and what is after it. */
    title: Says;
    as?: Design; items?: Item[]; people?: Person[];
    /** Its number, only for speaking of it. */
    n?: number;
    /** Where the name leads, or the title when it names nothing. */
    href?: string;
    foot?: boolean;
    /** It stands in a feature. */
    within?: boolean;
    onpoint?: (id: string) => void;
    /** For what is no plain row of titles. */
    children?: Snippet;
  } = $props();
  /** The name shows the picture of the one pointed at, and it stays, so one can go up and press it. */
  let over = $state<string>();
  const point = (id: string) => (is: boolean) => { if (is) { over = id; onpoint?.(id); } };
  const [before, name, after] = $derived(typeof title === 'string' ? [title] : title), says = $derived([before, name, after].filter(Boolean).join(' '));
  const lit = $derived.by(() => { const here = items.filter(({ here }) => here); return here.find(({ id }) => id === over) ?? here.find(({ wide }) => wide) ?? here[0] ?? items[0]; });
  /** In a feature the first one is the picture behind it, and a name cut out of the same picture is lost in it. */
  const cut = $derived((within && items.find(({ id }) => id !== lit?.id)) || lit);
  const lead = $derived(items.find(({ wide }) => wide) ?? items[0]!), others = $derived(items.filter(({ id }) => id !== lead.id));
  const pairs = $derived(items.flatMap((one, i) => (i % 2 || !items[i + 1] ? [] : [[one, items[i + 1]!] as const])));
  const large = $derived(as === 'large' || as === 'first');
</script>

{#snippet named()}
  {#if before}<Text role="title">{before}</Text>{/if}
  <Swap id={cut?.id ?? ''} what={cut?.wide ?? cut?.tall ?? ''} fit>{#snippet children(art)}{#if href}<Cutout text={name!} {art} {href} />{:else}<Cutout text={name!} {art} onclick={() => {}} />{/if}{/snippet}</Swap>
  {#if after}<Text role="title">{after}</Text>{/if}
{/snippet}
{#snippet card(one: Item, more: { line?: boolean; bare?: boolean; large?: boolean; wide?: boolean } = {})}<Title kind={one.kind} away={!one.here} title={one.shown} caption={!more.bare && !more.large} large={more.large} wide={more.wide} more={{ onpoint: point(one.id), ...(more.line && { place: 'side' as const }) }} />{/snippet}

<Section title={says} says={name ? named : undefined} mark={n ? String(n) : undefined} {href} size={large ? 'large' : 'normal'} high={as === 'lines' || as === 'first' ? 4 : as === 'two' ? 2 : 1} foot={foot || as === 'votes' || as === 'pairs' || as === 'left' || as === 'records'}>
  {#if children}{@render children()}
  {:else if as === 'numbers' || as === 'large'}{#each items as one, i (one.id)}<Rank place={i + 1} art={one.wide ?? one.tall}>{@render card(one, { large: large && !!one.wide })}</Rank>{/each}
  {:else if as === 'first'}<Rank as="step" spans>{@render card(lead, { large: !!lead.wide })}</Rank>{#each others as one, i (one.id)}<Rank as="line" place={i + 2}>{@render card(one, { line: true })}</Rank>{/each}
  {:else if as === 'lines'}{#each items as one, i (one.id)}<Rank as="line" place={i + 1}>{@render card(one, { line: true })}</Rank>{/each}
  {:else if as === 'tucked'}{#each items as one (one.id)}<Rank as="tuck">{@render card(one, { bare: true })}</Rank>{/each}
  {:else if as === 'two'}{#each items as one (one.id)}{@render card(one, { bare: true })}{/each}
  {:else if as === 'wide'}{#each items.filter(({ wide }) => wide) as one (one.id)}{@render card(one, { wide: true })}{/each}
  {:else if as === 'pairs'}{#each pairs as [one, other] (one.id)}<Deck as="pair" name={`${one.name} and ${other.name}`} line={pool.long(one.minutes + other.minutes)} arts={[one.tall, other.tall]} onclick={() => opens.title?.(one.id)} onpoint={point(one.id)} />{/each}
  {:else if as === 'votes'}{#each items.slice(0, 5) as one, i (one.id)}{@const faces = pool.some(i * 2, 5 - i)}<Rank as="votes" {faces} size={1 - i * 0.1}>{@render card({ ...one, shown: { ...one.shown, line: `${faces.length} ${faces.length > 1 ? 'votes' : 'vote'}` } })}</Rank>{/each}
  {:else if as === 'left'}{#each items as one, i (one.id)}{@const many = 3 + i * i * 2}<Deck as="stack" {many} name={one.name} line={`${many} episodes left`} arts={[one.tall, ...(one.wide ? [one.wide] : [])]} onclick={() => opens.title?.(one.id)} onpoint={point(one.id)} />{/each}
  {:else if as === 'records'}{#each items as one (one.id)}<Deck as="record" name={one.name} line={one.shown.line} arts={[one.tall]} onclick={() => opens.place?.('album', one.name)} onpoint={point(one.id)} />{/each}
  {:else if as === 'people'}{#each people as { name, face, titles } (name)}<Card shape="circle" caption {name} line={titles.map(({ name }) => name).join(' and ')} art={face} onclick={() => opens.place?.('person', name)} />{/each}
  {:else}{#each items as one (one.id)}{@render card(one)}{/each}{/if}
</Section>
