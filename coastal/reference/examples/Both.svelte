<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Both, Widget } from '../../charts';
  import { saltglass, winter } from '../made-up';
  import { company, you } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let picked = $state([company[0]!.name]);
  const thing = $derived(picked.length === 1 ? saltglass : picked.length === 2 ? winter : undefined);
</script>

<Widget bare name="Both" says={thing?.name ?? (picked.length ? 'Nothing yet' : 'Who’s in?')} note={picked.length ? `You and ${picked.join(', ')}` : 'Pick who watches along'}><Both {...options} {you} people={company} bind:picked thing={thing && { name: thing.name, art: thing.tall }} /></Widget>
