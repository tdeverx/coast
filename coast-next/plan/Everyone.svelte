<!-- Everyone you know in one crowd. Whoever comes has popcorn and is larger, and eyes say what is on is on their list. -->
<script lang="ts">
  import { Crowd } from '../../coastal';
  import { faceOf, friends, wanting, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
</script>

<Crowd label="Who comes" people={friends.map(({ name }) => { const comes = plan.who.includes(name); return { ...faceOf(name), near: comes ? 1 : 0, sign: comes ? '🍿' : plan.titles.some(({ id }) => wanting(name, id)) ? '👀' : undefined, open: () => plan.brings(name) }; })} />
