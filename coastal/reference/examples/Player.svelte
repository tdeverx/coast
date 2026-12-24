<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { pinned: true, of: 'film' }, same: ['over'], more: [] };
</script>
<script lang="ts">
  import { Frame, Icon, Pill, Player, type Playing } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { film, song } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { of, ...rest } = $derived(options);
  let own = $state<Partial<Playing>>({}), playing = $state(true);
  const now = $derived({ ...(of === 'song' ? song : film), ...own });
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet pill()}<Player {...rest} playing={playing ? now : undefined} bind:pinned={() => options.pinned, (pinned) => change('pinned', pinned)} bind:open={() => !!options.open, (open) => change('open', open)}
  onplay={() => (own = { ...own, paused: !now.paused })} onskip={() => (own = {})} onstop={() => (playing = false)} onseek={(at) => (own = { ...own, at })}>
  <Pill label="Your hub" onclick={() => (playing = true)}><Icon name="play" /></Pill>
</Player>{/snippet}
<Frame {content} {pill} />
