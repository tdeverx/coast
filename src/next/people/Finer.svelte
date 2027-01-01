<!-- Everything else Jellyfin can hold someone to, on a page of its own behind that of Everyone, a group or one person. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Cells } from 'coastal';
  import { rightOf, type Right } from '#lib/auth/rights.js';
  import type { RightValue } from '#lib/auth/rights.js';
  import { idles } from '../settings/jellyfin';
  import { finer } from './access';
  let { value, line, wrong }: {
    value: (right: Right) => RightValue;
    /** Draws one. `idle`: it means nothing beside what the others say. */
    line: Snippet<[right: Right, idle: boolean]>;
    /** Why it can't be saved like this. */
    wrong?: string;
  } = $props();
  const idle = (id: string) => idles(id, (other) => value(rightOf(other)!));
</script>

{#each finer as { name, rights }, i (name)}
  <Cells title={name} state={wrong && !i ? 'wrong' : undefined} message={i ? undefined : wrong || 'Only for accounts Coast made in Jellyfin.'}>{#each rights as right (right.id)}{@render line(right, idle(right.id))}{/each}</Cells>
{/each}
