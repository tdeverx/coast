<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { empty: 'Nothing called that' }, same: ['now'], range: { loading: [0, 6, 1] }, more: [{ title: 'tiles', all: { 'All sizes': {}, None: { none: true } } }] };
</script>
<script lang="ts">
  import { Surface, Tiles } from '../../index';
  import { tiles } from '../tiles';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { none, ...rest } = $derived(options);
</script>

<Surface material="glass" size="panel" nest="tight"><Tiles {...rest} tiles={none ? [] : Object.values(tiles)} onpick={() => {}} onpoint={(at) => change('lit', at)} /></Surface>
