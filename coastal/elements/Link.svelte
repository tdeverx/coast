<!-- Words that lead somewhere, on their own or as a title, with a quiet arrow behind them. Without `href` it opens something right here. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Shimmer from '../effects/Shimmer.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  let { label, href, icon, role = 'body', away = false, bare = false, onclick }: {
    label: string;
    /** Left out for what only does something here, with `onclick`. */
    href?: string;
    icon?: IconName;
    role?: 'title' | 'body' | 'small';
    /** That is outside the app, and the arrow says so. */
    away?: boolean;
    /** Without the arrow, for one of several short words beside each other. */
    bare?: boolean;
    onclick?: (event: MouseEvent) => void;
  } = $props();
  const size = $derived(role === 'small' ? 'small' : 'normal');
  const answer = useAnswer(() => true, () => false);
</script>

{#snippet words()}<Shimmer><span class="words" data-size={size}>{#if icon}<Icon name={icon} {size} />{/if}<Text {role}>{label}</Text>{#if !bare}<Icon name={away ? 'external' : 'right'} {size} />{/if}</span></Shimmer>{/snippet}
{#if href === undefined}<button class="link" class:bare type="button" {onclick} data-ink={inkOf(answer.steps)} {@attach answer.watch}>{@render words()}</button>
{:else}<a class="link" class:bare {href} {onclick} data-ink={inkOf(answer.steps)} {@attach answer.watch}>{@render words()}</a>{/if}

<style>
  .link { display: inline-block; max-width: 100%; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; border-radius: var(--radius-round); color: inherit; text-decoration: none; pointer-events: auto; }
  /* A bare word is thin for a finger, so it hears a press a little above and under it too. */
  .bare { position: relative; }
  .bare::after { content: ''; position: absolute; inset: calc(-1 * var(--space-tight)) 0; }
  .words { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  [data-size='small'] { gap: var(--space-tight); }
</style>
