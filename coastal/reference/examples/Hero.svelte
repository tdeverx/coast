<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Button, Frame, Hero, Media, Page, Section } from '../../index';
  import { featured, titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

{#snippet hero()}<Hero titles={featured} {...options} bind:shown={() => options.shown ?? 0, (at) => change('shown', at)}>
  {#snippet actions()}<Button icon="info" label="Learn more" /><Button bare material="clear" icon="bookmark" label="Keep for later" />{/snippet}
</Hero>{/snippet}
{#snippet content()}<Page {hero}><Section title="Under it">{#each titles as { id, name, wide } (id)}<Media shape="wide" art={wide} {name} />{/each}</Section></Page>{/snippet}
<Frame {content} />
