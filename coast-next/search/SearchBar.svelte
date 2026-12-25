<!-- The way to the pages and Coast's search: what the brain knows, in the kit's pieces. It opens on its own glass, without a blur behind it. -->
<script lang="ts">
  import { Button, Icon, Search, Segmented, Slider, Switch, Text, Tiles, type TileContent } from '../../coastal';
  import { statuses } from '../settings/list.svelte';
  import { useBar, type Item } from './brain/bar.svelte';
  import { lineBadge } from '../card/badges';
  import { mine } from '../card/yours.svelte';
  import { goingOf } from '../progress/titles';
  import { about, factsOf, smallOf, sourceOf, wideOf } from './brain/library';
  import type { Snippet } from 'svelte';
  import Links from './Links.svelte';
  let { small = false, back = true, room, loading = 0, nothing }: {
    /** Only the magnifying glass, until it opens. */
    small?: boolean;
    /** The way back stands before the pages, once there is one. */
    back?: boolean;
    /** How wide it can be, from its `Dock`. */
    room?: number;
    /** How many are still on their way from outside the library. */
    loading?: number;
    /** Said in place of what it found. */
    nothing?: Snippet;
  } = $props();
  const bar = useBar();
  type Found = TileContent & { item: Item };
  const picture = (item: Item): Pick<TileContent, 'art' | 'shape'> => {
    if (item.fit === 'banner') return { art: wideOf(item.title), shape: 'behind' };
    if (item.kind === 'universe') return { art: smallOf(item.title), shape: 'behind' };
    if (item.fit !== 'row' || item.person) return {};
    return { art: item.title?.tall ?? undefined, shape: item.title?.kind === 'artist' ? 'circle' : item.title?.medium === 'listen' ? 'square' : 'poster' };
  };
  /** The same badge a card of it has. */
  const badge = ({ kind, title }: Item) => (kind === 'title' && title ? lineBadge({ ...factsOf(title), ...goingOf(title).facts, ...mine.of(title.id) }) : undefined);
  const tile = (item: Item, badged = badge(item)): Found => ({
    // The badge says how much is left, so the line under the name says what it is.
    item, id: `bar-${item.id}`, label: item.name, line: badged?.id === 'left' ? about(item.title!) : item.note, badge: badged, icon: item.icon, fit: item.fit, href: item.href, above: item.above, ...picture(item),
    person: item.person && { name: item.person.name, status: statuses.find(({ label }) => label === item.person!.on) },
    done: item.title?.done && item.title.done < 1 && (item.kind === 'title' || item.fit === 'banner') ? item.title.done : undefined,
    bare: item.kind === 'outside', here: bar.isHere(item) || item.id === `world-${bar.at.world}`, opens: !!item.next && !item.aside && !item.control,
    says: [item.name, item.note, item.href && (item.title ? `opens ${sourceOf(item.title.medium).name}` : 'opens in a new tab')].filter(Boolean).join(', '),
  });
  const tiles = $derived((nothing ? [] : loading ? bar.list.filter(({ kind }) => kind !== 'outside') : bar.list).map((item) => tile(item)));
</script>

{#snippet end({ item }: Found)}
  {#if item.control?.type === 'switch'}<Switch label={item.name} on={item.control.on} onchange={item.control.set} />
  {:else if item.control?.type === 'slider'}<Slider label={item.name} value={item.control.value} onchange={item.control.set} />
  {:else if item.aside}
    <Text role="small" quiet>{sourceOf(item.title!.medium).name}</Text>
    <Button bare material="none" icon={item.aside.icon} label="{item.aside.name}, {item.name}" onclick={item.aside.run} />
    <Icon name="external" />
  {/if}
{/snippet}
{#snippet under({ item: { name, control } }: Found)}
  {#if control?.type === 'choice'}<Segmented label={name} bind:value={() => control.value, control.set} options={control.options} />{/if}
{/snippet}

<Search open={bar.open} label="Search and go" about="Places, people, settings and results" said={bar.said} {small} {room} over={bar.paged}
  query={bar.query} hint="Search" path={bar.path} list={bar.query.trim() || bar.path.length ? tiles : undefined} view={`${bar.query ? 'found' : 'open'} ${bar.path.map((item) => item.id).join(' ')}`}
  active={bar.current && `bar-${bar.current.id}`} bind:input={bar.input} bind:element={bar.button}
  onopen={bar.show} onclose={bar.hide} ontype={bar.type} onback={bar.back} onkeydown={bar.keydown}>
  {#snippet start(taken, into)}<Links {back} {taken} {into} />{/snippet}
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(bar.cursor, list.length - 1)} empty={nothing ?? 'Nothing called that'} {loading} onpick={({ item }) => bar.pick(item)} onpoint={(at) => (bar.cursor = at)} {end} {under} lower={({ item }) => item.control?.type === 'choice'} />{/snippet}
</Search>
