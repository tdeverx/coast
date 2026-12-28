<!-- The way to the pages and Coast's search: what the brain knows, in the kit's pieces. It opens on its own glass, without a blur behind it. -->
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { Button, Card, Empty, Icon, Search, Segmented, Slider, Stack, Switch, Text, Tiles, screen, type CardBadge, type TileContent } from 'coastal';
  import { useBar } from './bar.svelte';
  import { sourceOf, type Item } from './found';
  import Links from './Links.svelte';
  import Narrow from './Narrow.svelte';
  let { small = false, back = true, room, nothing }: {
    /** Only the magnifying glass, until it opens. `beside`: the menu keeps its place next to it. */
    small?: boolean | 'beside';
    /** The way back stands before the pages, once there is one. */
    back?: boolean;
    /** How wide it can be, from its `Dock`. */
    room?: number;
    /** Said in place of what it found. Without it, it says so itself when the search is away. */
    nothing?: Snippet;
  } = $props();
  const bar = useBar();
  beforeNavigate(bar.leaving);
  afterNavigate(bar.arrived);
  onMount(() => bar.stop);

  type Found = TileContent & { item: Item };
  const picture = ({ fit, kind, person, title }: Item): Pick<TileContent, 'art' | 'shape'> => {
    if (person) return { art: person.art };
    const wide = title?.wide || title?.tall || undefined;
    if (fit === 'banner' || kind === 'collection') return { art: wide, shape: 'behind' };
    if (fit !== 'row') return {};
    return { art: title?.tall || undefined, shape: title?.kind === 'artist' ? 'circle' : title?.medium === 'listen' ? 'square' : 'poster' };
  };
  const tile = (item: Item): Found => ({
    item, id: `bar-${item.id}`, label: item.name, line: item.note, icon: item.icon, fit: item.fit, href: item.href, above: item.above, ...picture(item),
    person: item.person && { name: item.person.name, status: item.person.status },
    done: item.kind === 'title' || item.fit === 'banner' ? item.title?.done : undefined,
    bare: item.kind === 'outside', here: bar.isHere(item), opens: !!item.next && !item.to && !item.control,
    says: [item.name, item.note, item.href && (item.title ? `opens ${sourceOf(item.title.medium).name}` : 'opens in a new tab')].filter(Boolean).join(', '),
  });
  /** A title is the card it is everywhere, as a line. A person keeps the picture that says how they are, and what stands in Coast, a collection and what is not here are no cards. */
  const carded = ({ item }: Found) => item.fit === 'row' && item.kind === 'title';
  /** How far in, for what does not say how much is left. */
  const knows = ({ title }: Item): CardBadge[] => (title?.done && !title.left ? [{ id: 'done', label: `${Math.round(title.done * 100)}%` }] : []);
  const instead = $derived(nothing ?? (bar.failed && !bar.step ? away : undefined));
  const tiles = $derived((instead ? [] : bar.list).map(tile));
</script>

{#snippet away()}<Empty sky={bar.busy ? 'search' : 'night'} title={bar.tries ? 'Still away' : 'Search is away'} line="Your pages still open."><Button material="clear" icon="retry" label="Try again" busy={bar.busy} onclick={bar.again} /></Empty>{/snippet}
{#snippet end({ item }: Found)}
  {#if item.control?.type === 'switch'}<Switch label={item.name} on={item.control.on} onchange={item.control.set} />
  {:else if item.control?.type === 'slider'}<Slider label={item.name} value={item.control.value} onchange={item.control.set} />
  {:else if item.aside}<Button bare material="none" icon={item.aside.icon} label="{item.aside.name}, {item.name}" onclick={item.aside.run} />
  {:else if item.href && item.title && item.fit === 'row'}<Text role="small" quiet>{sourceOf(item.title.medium).name}</Text><Icon name="external" />{/if}
{/snippet}
{#snippet card({ item, art, shape }: Found, lit: boolean)}
  <Card place="search" name={item.name} line={item.note} {art} shape={item.person ? 'circle' : shape === 'behind' ? 'wide' : shape} badges={knows(item)} corners={{ 'bottom-right': ['done'] }} as={lit ? 'near' : undefined} onclick={() => bar.pick(item)} />
{/snippet}
{#snippet under({ item: { name, control } }: Found)}
  {#if control?.type === 'choice'}<Segmented label={name} bind:value={() => control.value, control.set} options={control.options} />{/if}
{/snippet}

<Search open={bar.open} label="Search and go" about="Places, people and results" said={bar.said} {small} {room} over={bar.paged || bar.narrowed}
  query={bar.query} hint="Search" path={bar.path} list={bar.query.trim() || bar.path.length ? tiles : undefined} view={`${bar.query ? 'found' : 'open'} ${bar.path.map((item) => item.id).join(' ')}`}
  active={instead || !bar.current ? undefined : `bar-${bar.current.id}`} bind:input={bar.input} bind:element={bar.button}
  onopen={bar.show} onclose={bar.hide} ontype={bar.type} onback={bar.back} onkeydown={bar.keydown}>
  {#snippet start(taken, into)}<Stack across gap={screen.phone ? 'nest' : 'gap'}><Links {back} {taken} {into} /><Narrow taken={taken || bar.paged} {into} /></Stack>{/snippet}
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(bar.cursor, list.length - 1)} empty={instead ?? 'Nothing called that'} loading={instead ? 0 : bar.loading} onpick={({ item }) => bar.pick(item)} onpoint={(at) => (bar.cursor = at)} {end} {under} {card} {carded} lower={({ item }) => item.control?.type === 'choice'} />{/snippet}
</Search>
