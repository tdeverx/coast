<!-- The feed as evenings, each a row: the day as a large number with artwork in it, what they had words for large, the rest as covers. -->
<script lang="ts">
  import { Card, Empty, Lazy, Rank, Section } from '../../coastal';
  import Did from './Did.svelte';
  import { and, dayOf, faces, wordsOf, type Post } from './feed';
  import type { Does } from './ideas';
  import { wideOf } from './pool';
  import type { Told } from './told.svelte';
  let { told, does, from = 0, many }: { /** This many days and no more. */ many?: number; told: Told; does: Does; /** How many days are told in another way already. */ from?: number } = $props();
  const days = $derived(told.days.slice(from, many && from + many));
</script>

{#snippet one(post: Post)}
  {#if post.says}{@const words = wordsOf(post)}<Card name={post.title.name} shape="wide" art={wideOf(post.title)} caption line={`${and(post.who)}: ${words ? `“${words}”` : post.did.toLowerCase()}`} badges={[{ id: 'who', faces: faces(...post.who), label: and(post.who) }, ...(post.stars ? [{ id: 'stars', icon: 'star' as const, on: true, label: String(post.stars) }] : [])]} corners={{ 'top-left': ['who'], 'top-right': ['stars'] }} onclick={() => does.talk(post)} />
  {:else}<Did {post} {does} />{/if}
{/snippet}
{#if days.length}
  <Lazy label="What friends did" gap="section" items={days} key={({ days }) => String(days)} kind={() => 'day'}>{#snippet children({ days, all })}
    {@const { place, label, month } = dayOf(days)}
    <Section title={label} steps>{#each all as post, i (post.id)}{#if i}{@render one(post)}{:else}<Rank {place} label={month} art={wideOf(post.title)}>{@render one(post)}</Rank>{/if}{/each}</Section>
  {/snippet}</Lazy>
{:else}<Section title="Nothing here" list><Empty icon="friends" title="Nothing like that this week" /></Section>{/if}
