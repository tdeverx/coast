<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { SurfaceOptions, GlassSurfaceHandle } from './vendor';
  import type { Made } from '../materials';
  import { easedOptions } from './eased-options.svelte';
  import { useLink } from '../linked.svelte';
  import { connecting } from './connect.svelte';
  import { pressableMaterial } from './press-surface';
  import { useMaterialScene, useRunning } from './scene-context';
  import { provideMaterialGroup, provideSurface, useFallbackAppearance, useMaterialGroup } from './surface-context';
  import { sameSurfaceOptions } from './surface-options';
  import { behind, inkStyle, plainStyle, sizedShadow } from './plain';
  import { seenAs } from './seen';
  import { fitted } from '../fitted';

  type Optics = Pick<SurfaceOptions, 'appearance' | 'material' | 'tint' | 'radius' | 'smoothing' | 'labelsInGlass' | 'bleed' | 'floating' | 'adaptive' | 'specular'>;
  type SurfaceAttributes = HTMLAttributes<HTMLElement> & { href?: string; type?: string; form?: string; disabled?: boolean };
  type Props = Omit<SurfaceAttributes, 'children' | 'draggable'> & Optics & {
    /** With `plain` it is no glass: the page draws its body, and the renderer never hears of it. */
    options?: Made;
    as?: 'div' | 'section' | 'article' | 'span' | 'button' | 'a';
    href?: string;
    type?: 'button' | 'reset' | 'submit';
    disabled?: boolean;
    press?: boolean;
    /** Bounces by what sets it in motion, also while it does not answer a hand itself. What answers a hand does, and so does all that can split or join. */
    moves?: boolean;
    /** One with the nearest glass of its group, or on its own, or held between the two, from 0 to 1. Left out, it cannot connect. */
    connected?: boolean | number;
    /** The glass it comes out of and flows back into, when that is not the nearest. */
    from?: HTMLElement;
    /** It has just flowed into its neighbour. */
    onjoin?: () => void;
    children?: Snippet;
    element?: HTMLElement;
    /** Svelte equivalent of upstream's custom rendered element. Attach the supplied ref to its DOM node. */
    render?: Snippet<[SurfaceAttributes, (node: HTMLElement) => () => void, Snippet | undefined]>;
  };

  let {
    options, as = 'div', href, type, disabled, press, moves, connected, from, onjoin, children,
    appearance, material, tint, radius, smoothing, labelsInGlass, bleed, floating, adaptive, specular,
    element = $bindable(), render, ...attributes
  }: Props = $props();
  const effective: SurfaceOptions = $derived({
    body: true, overhang: undefined, overhangY: undefined, lensHeight: undefined, keepsTone: undefined,
    appearance, material, tint, radius, smoothing, labelsInGlass, bleed, floating, adaptive, specular,
    ...options,
  });
  const interactive = $derived(press ?? (as === 'button' || as === 'a' || attributes.role === 'button' || typeof attributes.onclick === 'function'));
  const answers = $derived(interactive && !disabled);
  const scene = useMaterialScene();
  const link = useLink();
  const shown = easedOptions(() => effective, () => element, link);
  const group = useMaterialGroup();
  // In a group the finish is the group's, and only the tint is its own.
  const plain = $derived(group ? group.plain && { ...group.plain, here: options?.plain?.here ?? 1 } : options?.plain), flat = $derived(group ? group.flat : !!plain);
  const running = useRunning();
  const travels = $derived(moves ?? !!group);
  // What stands in it is glass of its own, like a button in a pill. It lies on the group and does not flow into it.
  provideMaterialGroup(undefined);
  const fallback = useFallbackAppearance();
  let surface = $state.raw<GlassSurfaceHandle>();
  provideSurface(() => surface);
  let prepared: { handle: GlassSurfaceHandle; options: SurfaceOptions } | undefined;
  let actionPress: ReturnType<typeof pressableMaterial> | undefined;
  const markup: SurfaceAttributes = $derived({
    ...attributes,
    href,
    type: as === 'button' ? type ?? 'button' : type,
    disabled: as === 'button' ? disabled : undefined,
    'data-lg-flex': interactive ? '' : undefined,
    'data-lg-moves': travels ? '' : undefined,
    'data-coast-liquid-material': '',
    ...(plain && { 'data-plain': behind(plain) }), ...(group && { 'data-lg-member': '' }),
    onpointerdown: interactive ? (event) => {
      attributes.onpointerdown?.(event);
      actionPress?.down(event);
    } : attributes.onpointerdown,
  });
  const connect = connecting(() => connected ?? false, link, () => scene?.(), () => onjoin?.(), () => from);
  // Held, it counts as where it is being taken, so whatever it flows into is still found.
  let stood = false;
  const joined = $derived(typeof connected === 'number' ? !stood : (stood = !!connected));
  const attach = (node: HTMLElement) => {
    element = node;
    return () => { if (element === node) element = undefined; };
  };

  $effect(() => {
    const owner = scene?.();
    if ((!owner && !group) || !element) return;
    if (flat) {
      group?.touch();
      // The page draws it. The renderer has to know of it only for the glass that stands over it.
      if (!owner || !running()) return;
      const node = element, handle = owner.addSurface(node, untrack(() => seenAs(plain!, node)));
      surface = handle;
      return () => { handle.remove(); surface = undefined; };
    }
    const initial = untrack(() => effective);
    const handle = group ? group.addSurface(element, initial) : owner!.addSurface(element, initial);
    prepared = group ? undefined : { handle, options: initial };
    surface = handle;
    return () => {
      handle.remove();
      surface = undefined;
    };
  });

  // Glass in glass: the outer one may get lower as it splits or merges, and this goes along.
  $effect(() => { if (element && !group) return fitted(element); });
  $effect(() => { if (flat && element) return sizedShadow(element); });
  $effect(() => { if (flat && surface && element) surface.update(seenAs(plain!, element)); });

  $effect(() => {
    const handle = surface;
    const next = shown();
    if (!handle || flat || (prepared?.handle === handle && sameSurfaceOptions(prepared.options, next))) return;
    handle.update(next);
    prepared = { handle, options: next };
  });

  $effect(() => {
    const look = fallback?.();
    const node = element;
    const own = effective;
    if (!node || !look || flat || own.body === false) return;
    node.setAttribute('data-lg-fallback', '');
    node.setAttribute('data-lg-appearance', own.appearance ?? look);
    return () => {
      node.removeAttribute('data-lg-fallback');
      // Once the glass is there the mark is its own: without it, text never changes with what is behind it.
      if (!node.hasAttribute('data-lg-surface')) node.removeAttribute('data-lg-appearance');
    };
  });

  $effect.pre(() => {
    const node = element, now = plain, ink = options?.ink, least = (now ?? options?.plain ?? options)?.least;
    if (node) { plainStyle(node, now, least); inkStyle(node, ink); }
  });

  $effect(() => {
    const owner = scene?.();
    if (!owner || !element || !(travels || answers)) return;
    const action = pressableMaterial(element, owner, () => untrack(() => answers));
    actionPress = action;
    return () => {
      action.destroy();
      actionPress = undefined;
    };
  });
  $effect(() => { if (!answers) actionPress?.settle(); });
