<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'A thousand' } };
</script>
<script lang="ts">
  import { Lazy, Scroll, Surface, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const all = Array.from({ length: 1000 }, (_, i) => String(i + 1));
</script>

<Surface material="glass" size="panel" nest="tight"><Scroll label="A thousand"><Lazy {...options} items={all} key={(one) => one}>{#snippet children(one)}<Surface><Text counts>{one}</Text></Surface>{/snippet}</Lazy></Scroll></Surface>
