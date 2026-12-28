<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { done: false, near: false } };
</script>
<script lang="ts">
  import { Mosaic } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $derived(options.near ? 0 : undefined);
</script>

<Mosaic art={titles[1]!.wide} pieces={[{ name: 'Every key', line: '41% of players have it', done: options.done }]} bind:at />
