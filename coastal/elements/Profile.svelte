<!-- Someone at the top of what is about them: their picture, their name and how they are. The name leads to the whole of their profile. The same one wherever that page stands. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Swap from '../materials/Swap.svelte';
  import Avatar from './Avatar.svelte';
  import Link from './Link.svelte';
  import Text from './Text.svelte';
  let { name, art, status, pinned, line = status?.label, href }: {
    name: string;
    art?: string;
    /** How they are, as a dot on the picture. */
    status?: ComponentProps<typeof Avatar>['status'];
    /** Kept at the top, as a pin on the other side of it. */
    pinned?: boolean;
    /** Under the name. How they are, unless there is something better to say, like when they were last here. */
    line?: string;
    /** Where their whole profile is. */
    href?: string;
  } = $props();
</script>

<div class="profile" data-arrives>
  <span class="picture"><Avatar {name} {art} {status} {pinned} /></span>
  <div class="words"><h2>{#if href}<Link role="title" label={name} {href} />{:else}<Text role="title" lines={1}>{name}</Text>{/if}</h2><Swap what={line}>{#snippet children(line)}<Text role="small" quiet lines={1}>{line}</Text>{/snippet}</Swap></div>
</div>

<style>
  .profile { display: flex; align-items: center; gap: var(--space-gap); min-width: 0; }
  /* As high as a row, so it is the larger one next to the pictures in the rows under it. */
  .picture { flex: none; --outer-height: var(--height-row); }
  .words { flex: 1; display: grid; gap: var(--space-tight); min-width: 0; }
  h2 { display: grid; justify-items: start; margin: 0; font: inherit; min-width: 0; }
</style>
