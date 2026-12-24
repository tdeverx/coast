<!-- Coast's search: what the brain knows, in the kit's pieces. The blur it opens on is `Edge at="top" whole`, in the page. -->
<script lang="ts">
  import { Icon, Search, Segmented, Slider, Surface, Switch, Text, Tiles, type TileContent } from '../../coastal';
  import { useBar, type Item } from './brain/bar.svelte';
  import { smallOf, sourceOf, wideOf } from './brain/library';
  const bar = useBar();
  type Found = TileContent & { item: Item };
  const tones = { Online: 'success', Away: 'warning', Busy: 'danger' } as Record<string, 'success' | 'warning' | 'danger' | undefined>;
  const picture = (item: Item): Pick<TileContent, 'art' | 'shape'> => {
    if (item.fit === 'banner') return { art: wideOf(item.title), shape: 'behind' };
    if (item.kind === 'universe') return { art: smallOf(item.title), shape: 'behind' };
    if (item.fit !== 'row' || item.person) return {};
    return { art: item.title?.tall ?? undefined, shape: item.title?.kind === 'artist' ? 'circle' : item.title?.medium === 'listen' ? 'square' : 'poster' };
  };
  const tile = (item: Item): Found => ({
    item, id: `bar-${item.id}`, label: item.name, line: item.note, icon: item.icon, fit: item.fit, href: item.href, above: item.above, ...picture(item),
    person: item.person && { name: item.person.name, tone: tones[item.person.on] },
    done: item.title?.done && item.title.done < 1 && (item.kind === 'title' || item.fit === 'banner') ? item.title.done : undefined,
    bare: item.kind === 'outside', here: bar.isHere(item) || item.id === `world-${bar.at.world}`, opens: !!item.next && !item.aside && !item.control,
    says: [item.name, item.note, item.href && `opens ${sourceOf(item.title?.medium ?? 'watch').name}`].filter(Boolean).join(', '),
  });
  const tiles = $derived(bar.list.map(tile));
</script>

{#snippet end({ item }: Found)}
  {#if item.control?.type === 'switch'}<Switch label={item.name} on={item.control.on} onchange={item.control.set} />
  {:else if item.control?.type === 'slider'}<Slider label={item.name} value={item.control.value} onchange={item.control.set} />
  {:else if item.aside}
    <Text role="small" quiet>{sourceOf(item.title!.medium).name}</Text>
    <Surface shape="circle" label="{item.aside.name}, {item.name}" onclick={item.aside.run}><Icon name={item.aside.icon} /></Surface>
    <Icon name="external" />
  {/if}
{/snippet}
{#snippet under({ item: { name, control } }: Found)}
  {#if control?.type === 'choice'}<Segmented label={name} bind:value={() => control.value, control.set} options={control.options.map((value) => ({ value, label: value }))} />{/if}
{/snippet}

<Search open={bar.open} label="Search and go" about="Places, people, settings and results" name={bar.said || bar.here.name} line={bar.here.world.name}
  query={bar.query} hint="Search" path={bar.path} list={tiles} view={`${bar.query ? 'found' : 'open'} ${bar.path.map((item) => item.id).join(' ')}`}
  active={bar.current && `bar-${bar.current.id}`} bind:input={bar.input} bind:element={bar.button}
  onopen={bar.show} onclose={bar.hide} ontype={bar.type} onback={bar.back} onkeydown={bar.keydown}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(bar.cursor, list.length - 1)} empty="Nothing called that" onpick={({ item }) => bar.pick(item)} onpoint={(at) => (bar.cursor = at)} {end} {under} lower={({ item }) => item.control?.type === 'choice'} />{/snippet}
</Search>
