<!-- Your friends side by side. A press brings someone along, and a tick stands on whoever comes. A concept. -->
<script lang="ts">
  import { Avatar, Icon, Text } from '../../coastal';
  import { faceOf, friends, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
</script>

<div class="people">{#each friends as { name } (name)}{@const comes = plan.who.includes(name)}
  <div class="one" class:comes><span class="face"><Avatar {...faceOf(name)} size="fill" label={comes ? `${name} comes` : `Ask ${name}`} onclick={() => plan.brings(name)} />{#if comes}<span class="tick" data-tone="success"><Icon name="checkCircle" /></span>{/if}</span><Text role="small" quiet={!comes} lines={1}>{name}</Text></div>
{/each}</div>

<style>
  .people { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-gap) var(--space-nest); }
  .one { display: grid; justify-items: center; gap: var(--space-tight); }
  .face { position: relative; width: calc(var(--size-control) + var(--space-gap)); aspect-ratio: 1; }
  .face > :global(.avatar) { transition: opacity var(--motion); opacity: var(--opacity-rest); }
  .comes .face > :global(.avatar) { opacity: 1; }
  .tick { position: absolute; inset: auto 0 0 auto; display: grid; color: var(--success); filter: drop-shadow(0 0 var(--space-tight) var(--canvas)); pointer-events: none; }
</style>
