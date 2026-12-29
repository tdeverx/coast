<!-- What the hub opens with after someone was away: hello, and what happened meanwhile. Skipping it leads to what the hub always shows. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Greeting } from 'coastal';
  import type { Welcome } from './welcome.svelte';
  let { welcome, name }: { welcome: Welcome; /** What they are called. */ name: string } = $props();
  // Skipped, it goes on saying what it said until it is gone.
  let line = $state(untrack(() => welcome.line)), all = $state.raw(untrack(() => welcome.stories));
  $effect.pre(() => { if (welcome.greets) { line = welcome.line; all = welcome.stories; } });
</script>

<Greeting hello={welcome.hello} name={name.split(' ')[0]!} {line} label="While you were away" {all} />