</script>

{#snippet piece()}
  {#if render}
    {@render render(markup, attach, children)}
  {:else}
    <svelte:element this={as} {...markup} bind:this={element}>
      {@render children?.()}
    </svelte:element>
  {/if}
{/snippet}

{#if connected === undefined}
  {@render piece()}
{:else}
  <div data-lg-piece data-connected={joined} inert={joined} {@attach connect}>{@render piece()}</div>
{/if}

<style>
  /* Something with an ink of its own, like what deletes, keeps that. */
  :global(:where([data-inked])) { --ink: var(--inked); --highlight: var(--inked-high); --fill-quiet: color-mix(in srgb, var(--ink) calc(2 * var(--opacity-hover)), transparent); --fill-ahead: color-mix(in srgb, var(--ink) calc(3 * var(--opacity-hover)), transparent); }
  :global([data-inked][data-inked][data-inked]) { color: var(--ink); }

  /* Only for the body itself: handed down, everything in it would be looked at anew while it scrolls, comes or goes. */
  @property --plain-part { syntax: '*'; inherits: false; }
  @property --plain-mask { syntax: '*'; inherits: false; }
  @property --plain-mask-at { syntax: '*'; inherits: false; }
  /* A body that is no glass. It lies under what is inside, not round it: what blurs behind itself hides that from everything in it. */
  :global([data-plain]), :global([data-plain-bar]) { isolation: isolate; }
  :global([data-plain])::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    corner-shape: inherit;
    background-color: var(--plain-body);
    box-shadow: var(--plain-light, none);
    --plain-part: inherit;
    opacity: calc(var(--plain-here, 1) * var(--plain-part, 1));
    --plain-mask: inherit;
    --plain-mask-at: inherit;
    mask: var(--plain-mask, none);
    mask-position: var(--plain-mask-at, 0 0);
    mask-composite: intersect;
    pointer-events: none;
  }
  :global([data-plain='blur'])::before { -webkit-backdrop-filter: var(--plain-behind); backdrop-filter: var(--plain-behind); }

  /* A bar that is no glass and what travels in it, see `plainShapes`. */
  :global([data-plain-shape]) { position: absolute; z-index: -1; border-radius: var(--radius-round); pointer-events: none; }

  :global([data-plain-pane]) { position: absolute; inset: 0; pointer-events: none; }
  /* What comes up over the thumb of a switch or a slider. */
  :global([data-plain-lift]) { --plain-part: 0; position: absolute; inset: 0; border-radius: var(--radius-round); pointer-events: none; }

  [data-lg-piece] { position: relative; display: flex; flex: none; }
</style>
