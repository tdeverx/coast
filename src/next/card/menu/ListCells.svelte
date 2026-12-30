<!-- The lists something can go in, the same behind every card: a new one first, then those there are, and what the matter is while there are none. -->
<script lang="ts" generics="List extends { id: string; name: string; playlist?: boolean }">
  import { Cell, Divider } from 'coastal';
  import Again from '../../Again.svelte';
  import Opens from './Opens.svelte';
  let { lists, busy = false, looking = false, failed = false, more = false, has, onopen, onnew, onpick, onmore, onretry }: {
    lists: List[];
    /** Something is being changed. */
    busy?: boolean;
    /** They are on their way. */
    looking?: boolean;
    failed?: boolean;
    /** There are more of them. */
    more?: boolean;
    /** It is in this one already. */
    has: (list: List) => boolean;
    onopen: () => void; onnew: () => void; onpick: (list: List) => unknown; onmore: () => void; onretry: () => void;
  } = $props();
</script>

<Opens {onopen} />
<Cell icon="plus" label="New list" opens onclick={onnew} />
<Divider />
{#each lists as list (list.id)}<Cell icon={list.playlist ? 'plus' : undefined} label={list.playlist ? `Add to ${list.name}` : list.name} pressed={list.playlist ? undefined : has(list)} keeps={!list.playlist} disabled={busy || looking} onclick={() => onpick(list)} />{/each}
{#if looking}<Cell label="Looking for your lists" busy disabled onclick={() => {}} />
{:else if failed}<Again what="Your lists" keeps {onretry} />
{:else if !lists.length}<Cell label="No lists yet" disabled onclick={() => {}} />
{:else if more}<Divider /><Cell icon="down" label="More lists" keeps onclick={onmore} />{/if}
