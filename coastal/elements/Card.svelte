<!--
  The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge.
  Under a pointer or the keyboard it lifts, and what you can do with it comes up.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useOpener } from '../layout/menus.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import Button from './Button.svelte';
  import { corners as all, placed, type CardBadge, type Corner, type Corners } from './card';
  import type { IconName } from './Icon.svelte';
  import Media from './Media.svelte';
  import Options from './Options.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { name, art, shape = 'poster', caption = false, line, badges = [], corners = {}, action, menu, href, onclick }: {
    /** Always said by a screen reader. Shown under the picture with `caption`, or in place of a picture that is missing. */
    name: string;
    art?: string;
    /** A circle is for a person. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** The name under the picture, for a picture that does not say it itself. */
    caption?: boolean;
    /** One line under the name, like which episode. Only with `caption`. */
    line?: string;
    /** Everything there is to say about it now. See `elements/card.ts`. */
    badges?: CardBadge[];
    /** Which of those stand where. This is what a person sets, once for all cards of a kind. */
    corners?: Corners;
    /** The one thing to do with it right here, in the middle. A finger finds it in the menu. */
    action?: { icon: IconName; label: string; onclick: () => void };
    /** `Cell`s, behind a button in the corner, a right click or a long press. */
    menu?: Snippet;
    href?: string;
    onclick?: (event: MouseEvent) => void;
  } = $props();
  const { focus, share } = useMotion();
  const live = $derived(!!href || !!onclick || !!action || !!menu);
  const whole = useWhole(() => live), answer = useAnswer(() => live, () => false);
  let more = $state<HTMLElement>();
  const opener = useOpener(() => ({ label: name, menu, element: more?.querySelector('button') ?? undefined }));

  // Each corner opens what is behind its badge.
  const spots = $state<Partial<Record<Corner, HTMLElement>>>({});
  const doors = Object.fromEntries(all.map((where) => [where, useOpener(() => ({ label: shown[where]?.label ?? name, menu: shown[where]?.menu, element: spots[where]?.querySelector<HTMLElement>('button:not([inert] *)') ?? undefined }))])) as Record<Corner, ReturnType<typeof useOpener>>;

  // Pointed at, or the keyboard is on something in it.
  let over = $state(false), at = $state(false), held = $state(false);
  /** What someone pointed at stays up while its badge is open. A finger did not point, so nothing comes up for it. */
  const show = (where: Corner) => { held = over || at; doors[where].toggle(); };
  const used = $derived(live && (over || at || opener.open || (held && all.some((where) => doors[where].open))));
  const attend: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    const past = pointed(node, (is) => { over = is; });
    node.addEventListener('focusin', (event) => { at = (event.target as Element).matches(':focus-visible'); }, { signal });
    // The browser also says this while a badge that has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', (event) => { if (!node.contains(event.relatedTarget as Node | null)) queueMicrotask(() => { if (!signal.aborted && !node.contains(document.activeElement)) at = false; }); }, { signal });
    return () => { past(); stop.abort(); };
  };
  // Its controls are glass, so they only exist while they can be seen: made out of sight, then they come into focus.
  let made = $state(false), here = $state(false);
  $effect(() => { if (used) made = true; });
  $effect(() => { here = made && used; });
  const gone = () => { if (!used) made = false; };

  let near = $state(false);
  const watch: Attachment<HTMLElement> = (node) => nearScreen(node, (is) => { near = is; });
  const shown = $derived(placed(badges, corners));
  const says = $derived([name, caption && line, ...Object.values(shown).map(({ label }) => label)].filter(Boolean).join(', '));

  /** Two badges beside each other that do not fit: those with an icon that says enough drop their words. */
  let tight = $state<Record<'top' | 'bottom', boolean>>({ top: false, bottom: false });
  const fits = (side: 'top' | 'bottom', pair: (CardBadge | undefined)[]): Attachment<HTMLElement> | undefined => {
    if (!pair.every(Boolean) || !pair.some((badge) => badge!.bare === 'tight')) return;
    return (node) => {
      const parts = [...node.children] as HTMLElement[];
      let whole = 0;
      const stop = resized(() => {
        const room = node.clientWidth, wide = parts.reduce((sum, part) => sum + part.offsetWidth, parseFloat(getComputedStyle(node).columnGap));
        if (!tight[side]) whole = wide;
        tight[side] = whole > room;
      }, node, ...parts);
      return () => { stop(); tight[side] = false; };
    };
  };
</script>

