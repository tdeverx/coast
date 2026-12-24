<script lang="ts">
  import Button from './ButtonRenderer.svelte';
  import ContentShimmer from './ContentShimmer.svelte';
  import Label from '../Label.svelte';
  import FieldChoiceCopy from './FieldChoiceCopy.svelte';
  import { getContext, untrack, type Snippet } from 'svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import { liquidGlass } from './glass.ts';
  import type { GlassVariant } from '#lib/ui/materials/presets.js';
  import { createMenuController } from './menu.svelte.ts';
  import { notifyAction } from '#lib/ui/action-feedback.svelte.js';
  import { useMenuPreview } from '#lib/ui/controls/menu-preview.js';
  import { useClient } from '#lib/ui/client-context.js';
  const { preview } = useClient();

  type StrictButtonContent =
    | { text: string; icon?: IconName; label?: never }
    | { text?: never; icon: IconName; label: string };
  type ButtonProps = {
    actionSize?: 'badge' | 'small' | 'regular' | 'large'; finish?: 'glass' | 'clear';
    segmentOption?: { index: number; item: number; copy: number; clone: boolean; selected: boolean; indicator: boolean; current: boolean };
    fieldGroup?:{reaction?:boolean;rating?:boolean;ratingValue?:number;previewHover?:boolean;onpointermove?:(event:PointerEvent)=>void;onfocus?:(event:FocusEvent)=>void;onblur?:()=>void;onkeydown?:(event:KeyboardEvent)=>void};
    menuDetail?: string; fieldMenuRow?: boolean; compactFieldMenu?: boolean; ownedButton?: boolean; iconShape?: 'circle' | 'pill'; static?: boolean; feedback?: 'hover' | 'none'; busy?: boolean; busyColor?: string; shimmer?: boolean; shimmerArtwork?: string[]; glyph?: boolean; popup?: 'dialog' | 'menu'; expanded?: boolean; controls?: string; describedBy?: string; actionActive?: boolean; disclosureMotion?: 'turn';

    children?: Snippet; text?: string; icon?: IconName; id?:string;
    onclick?: (event: MouseEvent) => void;
    primaryAction?: () => void;
    emphasis?: 'standard' | 'subtle'; size?: 'standard' | 'hero' | 'segment' | 'icon'; fallback?: boolean;
    disabled?: boolean; type?: 'button' | 'submit'; form?: string; label?: string; title?: string;
    pressed?: boolean; compact?: boolean;
 trigger?: Snippet; hideTrigger?: boolean;
    align?: 'start' | 'end'; upward?: boolean; triggerClass?: string; onopen?: () => void; onclose?: () => void;
    panel?: boolean; disabledReason?: string; danger?: boolean; branch?: boolean;
    submenuIcon?: IconName; openOnHover?: boolean;
    checked?: boolean; showCheckmark?: boolean; selection?: 'checkbox' | 'radio'; keepOpen?: boolean;
    material?: GlassVariant; class?: string; iconSize?: number;
  } & (
    | { menu: true; item?: false; href?: never }
    | { menu?: false; item: true; href?: string }
    | { menu?: false; item?: false; href?: string }
  ) & (
    | { contentSpec?: never }
    | { contentSpec: StrictButtonContent; children?: never; text?: never; icon?: never; label?: never; trigger?: never; glyph?: never; menu?: false }
  );
  let {
    actionSize, finish, segmentOption, fieldGroup, menuDetail, fieldMenuRow, compactFieldMenu, ownedButton, iconShape, static: staticMode = false, feedback, busy, busyColor, shimmer, shimmerArtwork, glyph, popup, expanded, controls, describedBy, actionActive, disclosureMotion, contentSpec, children, text: legacyText, icon: legacyIcon, id: suppliedId, href, onclick, primaryAction, emphasis = 'standard', size = 'standard', fallback = false, disabled = false,
    type = 'button', form, label: legacyLabel, title, pressed, compact = false,
    menu = false, item = false, trigger, hideTrigger = false,
    align = 'end', upward = false, triggerClass, onopen, onclose, panel = false,
    disabledReason, danger = false, branch = false, submenuIcon = 'right', openOnHover, checked, showCheckmark = true,
    selection = 'checkbox', keepOpen = false, material, class: className = '', iconSize,
  }: ButtonProps = $props();
  const strictContent = $derived.by(() => {
    if (!contentSpec) return undefined;
    const hasText = !!contentSpec.text?.trim();
    if (!hasText && (!contentSpec.icon || !contentSpec.label?.trim()))
      throw Error('Button requires text or a named icon');
    return contentSpec;
  });
  const text = $derived(strictContent?.text ?? legacyText);
  const icon = $derived(strictContent?.icon ?? legacyIcon);
  const label = $derived(strictContent?.label ?? legacyLabel);
  const id = $props.id();
  let root = $state<HTMLDivElement>(null!), triggerNode = $state<HTMLButtonElement>(null!), surface = $state<HTMLDivElement>(null!);
  const fixture = preview ? useMenuPreview() : undefined;
  const insideMenu = !!getContext('coast-context-menu');
  const inlinePreview = untrack(() => menu && !insideMenu && !!label && (fixture?.claimInline(label) ?? false));
  // Mode is structural, fixed for the lifetime of this control. Values/callbacks remain live.
  const controller = untrack(() => menu ? createMenuController({
    root: () => root, triggerNode: () => triggerNode, surface: () => surface,
    inlinePreview, disabled: () => disabled || !!busy, align: () => align, upward: () => upward, openOnHover: () => openOnHover,
    onopen: () => onopen?.(), onclose: () => onclose?.(),
  }) : null);
  function presentInline(node: HTMLElement) {
    return inlinePreview ? fixture?.mountInline(node) : undefined;
  }
  export function openAt(position: { x: number; y: number }) { controller?.openAt(position); }
  export function focusFirst(last = false) { return controller?.focusFirst(last); }
  const nested = $derived(controller?.nested ?? false);
  const row = $derived(item || nested || triggerClass?.split(' ').includes('menu-row'));
  const iconOnly = $derived(glyph ?? (!text && (menu || (!!icon && !children))));
  const target = $derived.by(() => {
    if (row) return undefined;
    if (actionSize === 'large' && !iconOnly) throw Error('Large Button requires an icon');
    return actionSize ?? (compact ? 'small' : 'regular');
  });
  const actionFinish = $derived(finish ?? (compact || emphasis === 'subtle' || size === 'icon' || (menu && !material) ? 'clear' : 'glass'));
  const usesMaterial = $derived(!row && actionFinish === 'glass');
  const controlMaterial: GlassVariant = 'clear';
  const visualFeedback = $derived(feedback ?? (staticMode ? 'none' : 'hover'));
  const controlClass = $derived([row ? 'menu-row' : iconOnly ? 'icon-button' : 'button', triggerClass, className].filter(Boolean).join(' '));
  const role = $derived(fieldGroup && insideMenu ? (fieldGroup.rating ? 'menuitemradio' : pressed === undefined ? 'menuitem' : 'menuitemcheckbox') : item || (menu && nested)
    ? (checked === undefined ? 'menuitem' : selection === 'radio' ? 'menuitemradio' : 'menuitemcheckbox')
    : undefined);
  function surfaceMaterial(node: HTMLElement, options: {enabled: boolean; variant: GlassVariant; blur: boolean}) {
    let action: ReturnType<typeof liquidGlass> | undefined;
    let applied = '';
    const update = (next: typeof options) => {
      const key = `${next.enabled}/${next.variant}/${next.blur}`;
      if (key === applied) return;
      applied = key;
      action?.destroy?.();
      action = next.enabled ? liquidGlass(node, {variant: next.variant, renderer: next.blur ? 'css' : 'auto'}) : undefined;
    };
    update(options);
    return {update, destroy() {action?.destroy?.();}};
  }
  let hoverSweep = $state(false);
  const toggleSweep = $derived(ownedButton && (pressed === true || actionActive) && !disabled && !staticMode);
  const transientSweep = $derived(ownedButton && (fieldGroup?.rating ? fieldGroup.previewHover : hoverSweep) && !disabled && visualFeedback !== 'none');
  const labelSweep = $derived(ownedButton || busy || shimmer !== undefined ? {
    active: !!(busy || shimmer || toggleSweep || transientSweep),
    colour: busy || shimmer ? (busyColor || 'var(--white)') : danger ? 'var(--danger)' : 'var(--white)',
    artwork: shimmerArtwork
  } : undefined);
  function watchShimmerHover(node: HTMLElement) {
    if (!ownedButton) return;
    const fixture = node.closest('[data-button-preview]');
    let pointer = false;
    const sync = () => { hoverSweep = pointer || fixture?.getAttribute('data-button-preview') === 'pin-hover'; };
    const enter = (event: PointerEvent) => { if (event.pointerType !== 'touch') { pointer = true; sync(); } };
    const leave = () => { pointer = false; sync(); };
    node.addEventListener('pointerenter', enter);
    node.addEventListener('pointerleave', leave);
    node.addEventListener('pointercancel', leave);
    const observer = fixture ? new MutationObserver(sync) : undefined;
    if (fixture) observer?.observe(fixture, {attributes:true, attributeFilter:['data-button-preview']});
    sync();
    return { destroy() {
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('pointerleave', leave);
      node.removeEventListener('pointercancel', leave);
      observer?.disconnect();
    } };
  }
  function activate(event: MouseEvent) {
    if (busy) {event.preventDefault(); return;}
    if (disabled) {event.preventDefault(); if (disabledReason && !preview) notifyAction(disabledReason); return;}
    if (controller) {
      const disclosure = nested && event.target instanceof Element && event.target.closest('[data-menu-disclosure]');
      if (primaryAction && !disclosure) {
        primaryAction();
        if (nested && !keepOpen) controller.closeAll(true);
        if (!nested && openOnHover && event.detail > 0) {
          // Touch and pen need access to a menu that a mouse can open by hovering.
          const touchLike = 'pointerType' in event
            ? event.pointerType === 'touch' || event.pointerType === 'pen'
            : controller.compact;
          if (touchLike) controller.openMenu();
        }
      } else if (controller.open && !nested) controller.close();
      else controller.openMenu(event.detail === 0);
    } else onclick?.(event);
  }
