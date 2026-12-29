<!-- What a card's menu has about someone's taste: why the title fits them, and that they are not interested. -->
<script lang="ts">
  import { Cell } from 'coastal';
  import Opens from '../card/menu/Opens.svelte';
  import { taste, turnsDown, type About } from './taste.svelte';
  let { about, match, only = false }: { about: About; match?: number; /** Just why, behind the match on a card. */ only?: boolean } = $props();
</script>

{#if match !== undefined}<Cell icon="sparkle" label="Why this one" value={`${match}%`} opens onclick={() => taste.open?.('why', about)} />{/if}
{#if !only && turnsDown(about.kind)}
  <Opens onopen={() => void taste.look()} />
  {#if taste.isNot(about.id)}<Cell icon="eyeOff" label="Suggest it again" onclick={() => void taste.allow(about.id)} />{:else}<Cell icon="eyeOff" label="Not interested" onclick={() => void taste.refuse(about)} />{/if}
{/if}
