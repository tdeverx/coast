<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: true }, range: { above: [0, 200, 1] } };
</script>
<script lang="ts">
  import { Chat, Frame, type ChatLine, type Felt } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { june, rowan, sol } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const who = ({ name, face }: typeof sol) => ({ name, art: face });
  let lines = $state.raw<ChatLine[]>([{ id: 'a', from: who(sol), text: 'Lights off then', signs: [{ sign: '👏', count: 2, by: [who(june), who(rowan)] }] }, { id: 'b', from: who(june), text: 'Wait, who lit the lamp?', removes: true }, { id: 'c', from: who(june), text: 'Nobody’s supposed to be up there' }, { id: 'd', text: 'Shh' }, { id: 'e', from: who(sol), text: '', writing: true }]);
  let felt = $state.raw<Felt[]>([]), next = 0;
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet player()}<Chat {...options} {lines} you={who(rowan)} {felt} bind:open={() => options.open, (to) => change('open', to)}
  onsend={(text) => (lines = [...lines.filter(({ writing }) => !writing), { id: `said-${next++}`, text }, ...lines.filter(({ writing }) => writing)])}
  onreact={(sign, line) => { if (line) lines = lines.map((one) => (one.id === line.id ? { ...one, signs: [...(one.signs ?? []), { sign, count: 1, by: [undefined] }] } : one)); else felt = [...felt, { id: `felt-${next++}`, sign }]; }}
  onremove={(line) => (lines = lines.filter(({ id }) => id !== line.id))}
  ongone={(one) => (felt = felt.filter(({ id }) => id !== one.id))} />{/snippet}
<Frame {content} {player} />
