<script module lang="ts">
  import type { About } from '../examples';
  import { tiles } from '../tiles';
  export const about: About = {
    wide: true, base: { of: 'line' }, same: ['now'],
    more: [{ title: 'tile', all: Object.fromEntries(Object.keys(tiles).map((of) => [of, { of }])) }],
  };
</script>
<script lang="ts">
  import { Surface, Tile } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { of, ...rest } = $derived(options);
</script>

<Surface material="glass" size="panel" nest="tight"><Tile {...rest} tile={tiles[of as keyof typeof tiles]} onpick={() => {}} /></Surface>
