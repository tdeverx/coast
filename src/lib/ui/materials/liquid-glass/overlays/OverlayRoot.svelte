<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { provideOverlay, readOverlay, type FocusOnOpen, type GlassDialogProps, type OverlayState } from './state';
  type Props = GlassDialogProps & { presentation?: 'stack' | 'side' };

  let { open, defaultOpen = false, onOpenChange, role = 'dialog', dismissible = true, presentation, children }: Props = $props();
  const id = $props.id();
  const parent = readOverlay();
  let local = $state(untrack(() => defaultOpen));
  let trigger = $state.raw<HTMLElement | null>(null);
  let panel = $state.raw<HTMLElement | null>(null);
  let focus = $state<FocusOnOpen>('panel');
  let point = $state<{ x: number; y: number } | null>(null);
  let activeChild = $state.raw<OverlayState>();
  let dismissing = $state(false);
  let swapped = $state(false);
  let titleId = $state<string>();
  let descriptionId = $state<string>();
  const context: OverlayState = {
    id,
    get open() { return open ?? local; },
    get dismissible() { return dismissible; },
    get dialogRole() { return role; },
    get trigger() { return trigger; },
    get panel() { return panel; },
    get focus() { return focus; },
    get point() { return point; },
    parent,
    get presentation() { return presentation; },
    get activeChild() { return activeChild; },
    get dismissing() { return dismissing; },
    get swapped() { return swapped; },
    get titleId() { return titleId; },
    get descriptionId() { return descriptionId; },
    setLabel(kind, id) {
      if (kind === 'title') titleId = id;
      else descriptionId = id;
      return () => {
        if (kind === 'title' && titleId === id) titleId = undefined;
        if (kind === 'description' && descriptionId === id) descriptionId = undefined;
      };
    },
    dismissChildren() {
      dismissing = true;
      activeChild?.dismissChildren();
    },
    setChild(child) {
      if (activeChild === child) return;
      swapped = Boolean(activeChild?.open && child);
      if (activeChild?.open) activeChild.setOpen(false);
      activeChild = child;
    },
    setTrigger(node) { trigger = node; },
    setPanel(node) { panel = node; },
    setOpen(next, location, at) {
      if (next) {
        dismissing = false;
        focus = location === 'trigger' ? 'panel' : location ?? 'panel';
        point = at ?? null;
        if (presentation) parent?.setChild(context);
      } else {
        activeChild?.setOpen(false);
        activeChild = undefined;
        if (location === 'trigger') {
          trigger?.focus({ preventScroll: true });
          if (presentation) void tick().then(() => trigger?.focus({ preventScroll: true }));
        }
      }
      if (context.open === next) return;
      if (open === undefined) local = next;
      onOpenChange?.(next);
    },
    closeAll() {
      if (presentation && parent) parent.closeAll();
      else {
        context.dismissChildren();
        context.setOpen(false, 'trigger');
      }
    },
  };
  provideOverlay(context);
</script>

{@render children?.()}
