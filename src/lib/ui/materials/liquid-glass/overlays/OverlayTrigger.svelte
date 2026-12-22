<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import type { RadiusSpec } from '../vendor';
  import GlassButton from '../controls/GlassButton.svelte';
  import { requireOverlay, readSelect, type ButtonProps, type Content as ContentType, type Finish, type SelectSize } from './state';
  import Content from './Content.svelte';

  type NativeProps = Omit<ButtonProps, 'children'>;
  type Props = ButtonProps & Finish & {
    kind: 'menu' | 'select' | 'dialog';
    radius?: RadiusSpec; placeholder?: ContentType; icon?: ContentType; size?: SelectSize; invalid?: boolean;
    labelsInGlass?: boolean; bleed?: number; pressScale?: number;
    /** Apply the supplied props and render the face snippet on an alternate native trigger. */
    render?: Snippet<[NativeProps, Snippet]>;
  };
  let { kind, radius = 'capsule', appearance, material, tint, adaptive, placeholder, icon, size = 'default',
    invalid, disabled, type = 'button', onclick, onkeydown, children, render, labelsInGlass,
    bleed, pressScale, ...rest }: Props = $props();
  const overlay = requireOverlay();
  const select = readSelect();
  let marker: HTMLSpanElement;
  const id = $derived(rest.id ?? `${overlay.id}-trigger`);
  const isDisabled = $derived(Boolean(disabled || select?.disabled));
  const isInvalid = $derived(invalid ?? select?.invalid ?? false);
  const click: NonNullable<ButtonProps['onclick']> = (event) => {
    onclick?.(event);
    if (!event.defaultPrevented) overlay.setOpen(!overlay.open, kind === 'select' ? 'selected' : kind === 'dialog' ? 'first' : 'panel');
  };
  const key: NonNullable<ButtonProps['onkeydown']> = (event) => {
    onkeydown?.(event);
    if (event.defaultPrevented || kind === 'dialog') return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      overlay.setOpen(true, kind === 'select' ? 'selected' : event.key === 'ArrowUp' ? 'last' : 'first');
    }
  };
  const attributes: NativeProps = $derived({
    ...rest, id, type, disabled: isDisabled, 'aria-haspopup': kind === 'select' ? 'listbox' : kind,
    'aria-expanded': overlay.open, 'aria-controls': overlay.open ? `${overlay.id}-popup` : undefined,
    'aria-invalid': isInvalid || undefined, 'aria-required': select?.required || undefined,
    role: kind === 'select' ? 'combobox' : rest.role, onclick: click, onkeydown: key,
    'data-lg-select-trigger': kind === 'select' ? '' : undefined,
    'data-size': kind === 'select' ? size : undefined,
    'data-placeholder': kind === 'select' && select?.value == null ? '' : undefined,
    'data-invalid': isInvalid ? '' : undefined,
  });
  $effect(() => {
    const trigger = id;
    let live = true;
    void tick().then(() => {
      if (!live || !marker) return;
      const root = marker.getRootNode();
      if (!(root instanceof Document || root instanceof ShadowRoot)) return;
      const element = root.getElementById(trigger);
      if (element instanceof HTMLElement) overlay.setTrigger(element);
    });
    return () => { live = false; overlay.setTrigger(null); };
  });
</script>

{#snippet face()}
  {#if kind === 'select'}
    <span data-lg-menu-face>
      <span data-lg-select-value>
        {#if select?.option?.icon || icon}<span data-lg-select-icon aria-hidden="true"><Content value={select?.option?.icon ?? icon} /></span>{/if}
        <span data-lg-select-text><Content value={select?.option?.label ?? select?.value ?? placeholder ?? select?.placeholder ?? 'Select'} /></span>
      </span>
      <svg data-lg-select-chevron viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </span>
  {:else}
    <span data-lg-menu-face>{@render children?.()}</span>
  {/if}
{/snippet}

<span bind:this={marker} hidden></span>
{#if render}
  {@render render(attributes, face)}
{:else}
  <GlassButton {...attributes} {radius} {appearance} {material} tint={tint ?? (isInvalid && kind === 'select' ? 'rgb(255 59 48 / .1)' : undefined)}
    {adaptive} {labelsInGlass} {bleed} {pressScale}>
    {@render face()}
  </GlassButton>
{/if}
