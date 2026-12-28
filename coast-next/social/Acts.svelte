<!-- What you can do with what someone told: answer it, feel something about it, keep what it is about. -->
<script lang="ts">
  import { Button, Cell, reactions } from '../../coastal';
  import type { Post } from './feed';
  import type { Does } from './ideas';
  import type { Told } from './told.svelte';
  let { post, does, told }: { post: Post; does: Does; told: Told } = $props();
  const many = $derived(told.many(post)), answers = $derived(told.answers(post).length), felt = $derived(told.felt(post));
</script>

{#snippet signs()}<Cell only label="How that feels">{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} pressed={felt === sign} passed={!!felt && felt !== sign} onclick={() => told.feel(post, sign)} />{/each}</Cell>{/snippet}
<Button material="clear" icon="chat" label={answers ? `${answers} ${answers === 1 ? 'answer' : 'answers'}` : 'Answer'} onclick={() => does.talk(post)} />
<Button material="none" icon={felt ? undefined : 'smile'} sign={felt || undefined} label={many ? String(many) : 'React'} menu={signs} />
<Button bare material="none" icon="bookmark" label="Keep for later" pressed={does.kept(post.title.id)} onclick={() => does.keep(post.title.id)} />
<Button bare material="none" icon="info" label={`About ${post.title.name}`} onclick={() => does.open(post.title.id)} />
