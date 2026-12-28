<!-- The feed as pictures from edge to edge, one for each thing someone told. Their words are the large ones on it, and what you can do stands under them. -->
<script lang="ts">
  import { Hero, Lazy } from '../../coastal';
  import Acts from './Acts.svelte';
  import type { Post } from './feed';
  import type { Does } from './ideas';
  import { featured, type Told } from './told.svelte';
  let { told, does, covered, posts }: { told: Told; does: Does; covered: boolean; posts: Post[] } = $props();
</script>

<Lazy label="What friends say" gap="section" items={posts} key={({ id }) => id} kind={() => 'post'}>{#snippet children(post)}
  <Hero place="across" {covered} titles={[featured(post)]} onopen={() => does.talk(post)}>{#snippet actions()}<Acts {post} {does} {told} />{/snippet}</Hero>
{/snippet}</Lazy>
