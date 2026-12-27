<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { out: true } };
</script>
<script lang="ts">
  import { Avatar, Button, Goes, Stack, Surface } from '../../index';
  import { june } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const face = { name: june.name, art: june.face };
  let here = $state<HTMLElement>(), there = $state<HTMLElement>(), away = $state(false);
  $effect(() => { if (options.out) away = true; });
</script>

<Stack across gap="section">
  <Surface shape="circle" bind:element={here}>{#if !away}<Avatar {...face} />{/if}</Surface>
  <Button label={options.out ? 'Bring back' : 'Send over'} onclick={() => change('out', !options.out)} />
  <Surface shape="circle" bind:element={there}>{#if away}<Avatar {...face} />{/if}</Surface>
</Stack>
{#if away}<Goes {face} out={options.out} from={() => here} to={() => there?.querySelector<HTMLElement>('.avatar')} onback={() => (away = false)} />{/if}
