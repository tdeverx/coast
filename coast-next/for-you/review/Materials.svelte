<!-- Review tool: one of every material, over whatever the page is showing. -->
<script lang="ts">
  import { Dock, Group, Highlight, Icon, Stack, Surface, Swap, Text } from '../../../coastal';
  let together = $state(false), finish = $state<'glass' | 'clear'>('glass');
  const said = ['Press for the next', 'Saved', 'Added to your list, for tonight'];
  let turn = $state(0);
  const none = () => {};
</script>

<Dock at="center">
  <Stack gap="gap">
    <Surface material={finish} shape="round" onclick={() => (finish = finish === 'glass' ? 'clear' : 'glass')}><Text>Press to change finish</Text></Surface>
    <Surface material="glass" shape="round"><Text>Glass</Text></Surface>
    <Surface material="clear" shape="round"><Text>Clear</Text></Surface>
    <Surface material="glass" size="row"><Text>Glass, a row</Text></Surface>
    <Surface material="clear" size="row"><Text>Clear, a row</Text></Surface>
    <Group gap="tight">{#each ['left', 'search', 'close'] as const as name (name)}<Surface material="glass" shape="circle" label={name} onclick={none}><Icon {name} /></Surface>{/each}</Group>
    <Group gap="gap">
      <Surface material="glass" shape="circle" label="Search" connected={together} onclick={none}><Icon name="search" /></Surface>
      <Surface material="glass" shape="circle" label="Layers" connected={together} onclick={none}><Icon name="layers" /></Surface>
      <Surface material="glass" shape="round" pressed={together} onclick={() => (together = !together)}><Swap what={together ? 'Pull away' : 'Connect'}>{#snippet children(words)}<Text>{words}</Text>{/snippet}</Swap></Surface>
    </Group>
    <Surface material="glass" shape="round" onclick={() => (turn = (turn + 1) % said.length)}>
      <Swap what={(['search', 'check', 'plus'] as const)[turn]}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
      <Swap what={said[turn]}>{#snippet children(words)}<Text>{words}</Text>{/snippet}</Swap>
    </Surface>
    <Surface material="glass" size="row" interactive><Text>Interactive: pull me</Text></Surface>
    <Surface material="glass" nest shape="round"><Highlight />{#each ['One', 'Two', 'Three'] as name (name)}<Surface shape="round" onclick={none}><Text>{name}</Text></Surface>{/each}</Surface>
  </Stack>
</Dock>
