<!-- What someone did, as the card of what it was about, with who it was in its corner and their words or what they did under it. -->
<script lang="ts">
  import { Card } from '../../coastal';
  import { and, faces, type Post } from './feed';
  import type { Does } from './ideas';
  import { tallOf, wideOf } from './pool';
  let { post, does, wide = false }: { post: Post; does: Does; wide?: boolean } = $props();
</script>

<Card name={post.title.name} shape={wide ? 'wide' : 'poster'} art={wide ? wideOf(post.title) : tallOf(post.title)} caption line={`${and(post.who)}: ${post.stars ? `${post.stars} stars` : post.did.toLowerCase()}`}
  badges={[{ id: 'who', faces: faces(...post.who), label: and(post.who) }]} corners={{ 'top-left': ['who'] }} onclick={() => does.talk(post)} />
