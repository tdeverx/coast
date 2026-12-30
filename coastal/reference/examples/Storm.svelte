<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, range: { rain: [0, 100, 5], clouds: [0, 100, 5], often: [0, 100, 5], bright: [0, 100, 5], gale: [0, 100, 5] } };
</script>
<script lang="ts">
  import { Card, Dock, Frame, Page, Section, Surface, Text, Storm } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Page><Section title="In it">{#each titles as { id, name, tall } (id)}<Card art={tall} {name} />{/each}</Section></Page>{/snippet}
{#snippet bar()}<Dock at="top"><Surface material="glass" shape="round"><Text>Glass</Text></Surface></Dock>{/snippet}
{#snippet sfx()}<Storm {...options} />{/snippet}
<Frame {content} {bar} {sfx} />