{#snippet badge(it: CardBadge, close: boolean, where: Corner)}
  {@const press = it.menu ? () => show(where) : it.onclick}
  {#if it.faces?.length}
    {@const many = it.faces.length > 2}
    <Surface material="clear" shape="round" size="small" nest="tight" fit label={press && it.label} hint={it.label} tells={{ opens: it.menu ? 'menu' : undefined, open: it.menu ? doors[where].open : undefined }} onclick={press}>
      <span class="faces">{#each it.faces.slice(0, many ? 1 : 2) as face (face.name)}<span class="one"><Media size="control" shape="circle" art={face.art} name={face.name} /></span>{/each}</span>
      {#if many}<span class="count"><Text role="small" counts>+{it.faces.length - 1}</Text></span>{/if}
    </Surface>
  {:else}
    <Button size="small" material="clear" icon={it.icon} label={it.label} bare={!!it.icon && (it.bare === true || (it.bare === 'tight' && close))} pressed={it.on} tone={it.tone} lit={it.lit} colour={it.colour} opens={it.menu ? 'menu' : undefined} open={it.menu ? doors[where].open : undefined} onclick={press} />
  {/if}
{/snippet}

{#snippet corner(where: Corner, close: boolean)}<Swap id={shown[where]?.id} what={shown[where]}>{#snippet children(it)}{@render badge(it, close, where)}{/snippet}</Swap>{/snippet}

{#snippet picture()}
  <div class="picture" data-shape={shape} {@attach whole} {@attach attend} {@attach watch}>
    <Media {art} {name} {shape} />
    {#if !art && shape !== 'circle'}<span class="missing"><Text role={caption ? 'title' : 'body'}>{caption ? [...name][0] : name}</Text></span>{/if}
    {#if href}<a class="open" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint data-answer={Math.max(answer.steps, Number(used))} {@attach answer.watch} aria-label={says} {href} {onclick} draggable="false"></a>
    {:else if onclick}<button class="open" type="button" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint data-answer={Math.max(answer.steps, Number(used))} {@attach answer.watch} aria-label={says} {onclick}></button>{/if}
    {#if near || at}
      <div class="top" {@attach fits('top', [shown['top-left'], shown['top-right']])}>
        <div class="corner" bind:this={spots['top-left']}>{@render corner('top-left', tight.top)}</div>
        <div class="corner aside" bind:this={spots['top-right']} {@attach share('--aside', () => here && !!menu, 'carry')}>{@render corner('top-right', tight.top)}</div>
      </div>
      <div class="bottom" {@attach fits('bottom', [shown['bottom-left'], shown['bottom-right']])}>
        <div class="corner" bind:this={spots['bottom-left']}>{@render corner('bottom-left', tight.bottom)}</div>
        <div class="corner" bind:this={spots['bottom-right']}>{@render corner('bottom-right', tight.bottom)}</div>
      </div>
    {/if}
    {#if made}
      <div class="controls" inert={!here} {@attach focus(() => here, 'carry', { gone })}>
        {#if action}<div class="middle"><Button bare size="large" material="clear" icon={action.icon} label={action.label} onclick={action.onclick} /></div>{/if}
        {#if menu}<div class="more" bind:this={more}><Button bare size="small" material="clear" icon="more" label={`More for ${name}`} opens="menu" open={opener.open} onclick={() => opener.toggle()} /></div>{/if}
      </div>
    {/if}
  </div>
{/snippet}

<div class="card">
  {#if menu}<Options label={name} {menu}>{@render picture()}</Options>{:else}{@render picture()}{/if}
  {#if caption}<div class="words" class:round={shape === 'circle'}><Text as="p" lines={1}>{name}</Text>{#if line}<Text as="p" role="small" quiet lines={1}>{line}</Text>{/if}</div>{/if}
</div>

<style>
  .card { display: grid; gap: var(--space-nest); width: max-content; pointer-events: auto; }
  .picture { --in: var(--space-nest); position: relative; width: max-content; }
  /* Where the round edge is as far away as a side is elsewhere. */
  .picture[data-shape='circle'] { --in: calc(100% * 0.146); }
  .open { --corner: var(--radius); --side: var(--size-card); position: absolute; inset: 0; padding: 0; border: 0; cursor: pointer; }
  [data-shape='circle'] > .open { border-radius: var(--radius-round); }
  .missing { position: absolute; inset: 0; display: grid; place-content: center; padding: var(--space-gap) 0; text-align: center; overflow-wrap: anywhere; }
  .top, .bottom, .controls { position: absolute; pointer-events: none; }
  .top, .bottom { left: var(--in); right: var(--in); display: flex; justify-content: space-between; gap: var(--space-tight); }
  .top { top: var(--in); }
  .bottom { bottom: var(--in); align-items: end; }
  .corner { flex: none; }
  /* What is only said is not in the way of what is under it. */
  .corner :global(.coastal-surface:not([data-press])) { pointer-events: none; }
  /* Makes room for the button that comes up beside it. */
  .aside { --aside: 0; translate: calc(var(--aside) * -1 * (var(--size-control) - var(--space-nest))); }
  .controls { inset: 0; opacity: 0; visibility: hidden; }
  .middle { position: absolute; inset: 0; display: grid; place-content: center; }
  .more { position: absolute; top: var(--in); right: var(--in); }
  .faces { display: flex; }
  .one + .one { margin-inline-start: calc(-1 * var(--space-nest)); }
  .count { margin-inline-end: var(--space-tight); }
  /* As wide as the picture, however long the name is. */
  .words { width: 0; min-width: 100%; }
  .round { text-align: center; }
</style>
