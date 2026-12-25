<!--
  What is on right now, each as a drop of glass with whoever is on it: two people on the same thing are one drop.
  The one you look at sinks towards your own drop, which stands under it. It flows into that one when you join, and pulls away from it when you leave.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Avatar from '../elements/Avatar.svelte';
  import Heads from '../elements/Heads.svelte';
  import Icon from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import type { On } from './data';
  let { things, you, at = $bindable(0), inside, label, onjoin, onleave }: {
    /** What is on, whoever can be joined first. */
    things: On[];
    /** You, as the drop that joins and leaves. */
    you: On['faces'][number];
    /** Which of them you look at, counted from 0. Your drop stands under it. */
    at?: number;
    /** The `id` of the one you are in. */
    inside?: string;
    /** For a screen reader. */
    label: string;
    /** Your drop has flowed into this one. */
    onjoin?: (id: string) => void;
    /** You pressed the one you are in. */
    onleave?: (id: string) => void;
  } = $props();
  const { follow } = useMotion();
  /** On its way in: it flows first, and is in once it is out of sight. */
  let going = $state<string>();
  const drops = $state<(HTMLElement | undefined)[]>([]);
  let mine = $state<HTMLElement>(), x = $state(0), row: HTMLElement;
  /** While you are in one, your drop is in there, whatever else you look at. */
  const under = $derived(Math.max(0, inside || going ? things.findIndex(({ id }) => id === (inside ?? going)) : Math.min(at, things.length - 1)));
  const one = $derived(things[under]);
  /** How low each one hangs, in halves of a drop. The one that counts is the lowest, so yours is nearest to it and flows into that one. by hand: quarters for the others, so no two next to each other hang the same. */
  const low = (i: number) => (under === i ? 1 : i % 2 ? 1 / 4 : 3 / 4);
  const place = () => {
    const drop = drops[under];
    if (!drop || !mine || !row) return;
    x = Math.min(row.clientWidth - mine.offsetWidth, Math.max(0, drop.offsetLeft + (drop.offsetWidth - mine.offsetWidth) / 2));
  };
  const measure: Attachment<HTMLElement> = (node) => { row = node; return resized(place, node, ...drops.filter((drop) => !!drop), ...(mine ? [mine] : [])); };
  $effect(() => { void under; place(); });
  $effect(() => { if (going && inside === going) going = undefined; });
  const press = (i: number) => { const thing = things[i]!; if (inside === thing.id) onleave?.(thing.id); else if (!inside && !going) at = i; };
  const join = () => { if (one?.can && !inside) going = one.id; };
  const names = (faces: On['faces']) => faces.map(({ name }) => name).join(', ');
</script>

<span class="around" role="group" aria-label={label}>
  <Group down gap="nest">
    <span class="on" {@attach measure}>
      {#each things as thing, i (thing.id)}{@const here = inside === thing.id}
        <span class="lies" {@attach follow('--low', () => low(i), 'push', '')}><Surface material="glass" shape="round" nest fit bind:element={drops[i]} pressed={!inside && !going && under === i} label={here ? `Leave ${thing.name}` : `${thing.name}, ${names(thing.faces)}`} onclick={() => press(i)}>
          <span class="drop" data-ends><Swap fit id={here ? 'in' : 'out'} what={{ faces: here ? [you, ...thing.faces] : thing.faces }}>{#snippet children({ faces })}<Heads {faces} />{/snippet}</Swap>{#if thing.icon}<Icon name={thing.icon} size="small" />{/if}</span>
        </Surface></span>
      {/each}
    </span>
    <span class="mine" bind:this={mine} {@attach follow('--x', () => x, 'push')}>
      <Surface material="glass" shape="round" nest fit tinted={one?.can ? 'success' : undefined} disabled={!one?.can} connected={!!inside || !!going} label={one?.can ? `Join ${one.name}` : `You, ${you.status?.label ?? 'here'}`} onjoin={() => { if (going) onjoin?.(going); }} onclick={join}>
        <span class="drop" data-ends><Avatar {...you} /><Swap fit id={one?.can ? 'join' : 'you'} what={{ can: !!one?.can }}>{#snippet children({ can })}{#if can}<Text>Join</Text>{/if}{/snippet}</Swap></span>
      </Surface>
    </span>
  </Group>
</span>

<style>
  /* It starts a little higher, where nothing hangs right under the sentence, so your drop ends where the widget does. */
  .around { position: absolute; inset: calc(-1 * var(--space-nest)) 0 0; display: grid; align-content: start; }
  /* Far enough apart that they are drops of their own: only what joins flows. Not a line of them: they lie about like drops do, with room below for the one that hangs lowest. */
  .on { display: flex; align-items: flex-start; gap: var(--space-gap); min-width: 0; padding-block-end: calc(var(--size-control) / 2); }
  .lies { --low: 0; display: block; flex: none; translate: 0 calc(var(--low) * var(--size-control) / 2); }
  .mine { --x: 0px; display: block; width: max-content; translate: var(--x); }
  .drop { display: flex; align-items: center; gap: var(--space-nest); }
</style>
