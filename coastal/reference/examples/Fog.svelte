<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, range: { strength: [0, 100, 5], size: [50, 150, 5], height: [0, 100, 5] } };
</script>
<script lang="ts">
  import { Card, Dock, Frame, Page, Section, Surface, Text, Fog } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Page><Section title="In it">{#each titles as { id, name, tall } (id)}<Card art={tall} {name} />{/each}</Section></Page>{/snippet}
{#snippet bar()}<Dock at="top"><Surface material="glass" shape="round"><Text>Glass</Text></Surface></Dock>{/snippet}
{#snippet sfx()}<Fog {...options} />{/snippet}
<Frame {content} {bar} {sfx} />
