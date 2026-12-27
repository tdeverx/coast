<!-- Everyone you know in one crowd. Whoever comes has popcorn and is larger. -->
<script lang="ts">
  import { Crowd } from '../../coastal';
  import { faceOf, friends, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
</script>

<Crowd label="Who comes" people={friends.map(({ name }) => { const comes = plan.who.includes(name); return { ...faceOf(name), near: comes ? 1 : 0, sign: comes ? '🍿' : undefined, open: () => plan.brings(name) }; })} />
