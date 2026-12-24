<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: true, of: 'film', volume: 70 }, same: ['covered', 'controls', 'stands'], more: [] };
</script>
<script lang="ts">
  import { Frame, FullPlayer, type Playing } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { film, song } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { of, ...rest } = $derived(options);
  let own = $state<Partial<Playing>>({});
  const now = $derived({ ...(of === 'song' ? song : film), ...own });
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet stage()}<FullPlayer {...rest} open={!!options.open} playing={now} bind:volume={() => options.volume, (volume) => change('volume', volume)} bind:muted={() => !!options.muted, (muted) => change('muted', muted)}
  onclose={() => change('open', false)} onplay={() => (own = { ...own, paused: !now.paused })} onstop={() => change('open', false)} onseek={(at) => (own = { ...own, at })} onskip={() => (own = {})} onback={() => (own = {})} />{/snippet}
<Frame {content} {stage} />
