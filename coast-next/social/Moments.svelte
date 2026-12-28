<!-- What is new since you were last here, one at a time, each for as long as a glance. Once you have had them all it is over. -->
<script lang="ts">
  import { Hero } from '../../coastal';
  import Acts from './Acts.svelte';
  import type { Post } from './feed';
  import type { Does } from './ideas';
  import { featured, type Told } from './told.svelte';
  let { told, does, covered, posts, full = false }: { told: Told; does: Does; covered: boolean; posts: Post[]; full?: boolean } = $props();
  const all = $derived(posts.map(featured));
</script>

<Hero {full} {covered} titles={all}>{#snippet actions({ id })}{@const post = posts.find((one) => one.id === id)}{#if post}<Acts {post} {does} {told} />{/if}{/snippet}</Hero>
