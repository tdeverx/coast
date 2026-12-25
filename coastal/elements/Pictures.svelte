<!-- A few pictures in one place, one shown at a time. The next comes up while the last goes. It fills what it is in. -->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  let { all, shown }: {
    all: { id: string; art?: string }[];
    /** The id of the one to show. Nothing shows for one without a picture. */
    shown?: string;
  } = $props();
  const { fade } = useMotion();
</script>

{#each all as { id, art } (id)}{#if art}<img src={art} alt="" {@attach fade(() => id === shown, 'refocus')} />{/if}{/each}

<style>
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; visibility: hidden; }
</style>
