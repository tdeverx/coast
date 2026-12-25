<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Button, Crowd, Stack } from '../../index';
  import { people } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let many = $state(3), feels = $state(false);
  const all = $derived(people.slice(0, many).map(({ name, face }, i) => ({ name, art: face, near: i ? 1 - i / people.length : undefined, line: i ? undefined : 'Host', sign: feels && i === 1 ? '🔥' : undefined, open: () => {} })));
</script>

<Stack>
  <Crowd {...options} label="In the party" people={all} />
  <Stack across><Button bare icon="plus" label="One more" disabled={many === people.length} onclick={() => (many += 1)} /><Button bare icon="minus" label="One less" disabled={many === 0} onclick={() => (many -= 1)} /><Button bare icon="smile" label="Feel something" pressed={feels} onclick={() => (feels = !feels)} /></Stack>
</Stack>
