<!-- What is new since you were last here, one at a time, each for as long as a glance. Once you have had them all it is over. -->
<script lang="ts">
  import { Button, Hero, type Featured } from '../../coastal';
  import Acts from './Acts.svelte';
  import type { Title } from '../search/brain/library';
  import { you, type Post } from './feed';
  import type { Does } from './ideas';
  import { featured, type Told } from './told.svelte';
  import { wideOf } from './pool';
  let { told, does, covered, posts, full = false, asks }: { told: Told; does: Does; covered: boolean; posts: Post[]; full?: boolean; /** What you have just seen and said nothing about yet. It comes first, and asks. */ asks?: Title } = $props();
  const all = $derived<Featured[]>([...(asks ? [{ id: 'asks', name: 'What did you think?', face: you, art: asks.large ?? wideOf(asks), tint: asks.tint ?? undefined, facts: [asks.name, 'You finished episode 3', 'Just now'] }] : []), ...posts.map(featured)]);
</script>

<Hero {full} {covered} titles={all}>{#snippet actions({ id })}{#if id === 'asks' && asks}<Button material="clear" icon="chat" label="Say something" onclick={() => does.say(asks)} /><Button bare material="none" icon="skip" label="Next episode" onclick={() => does.play(asks)} />{/if}{@const post = posts.find((one) => one.id === id)}{#if post}<Acts {post} {does} {told} />{/if}{/snippet}</Hero>
