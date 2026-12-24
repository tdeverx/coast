<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Dock, Frame, Button, Rise, type Felt } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { june, rowan } from '../made-up';
  let all = $state.raw<Felt[]>([]), next = 0;
  const from = () => ({ x: window.innerWidth / 2, y: window.innerHeight - 46 });
  const feel = (who?: Felt['from']) => { all = [...all, { id: String(next++), sign: '❤️', from: who }]; };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet player()}<Dock at="bottom"><Button wide sign="❤️" label="React" onclick={() => { feel(); feel({ name: june.name, art: june.face }); }} /></Dock><Rise {all} you={{ name: rowan.name, art: rowan.face }} {from} ongone={(one) => (all = all.filter(({ id }) => id !== one.id))} />{/snippet}
<Frame {content} {player} />
