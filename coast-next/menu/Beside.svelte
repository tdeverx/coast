<!-- What the sidebar says about the menu that is on, where the hard ones end up, and the other ways to split the library. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch, screen } from '../../coastal';
  import { cases, pool, said, splits } from './splits';
  import { arts, forms, lays, type Menus } from './state.svelte';
  import { title } from './titles';
  let { menus }: { menus: Menus } = $props();
  const split = $derived(menus.split), kind = $derived(menus.kind);
  const done = () => { if (screen.phone) menus.options = false; };
</script>

{#snippet verdict(name: string, { idea, good, bad }: { idea: string; good: string; bad: string }, line?: string)}
  <Cells title={name}>
    <Cell icon="info" label={idea.slice(0, -1)} {line} />
    <Cell icon="checkCircle" tone="success" label="Good at" line={good} long />
    <Cell icon="warning" tone="warning" label="Bad at" line={bad} long />
  </Cells>
{/snippet}

<Stack>
  <!-- What is said of a menu is said with the types in it. -->
  {#if split.picked}{@render verdict(kind.name, kind, kind.picked ? 'Picked' : undefined)}{:else}{@render verdict(split.name, split)}{/if}
  {#if split.id === 'yours'}
    <Cells title="Your places">{#each pool as { id, name, icon } (id)}<Cell {icon} label={name}><Switch label={name} on={menus.picked.includes(id)} onchange={(on) => (menus.picked = on ? [...menus.picked, id] : menus.picked.filter((one) => one !== id))} /></Cell>{/each}</Cells>
  {/if}
  <Cells title="Artwork">{#each arts as { id, name, line }, i (id)}<Cell label="{'ABC'[i]}. {name}" {line} pressed={menus.form === 'mixed' && menus.art === id} onclick={() => { menus.options = false; menus.draw({ art: id }); }} />{/each}</Cells>
  <Cells title="Layout">{#each lays as { id, name, line }, i (id)}<Cell label="{i + 1}. {name}" {line} pressed={menus.form === 'mixed' && menus.lay === id} onclick={() => { menus.options = false; menus.draw({ lay: id }); }} />{/each}</Cells>
  <Cells title="Where does it live?">
    {#each cases as { id, name } (id)}
      {@const ways = menus.ways(title(id))}
      <Cell art={title(id).tall} label={name} line={ways.map(said).join(' and ')} value={ways.length > 1 ? `${ways.length} places` : undefined} opens onclick={() => { menus.find(title(id)); done(); }} />
    {/each}
  </Cells>
  <Cells title="Kind of menu">{#each forms as { id, name, idea, picked } (id)}<Cell label={name} line={idea.slice(0, -1)} value={picked ? 'Picked' : undefined} pressed={menus.form === id} onclick={() => { done(); menus.change(id, false); }} />{/each}</Cells>
  <Cells title="How it is split">{#each splits as { id, name, idea, picked } (id)}<Cell label={name} line={idea.slice(0, -1)} value={picked ? 'Picked' : undefined} pressed={menus.id === id} onclick={() => { menus.take(id, false); done(); }} />{/each}</Cells>
</Stack>
