<!-- A row of movies to pick from. -->
<script lang="ts">
  import { Card, Section } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import { faceOf, type Plan } from './plan.svelte';
  let { title, all, plan, wants, onpick, more = false, large = false, whole = false, alone = false, onlike }: { title: string; /** The title is said over it already. */ alone?: boolean; all: Title[]; plan: Plan; /** Who has it on their list, shown on it. */ wants?: (id: string) => string[]; /** A press says someone would like it, and picks nothing. */ onlike?: (id: string) => void; /** One is picked, not taken away again. */ onpick?: () => void; /** Several, one after another. */ more?: boolean; /** Two side by side, each with its name. */ large?: boolean; /** All in view, in place of a row. */ whole?: boolean } = $props();
</script>

<Section {title} {alone} list={whole ? 'cards' : false} size={large ? 'large' : 'normal'}>{#each all as one (one.id)}{@const by = wants?.(one.id) ?? []}<Card name={one.name} caption={large} badges={by.length ? [{ id: 'wants', label: `On the list of ${by.join(', ')}`, faces: by.map(faceOf) }] : []} corners={{ 'top-left': ['wants'] }} art={one.tall ?? undefined} picked={onlike ? undefined : plan.titles.length ? plan.titles.some(({ id }) => id === one.id) : undefined} onclick={() => { if (onlike) return onlike(one.id); plan.shows(one, more); if (plan.titles.some(({ id }) => id === one.id)) onpick?.(); }} />{/each}</Section>
