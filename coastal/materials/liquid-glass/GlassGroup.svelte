<script lang="ts">
  // Shape composition adapted from upstream GlassGroup (MIT; see vendor/LICENSE).
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { resolveRadii, type GlassSurfaceHandle, type Radii, type Rgba, type Shape, type SurfaceOptions } from './vendor';
  import { parseColor } from './vendor/core/color';
  import { useLink } from '../linked.svelte';
  import { easedOptions } from './eased-options.svelte';
  import { computedRadii } from './vendor/scene/surface';
  import { sameShapes } from './vendor/motion/shape';
  import { anyMelts } from './vendor/core/melt';
  import { RESERVE_AFTER_MS } from './vendor/scene/reserve';
  import { useMaterialScene, useRunning } from './scene-context';
  import { ANY_MATERIAL, CLEAR_SHEET } from './plain';
  import type { Made } from '../materials';
  import { groupRect, joinedTo, morphScale, provideMaterialGroup, provideSurface, readied, shapeWithin, thread } from './surface-context';
  import { resized } from '../resized';

  /** How much further a piece on its way stays attached than two that only stand close. */
  const REACH = 12 / 7.33;

  type GroupLook = Pick<SurfaceOptions, 'material' | 'tint' | 'appearance' | 'floating' | 'labelsInGlass' | 'liftable' | 'adaptive'>;
  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & GroupLook & {
    /** With `plain` nothing flows together: each member draws the body it says, in its own place. */
    options?: Made;
    /** What its members are while none of them touch, when the page can draw that. It looks the same, so the glass takes over only while something flows. */
    apart?: Made;
    spacing?: number;
    /** Off, those that come close overlap and stay what they are. */
    flows?: boolean;
    children: Snippet;
    element?: HTMLDivElement;
  };

  let {
    options, apart, spacing = 7.33, flows = true, children, element = $bindable(),
    material, tint, appearance, floating, labelsInGlass = false, liftable, adaptive, ...attrs
  }: Props = $props();
  const appearanceOptions = $derived({ material, tint, appearance, floating, labelsInGlass, liftable, adaptive, keepsTone: undefined, ...options });
  const shown = easedOptions(() => appearanceOptions, () => element, useLink());
  const readScene = useMaterialScene(), running = useRunning();
  /** Whether any of them touch now, and whether the glass that draws that is on the screen. */
  let near = $state(false), there = $state(false), flowing = $state(0);
  const flat = $derived(!!options?.plain || (!!apart?.plain && !near && !flowing));
  type Member = {
    options: SurfaceOptions;
    layers: Map<string, readonly Shape[]>;
    size: GlassSurfaceHandle['size'];
    style?: CSSStyleDeclaration;
    radii?: Radii;
    radiiKey?: string;
  };
  const members = new Map<HTMLElement, Member>();
  function sizeOf(node: HTMLElement, member: Member) {
    const width = node.offsetWidth, height = node.offsetHeight;
    if (width !== member.size.width || height !== member.size.height) {
      member.size = { width, height };
      member.radii = undefined;
    }
    return member.size;
  }

  function radiiOf(node: HTMLElement, member: Member) {
    const size = sizeOf(node, member);
    if (member.options.radius !== undefined) return member.radii ??= resolveRadii(member.options.radius, size);
    const style = member.style ??= getComputedStyle(node);
    const key = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].join('|');
    if (!member.radii || key !== member.radiiKey) {
      member.radiiKey = key;
      member.radii = computedRadii(style, size.width, size.height);
    }
    return member.radii;
  }
  let parent = $state.raw<GlassSurfaceHandle>();
  let fallback = $state(false);
  let serial = 0;
  /** How far its members reach past it, to the sides and up and down. Each for itself: one far below it would otherwise make its picture as wide as it is high. */
  let across = 0, along = 0;
  let dirty = true;

  const touch = () => {
    dirty = true;
    readScene?.()?.requestFrame();
  };
  const readOptions = (): SurfaceOptions => {
    const own = untrack(shown);
    const first = <K extends 'material' | 'appearance' | 'specular'>(key: K) => {
      for (const { options } of members.values()) {
        if (options[key] !== undefined && options[key] !== null) return options[key];
      }
      return undefined;
    };
    let overhang = own.overhang ?? 0;
    let overhangY = own.overhangY ?? 0;
    let lensHeight = own.lensHeight ?? 0;
    for (const { options } of members.values()) {
      overhang = Math.max(overhang, options.overhang ?? 0);
      overhangY = Math.max(overhangY, options.overhangY ?? options.overhang ?? 0);
      lensHeight = Math.max(lensHeight, options.lensHeight ?? 0);
    }
    return {
      ...own,
      material: own.material ?? first('material'),
      // A member's own tint stays on that member, see below.
      tint: own.tint ?? null,
      appearance: own.appearance ?? first('appearance'),
      specular: own.specular ?? first('specular'),
      overhang: Math.max(overhang + 2, across),
      overhangY: Math.max(overhangY + 2, along),
      lensHeight,
      // Room for its shadow on the way to another look comes on top of that for what stands outside it, and goes once it is there. Always said, or the glass keeps the last one and cuts off what grows later.
      bleed: own.bleed === undefined ? undefined : own.bleed + Math.max(overhang + 2, across, overhangY + 2, along),
      body: false,
    };
  };
  provideSurface(() => parent);
  provideMaterialGroup({
    get plain() { return options?.plain ?? (flat || !there ? apart?.plain : undefined); },
    get flat() { return flat; },
    touch,
    // Called from the control's own effect, which must not hear of the count it changes.
    flowing() { untrack(() => { flowing += 1; }); return () => { flowing -= 1; }; },
    addSurface(node, initial = {}) {
      const member: Member = { options: initial, layers: new Map(), size: { width: 0, height: 0 } };
      members.set(node, member);
      node.setAttribute('data-lg-member', '');
      touch();
      const id = -(++serial);
      const handle: GlassSurfaceHandle = {
        id, element: node,
        get size() { return sizeOf(node, member); },
        get radii() { return radiiOf(node, member); },
        get smoothing() { return parent?.smoothing ?? 1; },
        get tone() { return parent?.tone ?? member.options.appearance ?? 'dark'; },
        onTone(listener) { return parent?.onTone(listener) ?? (() => {}); },
        setShapes(shapes, layer = 'default') { member.layers.set(layer, shapes); touch(); },
        update(next) { member.options = { ...member.options, ...next }; member.radii = undefined; touch(); },
        // A piece of the kit says so in its markup, and stays one of the group when it turns into something that is no glass.
        remove() { members.delete(node); if (!node.hasAttribute('data-coast-liquid-material')) node.removeAttribute('data-lg-member'); touch(); },
      };
      return handle;
    },
  });

  /** How far one of them flows. A piece that can connect pulls a longer thread, which thins until it snaps. Its neighbours answer in kind. */
  function mergeOf(node: HTMLElement, connects: boolean) {
    const reach = flows ? Math.max(0, spacing) * (24 / 7.33) : 0, piece = node.closest<HTMLElement>('[data-lg-piece]');
    return connects ? reach * (piece ? (morphScale.get(piece) ?? 1) * thread(joinedTo.get(piece) ?? 0) : REACH) : reach;
  }
  const connecting = (host: HTMLElement) => !!host.querySelector('[data-lg-piece]');
  const unseen = (box: { width: number; height: number }, wide: number) => !box.width || !box.height || box.width <= wide * 0.001;
  /** The same for those the page draws. */
  function touches(host: HTMLElement) {
    const connects = connecting(host), bodies = [];
    for (const node of host.querySelectorAll<HTMLElement>('[data-lg-member]')) {
      if (node.closest('[data-lg-group]') !== host || node.hasAttribute('data-lg-hidden')) continue;
      const rect = groupRect(node, host);
      if (!unseen(rect, node.offsetWidth)) bodies.push({ rect, merge: mergeOf(node, connects) });
    }
    return { bodies, melts: anyMelts(bodies) };
  }

  $effect(() => {
    const scene = readScene?.();
    if (!scene || !element || !flat || !apart || options?.plain) return;
    const host = element, still = resized(touch, host);
    const stop = scene.animate(() => {
      if (!dirty && !scene.layoutChanged) return false;
      dirty = false;
      const { bodies, melts } = touches(host);
      if (melts || (bodies.length && !readied.has(scene))) { readied.add(scene); near = true; }
      return false;
    }, { movesLayout: false });
    touch();
    return () => { still(); stop(); };
  });

  $effect(() => {
    const scene = readScene?.();
    if (!scene || !element) return;
    const host = element;
    if (flat) {
      if ((!running() && !apart) || host.parentElement?.closest(ANY_MATERIAL)) return;
      // Held ready, as the lens of a bar of choices is: it draws nothing, and the renderer stays.
      const sheet = scene.addSurface(host, apart ? { ...CLEAR_SHEET, lensHeight: 1 } : CLEAR_SHEET);
      parent = sheet;
      return () => { sheet.remove(); parent = undefined; };
    }
    const handle = scene.addSurface(host, untrack(readOptions));
    parent = handle;
    let previous: readonly Shape[] = [];
    const still = resized(touch, host);
    const heard = scene.onAway((away) => { fallback = away; });
    // Heard before the screen shows it, so the page takes its bodies away with the picture that has the glass.
    const came = new MutationObserver(() => { there = host.hasAttribute('data-lg-entered'); touch(); });
    came.observe(host, { attributeFilter: ['data-lg-entered'] });
    let rest: ReturnType<typeof setTimeout> | undefined;
    const stop = scene.animate(() => {
      if (!dirty && !scene.layoutChanged) return false;
      const changed = dirty;
      dirty = false;
      const ownOptions = readOptions();
      const connects = connecting(host);
      const shapes: Shape[] = [];
      let wide = 0, high = 0;
      const tints = [...members.values()].map(({ options: { tint } }) => (tint ? parseColor(tint) : null));
      // Where two flow together the tint runs out. Without one of its own a member takes the colour at no strength, so it does not turn grey on the way.
      const plain = tints.find((tint) => tint);
      const none: Rgba | null = plain ? [plain[0], plain[1], plain[2], 0] : null;
      let at = 0;
      for (const [node, member] of members) {
        const own = tints[at++] ?? none;
        if (!node.isConnected || node.hasAttribute('data-lg-hidden')) continue;
        const box = groupRect(node, host);
        const merge = mergeOf(node, connects);
        const size = sizeOf(node, member);
        if (unseen(box, size.width)) continue;
        const local = [...member.layers.values()].flat();
        const body = !node.hasAttribute('data-lg-group-shaped');
        if (member.options.body !== false && body && !local.some((s) => s.role === 'body')) {
          const radii = radiiOf(node, member);
          local.unshift({
            role: 'body', rect: { x: 0, y: 0, ...size }, radii,
            lift: 0, magnify: 1, alpha: 1, merge: 0, tint: null, light: 0,
          });
        }
        if (!body) {
          const grow = Math.max(box.width, box.height) / 3;
          wide = Math.max(wide, -box.x + grow, box.x + box.width - host.offsetWidth + grow);
          high = Math.max(high, -box.y + grow, box.y + box.height - host.offsetHeight + grow);
        }
        for (const shape of local) {
          const placed = shapeWithin(shape, box, size), { rect } = placed;
          wide = Math.max(wide, -rect.x, rect.x + rect.width - host.offsetWidth);
          high = Math.max(high, -rect.y, rect.y + rect.height - host.offsetHeight);
          shapes.push({
            ...placed, stretchLabels: false,
            tint: body && shape.role === 'body' ? shape.tint ?? own : shape.tint,
            taperMerge: flows && connects && body && shape.role === 'body',
            merge: body && shape.role === 'body' ? merge : shape.merge,
          });
        }
      }
      const far = (reach: number) => Math.ceil((reach + 4) / 32) * 32;
      const grew = far(wide) > across || far(high) > along;
      if (grew) { across = Math.max(across, far(wide)); along = Math.max(along, far(high)); }
      if (changed || grew) handle.update(grew ? readOptions() : ownOptions);
      if (!sameShapes(previous, shapes)) {
        previous = shapes;
        handle.setShapes(shapes, 'members');
        clearTimeout(rest); rest = undefined;
      }
      // Everything stands clear again, and has for a moment: the page draws it from here on.
      if (anyMelts(shapes.filter(({ role }) => role === 'body'))) { clearTimeout(rest); rest = undefined; }
      else if (untrack(() => near && there)) rest ??= setTimeout(() => { near = false; }, RESERVE_AFTER_MS);
      return false;
    }, { movesLayout: false });
    return () => {
      heard();
      still();
      stop();
      came.disconnect();
      clearTimeout(rest);
      handle.remove();
      there = false;
    };
  });

  $effect(() => {
    void shown();
    void [spacing, flows];
    touch();
  });
</script>

<div {...attrs} bind:this={element} data-lg-group data-coast-group-fallback={fallback ? '' : undefined}>
  {@render children()}
</div>

<style>
  [data-coast-group-fallback] :global([data-lg-member]) {
    background: var(--fill-shade);
  }
</style>
