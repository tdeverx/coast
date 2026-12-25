<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { src: 'screen.html#Bar', label: 'Bar' } };
</script>
<script lang="ts">
  import Screen from '../../tools/Screen.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Screen {...options} />
