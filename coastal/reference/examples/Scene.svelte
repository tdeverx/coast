<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { out: true } };
</script>
<script lang="ts">
  import { Button, Dock, Edge, Frame, Media, Scene, Surface } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { ferry } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let away = $state(false), small = $state<HTMLElement>();
  $effect(() => { if (options.out) away = true; });
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}<Edge at="right" shade />{/snippet}
{#snippet hub()}{#if away}<Scene art={ferry.wide} out={options.out} from={() => small} onback={() => (away = false)} />{/if}{/snippet}
{#snippet pill()}<Dock at="top">{#snippet start()}<Surface shape="circle" bind:element={small}><Media art={ferry.wide} name={ferry.name} shape="circle" size="control" /></Surface>{/snippet}{#snippet end()}<Button label={options.out ? 'Send back' : 'Bring out'} onclick={() => change('out', !options.out)} />{/snippet}</Dock>{/snippet}
<Frame {content} {blur} {hub} {pill} />
