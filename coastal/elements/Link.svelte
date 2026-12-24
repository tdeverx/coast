<!-- Words that lead somewhere, on their own or as a title, with a quiet arrow behind them. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Shimmer from '../materials/Shimmer.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  let { label, href, icon, role = 'body', away = false, onclick }: {
    label: string;
    href: string;
    icon?: IconName;
    role?: 'title' | 'body' | 'small';
    /** That is outside the app, and the arrow says so. */
    away?: boolean;
    onclick?: (event: MouseEvent) => void;
  } = $props();
  const size = $derived(role === 'small' ? 'small' : 'normal');
  const answer = useAnswer(() => true, () => false);
</script>

<a {href} {onclick} data-ink={inkOf(answer.steps)} {@attach answer.watch}><Shimmer><span class="words" data-size={size}>{#if icon}<Icon name={icon} {size} />{/if}<Text {role}>{label}</Text><Icon name={away ? 'external' : 'right'} {size} /></span></Shimmer></a>

<style>
  a { display: inline-block; max-width: 100%; border-radius: var(--radius-round); color: inherit; text-decoration: none; pointer-events: auto; }
  .words { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  [data-size='small'] { gap: var(--space-tight); }
</style>
