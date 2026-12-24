<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Frame, Hero, Page, Section, Stack, Surface, Text } from '../../index';
  import { ferry } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet hero()}<Hero art={ferry.wide} {...options}><Stack gap="nest"><Text as="h1" role="hero">{ferry.name}</Text><Text quiet>Thriller, 1 h 54</Text></Stack></Hero>{/snippet}
{#snippet content()}<Page {hero}><Section title="Under it" list>{#each { length: 6 }, i (i)}<Surface size="row" />{/each}</Section></Page>{/snippet}
<Frame {content} />
