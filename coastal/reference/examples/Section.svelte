<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { title: 'Carry on' } };
</script>
<script lang="ts">
  import { Frame, Media, Page, Section } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Page><Section {...options}>{#each titles as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section></Page>{/snippet}
<Frame {content} />
