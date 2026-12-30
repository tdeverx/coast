<!-- What always stands at the top left: back where there is a way back, the ways to see the page, and Coast's search, which says where someone is. Nothing is there before someone types. What the brain knows, in the kit's pieces. -->
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { Button, Card, Empty, Icon, Search, Segmented, Slider, Switch, Text, Tiles, type CardBadge, type TileContent } from 'coastal';
  import { useBar } from './bar.svelte';
  import { sourceOf, type Item } from './found';
  import Sorts from './Sorts.svelte';
  import Ways from './Ways.svelte';
  let { small = false, back = true, room, nothing }: {
    /** Only its icon, until it opens. `beside`: what stands before it keeps its place. */
    small?: boolean | 'beside';
    /** The way back stands before it, where there is one. */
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
  $effect(() => bar.want());

  type Found = TileContent & { item: Item };
  const picture = ({ fit, kind, person, title, art }: Item): Pick<TileContent, 'art' | 'shape' | 'fades' | 'inline'> => {
    if (person) return { art: person.art };
    if (art) return { art, shape: 'behind', fades: true, inline: true };
    const wide = title?.wide || title?.tall || undefined;
    if (fit === 'banner' || kind === 'collection') return { art: wide, shape: 'behind' };
    if (fit !== 'row') return {};
    return { art: title?.tall || undefined, shape: title?.kind === 'artist' ? 'circle' : title?.medium === 'listen' ? 'square' : 'poster' };
  };
  const tile = (item: Item): Found => ({
    item, id: `bar-${item.id}`, label: item.name, line: item.note, icon: item.icon, fit: item.fit, href: item.href, above: item.above, ...picture(item),
    person: item.person && { name: item.person.name, status: item.person.status },
    done: item.kind === 'title' || item.fit === 'banner' ? item.title?.done : undefined,
    bare: item.kind === 'outside', here: bar.isHere(item), opens: (!!item.next || !!item.find) && !item.to && !item.control,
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

{#snippet aside(taken: boolean, into: HTMLElement | undefined)}<Ways {taken} {into} {room} />{/snippet}
{#snippet tools()}<Sorts />{/snippet}

<Search open={bar.open} label="Search and go" about="Places, people and results" icon="find" said={bar.said || (!bar.open && bar.where ? [bar.where, bar.set].filter(Boolean).join(', ') : undefined)} small={small || (!bar.where && 'beside')} {room}
  before={back ? bar.before : undefined} away={bar.came} onreturn={() => void bar.return()} aside={bar.thing && bar.thing.ways.length > 1 ? aside : undefined} tools={bar.narrow ? tools : undefined}
  query={bar.query} hint="Search" path={bar.path} list={bar.query.trim() || bar.listed ? tiles : undefined} view={`${bar.query ? 'found' : 'open'} ${bar.path.map((item) => item.id).join(' ')}`}
  active={instead || !bar.current ? undefined : `bar-${bar.current.id}`} bind:input={bar.input} bind:element={bar.button}
  onopen={bar.show} onclose={bar.hide} ontype={bar.type} onback={bar.back} onkeydown={bar.keydown}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(bar.cursor, list.length - 1)} empty={instead ?? 'Nothing called that'} loading={instead ? 0 : bar.loading} onend={bar.further} onpick={({ item }) => bar.pick(item)} onpoint={(at) => (bar.cursor = at)} {end} {under} {card} {carded} lower={({ item }) => item.control?.type === 'choice'} />{/snippet}
</Search>
