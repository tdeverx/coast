<!-- Review tool: one of every material, over whatever the page is showing. -->
<script lang="ts">
  import { Dock, Group, Highlight, Icon, Morph, Stack, Surface, Text } from '../../../coastal';
  let open = $state(false), finish = $state<'glass' | 'clear'>('glass');
  const none = () => {};
</script>

{#snippet first()}<Surface material="glass" shape="circle" label={open ? 'Fold' : 'Open'} onclick={() => (open = !open)}><Icon name={open ? 'close' : 'layers'} /></Surface>{/snippet}
{#snippet second()}<Surface material="glass" shape="circle" label="Search" onclick={none}><Icon name="search" /></Surface>{/snippet}
{#snippet third()}<Surface material="glass" shape="circle" label="Back" onclick={none}><Icon name="left" /></Surface>{/snippet}

<Dock at="center">
  <Stack gap="gap">
    <Surface material={finish} shape="round" onclick={() => (finish = finish === 'glass' ? 'clear' : 'glass')}><Text>Press to change finish</Text></Surface>
    <Surface material="glass" shape="round"><Text>Glass</Text></Surface>
    <Surface material="clear" shape="round"><Text>Clear</Text></Surface>
    <Surface material="glass" size="row"><Text>Glass, a row</Text></Surface>
    <Surface material="clear" size="row"><Text>Clear, a row</Text></Surface>
    <Group gap="tight">{@render first()}{@render second()}{@render third()}</Group>
    <Morph {open} pieces={[first, second, third]} />
    <Surface material="glass" nest shape="round"><Highlight />{#each ['One', 'Two', 'Three'] as name (name)}<Surface shape="round" onclick={none}><Text>{name}</Text></Surface>{/each}</Surface>
  </Stack>
</Dock>
