<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { useMaterialScene } from '../scene-context';
  import { actionPress } from '../compositions/action-press';
  import { requireOverlay, type ButtonProps, type Content as ContentType } from './state';
  import Content from './Content.svelte';
  type ItemRole = 'menuitem' | 'menuitemcheckbox' | 'menuitemradio' | 'option';
  type NativeProps = Omit<ButtonProps, 'children' | 'role' | 'onSelect'> & { role?: ItemRole };
  type Props = NativeProps & {
    element?: HTMLButtonElement; children?: Snippet; render?: Snippet<[NativeProps, Snippet]>;
    onSelect?: (event: Event) => void; closeOnSelect?: boolean; icon?: ContentType; subtitle?: ContentType;
    destructive?: boolean; detail?: ContentType; checked?: boolean; current?: boolean;
    tint?: string | null; label?: string; selected?: boolean; trailing?: 'chevron' | 'check';
  };
  let { element = $bindable(), onSelect, closeOnSelect = true, disabled = false, icon, subtitle, destructive = false,
    detail, role = 'menuitem', checked, current = false, tint, label, selected, trailing, children, render,
    style, onclick, onkeydown, ...rest }: Props = $props();
  const overlay = requireOverlay();
  const scene = useMaterialScene() ?? (() => undefined);
  const id = $props.id();
  let marker = $state<HTMLSpanElement>();
  const press = (node: HTMLButtonElement) => actionPress(node, scene, 'row');
  $effect(() => {
    if (!render) return;
    const key = rest.id ?? id;
    let live = true, release: (() => void) | undefined;
    void tick().then(() => {
      if (!live || !marker) return;
      const root = marker.getRootNode();
      if (!(root instanceof Document || root instanceof ShadowRoot)) return;
      const node = root.getElementById(key);
      if (node instanceof HTMLElement) release = actionPress(node, scene, 'row').destroy;
    });
    return () => { live = false; release?.(); };
  });
  const native: NativeProps = $derived({
    ...rest, id: rest.id ?? id, role, tabindex: -1,
    'aria-disabled': disabled || undefined,
    'aria-checked': role === 'menuitemcheckbox' || role === 'menuitemradio' ? Boolean(checked) : undefined,
    'aria-selected': role === 'option' ? Boolean(selected) : undefined,
    'aria-current': current ? 'page' : undefined,
    'data-label': label,
    'data-lg-label': label,
    'data-lg-menu-item': '',
    'data-lg-menu-current': current ? '' : undefined,
    'data-lg-menu-destructive': destructive ? '' : undefined,
    'data-lg-tint': tint ?? undefined,
    'data-lg-select-option': role === 'option' ? '' : undefined,
    style: (tint ? `--lg-row-tint:${tint};` : '') + (style ?? ''),
    onclick(event) {
      if (disabled) { event.preventDefault(); return; }
      onclick?.(event);
      if (event.defaultPrevented) return;
      const selected = new Event('select', { cancelable: true });
      onSelect?.(selected);
      if (!selected.defaultPrevented && closeOnSelect) overlay.closeAll();
    },
    onkeydown(event) {
      if (disabled) return;
      onkeydown?.(event);
      if (!event.defaultPrevented && render && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.currentTarget.click();
      }
    },
  });
</script>

{#snippet face()}
  {#if icon}<span data-lg-menu-icon aria-hidden="true"><Content value={icon} /></span>{/if}
  <span data-lg-menu-label>
    {#if role === 'option'}<span data-lg-select-option-title>{@render children?.()}</span>{:else}{@render children?.()}{/if}
    {#if subtitle}<span data-lg-menu-subtitle><Content value={subtitle} /></span>{/if}
  </span>
  {#if detail}<span data-lg-menu-detail aria-hidden="true"><Content value={detail} /></span>{/if}
  {#if role === 'menuitemcheckbox' || role === 'menuitemradio'}
    <svg viewBox="0 0 24 24" aria-hidden="true" data-lg-menu-check>{#if checked}<path d="M5 14L8.5 17.5L19 6.5" />{/if}</svg>
  {/if}
  {#if trailing === 'chevron'}
    <svg viewBox="0 0 24 24" aria-hidden="true" data-lg-menu-chevron><path d="M9 6L15 12L9 18" /></svg>
  {:else if trailing === 'check'}
    <svg viewBox="0 0 16 16" aria-hidden="true" data-lg-select-check><path d="m3 8 3.2 3.2L13 4.4"/></svg>
  {/if}
{/snippet}

{#if render}
  <span bind:this={marker} hidden></span>
  {@render render(native, face)}
{:else}
  <button {...native} type="button" bind:this={element} use:press>{@render face()}</button>
{/if}

<style>
  button { appearance: none; width: 100%; border: none; background: none; font: inherit; text-align: start; }
  button[aria-current='page']:not(:global([data-lg-menu-active])) { background: color-mix(in srgb,currentColor 8%,transparent); }
  button:global([data-lg-menu-active]) { background: var(--lg-row-tint, color-mix(in srgb,currentColor 8%,transparent)); }
</style>
