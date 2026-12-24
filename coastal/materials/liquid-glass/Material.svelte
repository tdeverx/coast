<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { SurfaceOptions, GlassSurfaceHandle } from './vendor';
  import { easedOptions } from './eased-options.svelte';
  import { useLink } from '../linked.svelte';
  import { connecting } from './connect.svelte';
  import { movableSurface } from './drag';
  import { pressableMaterial } from './press-surface';
  import { useMaterialScene } from './scene-context';
  import { provideMaterialGroup, provideSurface, useFallbackAppearance, useMaterialGroup } from './surface-context';
  import { sameSurfaceOptions } from './surface-options';

  type Optics = Pick<SurfaceOptions, 'appearance' | 'material' | 'tint' | 'radius' | 'smoothing' | 'labelsInGlass' | 'bleed' | 'floating' | 'adaptive' | 'specular'>;
  type SurfaceAttributes = HTMLAttributes<HTMLElement> & { href?: string; type?: string; form?: string; disabled?: boolean };
  type Props = Omit<SurfaceAttributes, 'children' | 'draggable'> & Optics & {
    options?: SurfaceOptions;
    as?: 'div' | 'section' | 'article' | 'span' | 'button' | 'a';
    href?: string;
    type?: 'button' | 'reset' | 'submit';
    disabled?: boolean;
    press?: boolean;
    /** A centered stage that bounds the upstream demo's optional drag. */
    dragWithin?: HTMLElement | null;
    dragInset?: number;
    /** One with the nearest glass of its group, or on its own, or held between the two, from 0 to 1. Left out, it cannot connect. */
    connected?: boolean | number;
    /** It has just flowed into its neighbour. */
    onjoin?: () => void;
    children?: Snippet;
    element?: HTMLElement;
    /** Svelte equivalent of upstream's custom rendered element. Attach the supplied ref to its DOM node. */
    render?: Snippet<[SurfaceAttributes, (node: HTMLElement) => () => void, Snippet | undefined]>;
  };

  let {
    options, as = 'div', href, type, disabled, press, dragWithin, dragInset = 12, connected, onjoin, children,
    appearance, material, tint, radius, smoothing, labelsInGlass, bleed, floating, adaptive, specular,
    element = $bindable(), render, ...attributes
  }: Props = $props();
  const effective: SurfaceOptions = $derived({
    body: true, overhang: undefined, overhangY: undefined, lensHeight: undefined,
    appearance, material, tint, radius, smoothing, labelsInGlass, bleed, floating, adaptive, specular,
    ...options,
  });
  const interactive = $derived(press ?? (as === 'button' || as === 'a' || attributes.role === 'button' || typeof attributes.onclick === 'function'));
  const scene = useMaterialScene();
  const link = useLink();
  const shown = easedOptions(() => effective, () => element, link);
  const group = useMaterialGroup();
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
    'data-lg-flex': interactive && !dragWithin ? '' : undefined,
    'data-coast-liquid-material': '',
    'data-movable': dragWithin ? '' : undefined,
    onpointerdown: interactive && !dragWithin ? (event) => {
      attributes.onpointerdown?.(event);
      actionPress?.down(event);
    } : attributes.onpointerdown,
  });
  const connect = connecting(() => connected ?? false, link, () => scene?.(), () => onjoin?.());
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
    const initial = untrack(() => effective);
    const handle = group ? group.addSurface(element, initial) : owner!.addSurface(element, initial);
    prepared = group ? undefined : { handle, options: initial };
    surface = handle;
    return () => {
      handle.remove();
      surface = undefined;
    };
  });

  $effect(() => {
    const handle = surface;
    const next = shown();
    if (!handle || (prepared?.handle === handle && sameSurfaceOptions(prepared.options, next))) return;
    handle.update(next);
    prepared = { handle, options: next };
  });

  $effect(() => {
    const look = fallback?.();
    const node = element;
    const own = effective;
    if (!node || !look || own.body === false) return;
    node.setAttribute('data-lg-fallback', '');
    node.setAttribute('data-lg-appearance', own.appearance ?? look);
    return () => {
      node.removeAttribute('data-lg-fallback');
      // Once the glass is there the mark is its own: without it, text never changes with what is behind it.
      if (!node.hasAttribute('data-lg-surface')) node.removeAttribute('data-lg-appearance');
    };
  });

  $effect(() => {
    const stage = dragWithin;
    if (stage && element) return movableSurface(element, stage, link, dragInset);
  });

  $effect(() => {
    const owner = scene?.();
    if (!owner || !element || !interactive || disabled || dragWithin) return;
    const action = pressableMaterial(element, owner);
    actionPress = action;
    return () => {
      action.destroy();
      actionPress = undefined;
    };
  });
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
  [data-lg-piece] { position: relative; display: flex; flex: none; }

  :global([data-coast-liquid-material][data-movable]) {
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  :global([data-coast-liquid-material][data-movable][data-dragging]) {
    cursor: grabbing;
  }
</style>
