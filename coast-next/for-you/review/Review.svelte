<!-- Review tool, only for trying the structure. Switches layers on and off and lists every value. -->
<script lang="ts">
  import { Dock, Icon, layers, Scroll, Stack, Surface, Text, type LayerName } from '../../../coastal';
  import { review } from './state.svelte';
  import { groups } from './values';

  let open = $state(false), view = $state<'Layers' | 'Values'>('Layers');
  const front = layers.map((layer) => layer.name).reverse();
  const title = (name: string) => name[0].toUpperCase() + name.slice(1);
  const flip = (name: LayerName) => (review.on[name] = !review.on[name]);
</script>

<Dock at="left">
  {#if open}
    <Surface material="glass" size="panel" nest>
      <Scroll label={view}>
        {#if view === 'Layers'}
          <Stack gap="nest">
            <Surface pressed={review.materials} onclick={() => (review.materials = !review.materials)}>
              <Text quiet={!review.materials}>Materials</Text>
              <Text role="small" quiet>One of each</Text>
            </Surface>
            <Surface pressed={review.rate} onclick={() => (review.rate = !review.rate)}>
              <Text quiet={!review.rate}>Frame rate</Text>
              <Text role="small" quiet>{review.rate ? 'On' : 'Off'}</Text>
            </Surface>
            {#each front as name (name)}
              <Surface pressed={review.on[name]} onclick={name === 'backdrop' ? undefined : () => flip(name)}>
                <Text quiet={!review.on[name]}>{title(name)}</Text>
                <Text role="small" quiet>{name === 'backdrop' ? 'The page colour, always there' : review.on[name] ? 'On' : 'Off'}</Text>
              </Surface>
            {/each}
          </Stack>
        {:else}
          <Stack gap="gap">
            {#each groups as group (group.title)}
              <Stack gap="nest">
                <Text as="h3" role="title">{group.title}</Text>
                {#each group.values as item (item.name)}
                  <Stack gap="tight">
                    <Text>{item.name}</Text>
                    <Text role="small" quiet>{item.value}{item.phone ? `, on a phone ${item.phone}` : ''}</Text>
                    {#if item.note}<Text role="small" quiet>{item.note}</Text>{/if}
                  </Stack>
                {/each}
              </Stack>
            {/each}
          </Stack>
        {/if}
      </Scroll>
      <Stack across gap="nest">
        {#each ['Layers', 'Values'] as const as name (name)}<Surface pressed={view === name} onclick={() => (view = name)}><Text quiet={view !== name}>{name}</Text></Surface>{/each}
        <Surface shape="circle" label="Close" onclick={() => (open = false)}><Icon name="close" /></Surface>
      </Stack>
    </Surface>
  {:else}
    <Surface material="glass" shape="circle" label="Layers and values" onclick={() => (open = true)}><Icon name="layers" /></Surface>
  {/if}
</Dock>