</script>

{#snippet content()}
  {#if !row && !menu && !children && text}
    <Label scale={target} spacing="button" {text} {icon} filled={pressed ?? actionActive} shimmer={labelSweep}/>
  {:else if !row && !menu && !children && icon}
    <Label scale={target} spacing="button" {icon} filled={pressed ?? actionActive} shimmer={labelSweep}/>
  {:else if menu && trigger}{@render trigger()}
  {:else if item || nested}
    <FieldChoiceCopy label={text ?? label ?? ''} {icon} body={item&&!text?children:undefined}
      detail={menuDetail} note={item && checked && showCheckmark ? 'Selected' : undefined}
      scale={target} filled={checked ?? pressed ?? actionActive} {danger} branch={branch || menu && nested}
      trailing={submenuIcon} primary={!!primaryAction}/>
  {:else}
    {#if icon || menu && !nested && !text}<Icon name={icon ?? 'more'} size={iconSize ?? (menu || item ? 20 : 18)} scale={target} filled={checked ?? pressed ?? actionActive} />{/if}
    {#if item && size !== 'icon' || menu && nested}<span class="menu-action-label">{text ?? (menu ? label : '')}{#if !menu}{@render children?.()}{/if}</span>
    {:else}{#if text && !row}
      <span class="action-copy-ink" class:with-action-icon={!!icon} data-action-copy={text}>{text}</span>{:else}{text}{/if}{#if !menu}{@render children?.()}{/if}{/if}
    {#if branch || menu && nested}<span class="menu-chevron" data-menu-disclosure={primaryAction ? true : undefined}><Icon name={submenuIcon} /></span>
    {:else if item && checked && showCheckmark}<span class="menu-chevron"><Icon name="check" /></span>{/if}
  {/if}
{/snippet}
{#snippet face()}
  {#if !row && !menu && !children && (text || icon)}{@render content()}
  {:else if labelSweep}<ContentShimmer active={labelSweep.active} colour={labelSweep.colour}
    artwork={labelSweep.artwork}>{@render content()}</ContentShimmer>
  {:else}{@render content()}{/if}
{/snippet}
{#snippet ink()}
  {#if target}<span class="button-ink">{@render face()}</span>{:else}{@render face()}{/if}
{/snippet}
{#snippet buttonContent()}
  {#if usesMaterial}<span class="glass-button-content">{@render ink()}</span>{:else}{@render ink()}{/if}
{/snippet}
{#snippet control()}
  {#if staticMode}
    <span class={controlClass} data-field-row={!!(item || nested || fieldMenuRow&&row) || undefined} data-owned-button={ownedButton || undefined} data-button-active={ownedButton && (actionActive || fieldGroup && pressed === true) || undefined} data-icon-shape={iconOnly ? iconShape : undefined} data-feedback={visualFeedback} data-action={target} data-segment-option={!!segmentOption || undefined} data-index={segmentOption?.index} data-segment-item={segmentOption?.item} data-segment-copy={segmentOption?.copy} data-segment-clone={segmentOption?.clone || undefined} data-segment-selected={segmentOption?.selected || undefined} aria-hidden={segmentOption?.clone || undefined} data-indicator={segmentOption?.indicator ? "" : undefined} data-finish={row ? undefined : actionFinish} data-glyph={!row && iconOnly || undefined} data-disclosure-motion={ownedButton && iconOnly ? disclosureMotion : undefined} class:glass={usesMaterial} data-static class:control-danger={danger} {title} role={label ? 'img' : undefined} aria-label={label}
      use:watchShimmerHover use:surfaceMaterial={{enabled:usesMaterial,variant:controlMaterial,blur:fallback}}>{@render buttonContent()}</span>
  {:else if href && !menu}<a class={controlClass} data-field-row={!!(item || nested || fieldMenuRow&&row) || undefined} data-owned-button={ownedButton || undefined} data-button-active={ownedButton && (actionActive || fieldGroup && pressed === true) || undefined} data-icon-shape={iconOnly ? iconShape : undefined} data-feedback={visualFeedback} data-action={target} data-segment-option={!!segmentOption || undefined} data-index={segmentOption?.index} data-segment-item={segmentOption?.item} data-segment-copy={segmentOption?.copy} data-segment-clone={segmentOption?.clone || undefined} data-segment-selected={segmentOption?.selected || undefined} aria-hidden={segmentOption?.clone || undefined} data-indicator={segmentOption?.indicator ? "" : undefined} data-finish={row ? undefined : actionFinish} data-glyph={!row && iconOnly || undefined} data-disclosure-motion={ownedButton && iconOnly ? disclosureMotion : undefined} class:glass={usesMaterial} class:light-material={usesMaterial && controlMaterial === 'glassLight'} class:menu-row-danger={item && danger} class:control-danger={!item && danger}
    use:watchShimmerHover use:surfaceMaterial={{enabled:usesMaterial,variant:controlMaterial,blur:fallback}}
    id={suppliedId} aria-current={segmentOption?.current ? "page" : undefined} href={disabled || busy ? undefined : href} role={role ?? (disabled || busy ? 'link' : undefined)} tabindex={disabled || busy || segmentOption?.clone ? -1 : undefined}
    aria-label={label} aria-disabled={disabled || busy || undefined} aria-busy={busy || undefined} aria-describedby={disabled && disabledReason ? `${id}-reason` : describedBy}
    {title} onclick={activate}>{@render buttonContent()}</a>
  {:else}<button {form} bind:this={triggerNode} class={controlClass} data-field-row={!!(item || nested || fieldMenuRow&&row) || undefined} data-owned-button={ownedButton || undefined} data-button-active={ownedButton && (actionActive || fieldGroup && pressed === true) || undefined} data-icon-shape={iconOnly ? iconShape : undefined} data-feedback={visualFeedback} data-action={target} data-segment-option={!!segmentOption || undefined} data-index={segmentOption?.index} data-segment-item={segmentOption?.item} data-segment-copy={segmentOption?.copy} data-segment-clone={segmentOption?.clone || undefined} data-segment-selected={segmentOption?.selected || undefined} aria-hidden={segmentOption?.clone || undefined} data-indicator={segmentOption?.indicator ? "" : undefined} data-finish={row ? undefined : actionFinish} data-glyph={!row && iconOnly || undefined} data-disclosure-motion={ownedButton && iconOnly ? disclosureMotion : undefined} class:glass={usesMaterial} class:light-material={usesMaterial && controlMaterial === 'glassLight'} class:active={pressed} class:menu-row-danger={item && danger} class:control-danger={!item && danger}
    use:watchShimmerHover use:surfaceMaterial={{enabled:usesMaterial,variant:controlMaterial,blur:fallback}}
    id={suppliedId ?? (menu ? `${id}-trigger` : undefined)} {type} tabindex={segmentOption?.clone ? -1 : undefined} hidden={hideTrigger} disabled={busy || (disabled && !(item && disabledReason))}
    {role} aria-label={label ?? (menu ? 'More options' : undefined)} aria-pressed={fieldGroup && insideMenu ? undefined : pressed} aria-checked={fieldGroup && insideMenu ? pressed : checked}
    aria-disabled={disabled || busy || undefined} aria-busy={busy || undefined} aria-describedby={disabled && disabledReason ? `${id}-reason` : describedBy}
    aria-haspopup={menu || branch ? 'menu' : popup} aria-expanded={controller?.open ?? expanded} aria-controls={menu ? `${id}-menu` : controls}
    title={title ?? (disabled ? disabledReason : undefined)} data-menu-keep-open={fieldGroup || menu || item && keepOpen ? true : undefined} data-field-group-control={fieldGroup ? "" : undefined} data-field-reaction={fieldGroup?.reaction || undefined} data-field-star={fieldGroup?.rating || undefined} data-rating-choice={fieldGroup?.ratingValue} data-field-star-hover={fieldGroup?.previewHover || undefined} data-menu-focus={fieldGroup ? "" : undefined}
    onkeydown={fieldGroup?.onkeydown ?? controller?.triggerKey} onpointerenter={controller?.hoverTrigger} onpointermove={fieldGroup?.onpointermove} onfocus={fieldGroup?.onfocus} onblur={fieldGroup?.onblur}
    onclick={activate}>{@render buttonContent()}</button>{/if}
{/snippet}
{#if controller}<div bind:this={root} use:presentInline class="context" class:external-trigger={hideTrigger} class:submenu={nested} role="presentation"
  onpointerenter={controller.cancelHoverDismiss} onpointerleave={controller.leaveHover}>
  {#if !inlinePreview}{@render control()}{/if}
  <div bind:this={surface} id={`${id}-menu`} use:surfaceMaterial={{enabled:controller.open,variant:'glassDark',blur:true}} class="menu-surface glass"
    data-menu-glass data-compact-field-menu={compactFieldMenu || fieldMenuRow || undefined} class:menu-panel={panel} class:inline-preview={inlinePreview} class:drill-hidden={controller.childHidden} role="menu" aria-label={label ?? 'More options'} popover={inlinePreview ? undefined : "manual"} tabindex="-1"
    onclick={controller.action} onkeydown={controller.menuKey} ontoggle={controller.toggle}>
    <div class="menu-content">
      {#if nested && controller.compact}<Button item keepOpen icon="left" text={`Back · ${label}`} onclick={()=>controller.close(true)} />{/if}
      {#if controller.open}{@render children?.()}{/if}
    </div>
  </div>
</div>{:else}{@render control()}{/if}
{#if disabled && disabledReason}<span id={`${id}-reason`} class="sr-only">{disabledReason}</span>{/if}

<style>
  .context {display:inline-flex;}
  .context.external-trigger {display:contents;}
  .context.submenu {display:grid;min-width:0;}
  .submenu > .menu-row {width:auto;}
  .context > button[hidden] {display:none;}
  .menu-surface {visibility:visible;pointer-events:auto;}
  .menu-surface.inline-preview { position: relative; }
  .menu-surface.drill-hidden {visibility:hidden;pointer-events:none;}
</style>
