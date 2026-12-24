<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Frame, Page, Section, Surface, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Page {...options}>{#each ['One part', 'And the next', 'And one more'] as title (title)}<Section {title} list>{#each { length: 6 }, i (i)}<Surface size="row"><Text>{i + 1}</Text></Surface>{/each}</Section>{/each}</Page>{/snippet}
<Frame {content} />
