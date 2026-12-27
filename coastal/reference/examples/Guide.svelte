<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { start: 1200, now: 1230, says: (at: number) => `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`, channels: [{ name: 'Harbour', all: [{ id: 'a', name: saltglass.name, art: saltglass.wide, at: 1200, minutes: 55 }, { id: 'b', name: ferry.name, art: ferry.wide, at: 1260, minutes: 114 }] }] } };
</script>
<script lang="ts">
  import { Card, Guide } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Guide channels={[]} start={1200} says={String} {...options}>{#snippet children(one, picture)}<Card shape="wide" name={one.name} {picture} onclick={() => {}} />{/snippet}</Guide>
