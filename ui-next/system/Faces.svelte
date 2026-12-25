<script lang="ts">
  import Face, { type FacePerson } from './Face.svelte';
  let { list, size = 24, max = 4 }: { list: (FacePerson & { id: string })[]; size?: number; max?: number } = $props();
</script>
<span class="faces" style:--over={`${-size * .3}px`}>
  {#each list.slice(0, max) as person (person.id)}<span data-face={person.id}><Face {person} {size} dot={false} /></span>{/each}
  {#if list.length > max}<b style:min-width={`${size}px`} style:height={`${size}px`}>+{list.length - max}</b>{/if}
</span>
<style>
  .faces { display: flex; } span + span, b { margin-left: var(--over); } .faces > span { border-radius: 50%; box-shadow: 0 0 0 2px rgb(8 10 15 / .75); }
  b { font: 750 11px/1 var(--font-sans); display: grid; place-items: center; padding-inline: 6px; border-radius: 99px; background: rgb(255 255 255 / .16); }
</style>
