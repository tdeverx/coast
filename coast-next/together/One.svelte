<!-- One thing, as the card it is everywhere, with whoever it is about in its corner. What someone said about it stands on its wide picture, and a press opens those words. With `spoken` the words are the chat's message, in the foot of its picture. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Bubble, type Card } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { useCore } from '../core/core.svelte';
  import * as pool from '../row-styles/pool';
  import { YOU, and, faceOf, facesOf, type Did, type Said, type Thing } from './data';
  import { useCompany } from './state.svelte';
  let { one, line = one.line, who = [], stars, large = false, wide = false, side = false, spoken = false }: { one: Thing | Did; line?: string; /** Whose it is, where the page doesn't say. */ who?: string[]; stars?: number; large?: boolean; wide?: boolean; /** As a line. */ side?: boolean; /** What they said stands on it as the message it is everywhere, in place of a line of words. */ spoken?: boolean } = $props();
  const core = useCore(), company = useCompany();
  /** Something someone said: it stands on the wide picture, and a press opens those words. */
  const says = $derived('key' in one);
  /** A review or something sent is answered. A comment opens all that was said about the thing. */
  const open = () => { if (says && ('review' in one || (one as Said).to)) company.answerTo(one as Said); else if (says) company.comment(one); else if (one.title) core.open(one.title.id); else core.openWork(one.work!.kind, one.work!.id); };
  const badges = $derived([...(who.length ? [{ id: 'who', faces: facesOf(who), label: and(who) }] : []), ...(stars ? [{ id: 'stars', icon: 'star' as const, on: true, label: String(stars) }] : [])]);
  const more = $derived<Partial<ComponentProps<typeof Card>>>({ ...(spoken && says && (one as Said).says && { nest: said }), ...(side && { place: 'side' as const }), ...(badges.length && { badges, corners: { 'top-left': ['who'], 'top-right': ['stars'] } }) });
</script>

{#snippet said()}<Bubble line={company.line(one as Said)} you={faceOf(YOU)} onclick={open} />{/snippet}

{#if one.title}<Title title={pool.card(one.title, line)} kind={one.title.kind === 'show' ? 'series' : 'film'} {large} wide={wide || (says && !side)} caption={!large} {more} onopen={open} />
{:else}{@const work = one.work!}<Title title={{ id: one.id, name: work.name, line, tall: work.art, wide: work.wide ?? work.art, facts: {} }} kind={work.kind} {large} caption={!large} {more} onopen={open} />{/if}
