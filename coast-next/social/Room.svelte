<!-- Who is here right now. The more alike your taste, the larger they are. What they are on stands beside them. -->
<script lang="ts">
  import { Crowd } from '../../coastal';
  import { near } from './feed';
  import { friends } from '../friends/who';
  import type { Does } from './ideas';
  import Now from './Now.svelte';
  let { does }: { does: Does } = $props();
  const here = friends.filter(({ how }) => how !== 'offline');
</script>

{#snippet everyone()}<Crowd label="Friends who are here now" people={here.map(({ name, art, how }) => ({ name, art, near: near(name), line: how === 'open' ? 'Open' : undefined, open: () => does.meet(name) }))} />{/snippet}
<Now {does} beside={everyone} />
