<!-- What the sidebar says about the split that is on: what it is good and bad at, which menu it has, and where the hard ones end up. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch, screen } from '../../coastal';
  import { cases, pool, said } from './splits';
  import { forms, type Menus } from './state.svelte';
  import { title } from './titles';
  let { menus }: { menus: Menus } = $props();
  const split = $derived(menus.split);
  const done = () => { if (screen.phone) menus.options = false; };
</script>

<Stack>
  <Cells title={split.name}>
    <Cell icon="info" label={split.idea.slice(0, -1)} line={split.mine ? 'The one I would take' : undefined} />
    <Cell icon="checkCircle" tone="success" label="Good at" line={split.good} long />
    <Cell icon="warning" tone="warning" label="Bad at" line={split.bad} long />
  </Cells>
  {#if split.id === 'yours'}
    <Cells title="Your places">{#each pool as { id, name, icon } (id)}<Cell {icon} label={name}><Switch label={name} on={menus.picked.includes(id)} onchange={(on) => (menus.picked = on ? [...menus.picked, id] : menus.picked.filter((one) => one !== id))} /></Cell>{/each}</Cells>
  {/if}
  <Cells title="Where does it live?">
    {#each cases as { id, name } (id)}
      {@const ways = menus.ways(title(id))}
      <Cell art={title(id).tall} label={name} line={ways.map(said).join(' and ')} value={ways.length > 1 ? `${ways.length} places` : undefined} opens onclick={() => { menus.find(title(id)); done(); }} />
    {/each}
  </Cells>
  <Cells title="The menu">{#each forms as { id, name, line } (id)}<Cell label={name} {line} pressed={menus.form === id} onclick={() => { menus.form = id; done(); }} />{/each}</Cells>
</Stack>
