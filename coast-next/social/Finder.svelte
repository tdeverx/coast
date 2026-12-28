<!-- The search with the menu before it, where Social has its place in the row of icons, and beside that what to see of the page. -->
<script lang="ts">
  import { Button, Cell, Divider, Fold, Search, Stack, Tiles, screen, type IconName, type TileContent } from '../../coastal';
  import { friends } from '../friends/who';
  import { useBar, type Item } from '../search/brain/bar.svelte';
  import { only, type Told } from './told.svelte';
  let { told, narrows, room, before, onreturn, onpress }: { told: Told; narrows: boolean; room?: number; before?: string; onreturn: () => void; onpress: () => void } = $props();
  const bar = useBar();
  let paged = $state(false), setting = $state(false), who = $state(false);
  $effect(() => { if (bar.open) paged = setting = false; });
  $effect.pre(() => { if (!setting) who = false; });
  type Found = TileContent & { item: Item };
  const tile = (item: Item): Found => ({ item, id: `bar-${item.id}`, label: item.name, line: item.note, icon: item.icon, fit: item.fit, above: item.above, art: item.fit === 'row' ? item.title?.tall ?? undefined : item.fit === 'banner' ? item.title?.wide ?? undefined : undefined, shape: item.fit === 'banner' ? 'behind' : 'poster', person: item.person && { name: item.person.name }, opens: !!item.next && !item.aside && !item.control });
  const words = $derived(bar.query.trim()), found = $derived((words ? bar.list : []).map(tile));
  const places: { name: string; icon: IconName }[] = [{ name: 'For You', icon: 'home' }, { name: 'Later', icon: 'bookmark' }, { name: 'Social', icon: 'friends' }, { name: 'Calendar', icon: 'calendar' }];
</script>

<Search open={bar.open} label="Search and go" about="Places, people and results" said={bar.said} small={screen.phone ? 'beside' : false} {room} over={paged || setting}
  query={bar.query} hint="Search" path={bar.path} list={words || bar.path.length ? { found } : undefined} view={words ? 'found' : 'open'} bind:element={bar.button}
  onopen={bar.show} onclose={bar.hide} ontype={bar.type} onback={bar.back} onkeydown={bar.keydown}>
  {#snippet start(taken, into)}<Stack across gap={screen.phone ? 'nest' : 'gap'}>
    <Fold icon="friends" label="Pages" says="Social" bind:open={paged} {before} {onreturn} {taken} {into}>{#snippet children(leave)}<Stack gap="tight">
      <Cell label="Pages" only>{#each places as { name, icon } (name)}<Button bare material="none" {icon} label={name} pressed={name === 'Social'} onclick={() => { leave(); onpress(); }} />{/each}</Cell>
      <Divider />
      <Cell icon="library" label="Library" opens onclick={leave} /><Cell icon="orbit" label="Worlds" opens onclick={leave} />
    </Stack>{/snippet}</Fold>
    {#if narrows}<Fold icon="sliders" label="What to see" pressed={told.narrowed} bind:open={setting} onback={who ? () => (who = false) : undefined} taken={taken || paged} {into}>{#snippet children()}<Stack gap="tight">
      {#if who}<Cell icon="left" label="From" onclick={() => (who = false)} /><Cell label="Everyone" pressed={!told.who} onclick={() => (told.who = undefined)} />{#each friends.slice(0, 7) as { name, art } (name)}<Cell {art} label={name} pressed={told.who === name} onclick={() => (told.who = name)} />{/each}
      {:else}{#each only as { id, label } (id)}<Cell {label} pressed={told.only === id} onclick={() => (told.only = id)} />{/each}<Divider /><Cell icon="friends" label="From" value={told.who ?? 'Everyone'} opens onclick={() => (who = true)} />{/if}
    </Stack>{/snippet}</Fold>{/if}
  </Stack>{/snippet}
  {#snippet children({ found }, now)}<Tiles tiles={found} {now} empty="Nothing called that" onpick={({ item }) => bar.pick(item)} />{/snippet}
</Search>
