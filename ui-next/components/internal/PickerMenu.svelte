<script lang="ts" generics="Value extends string">
  import '#lib/settings/settings-surface.css';
  import { tick } from 'svelte';
  import FieldItem from '../FieldItem.svelte';
  import FieldResetActions from './FieldResetActions.svelte';
  import {commitFieldPointer} from './field-pointer-exit.ts';
  import Icon, { type IconName } from './Icon.svelte';
  import type { Snippet } from 'svelte';
  import './field-reveal.css';
  import PreviewValueInput, { type PreviewValueEditor } from './PickerValueInput.svelte';

  type Option = {
    id: Value;
    label: string;
    group?: string;
    icon?: IconName;
    logo?: string | null;
    thumbnail?: string | null;
    detail?: string;
    textSize?: 'small' | 'medium' | 'large';
  };
  let { renderSurface, replacedBy, busy, emptyLabel = "None", label, options, value = $bindable(), defaultValue, onchange, onopen, valueEditor, presentation = 'pinned',
    disabled = false, topLayer = false, icon, hint }: {
    label: string;
    renderSurface?: Snippet<[Snippet, boolean?]>; replacedBy?: Snippet; busy?: boolean; emptyLabel?: string;
    options: readonly Option[];
    value: Value;
    defaultValue?: Value;
    onchange?: (value: Value) => void;
    onopen?:()=>void;
    valueEditor?: PreviewValueEditor;
    presentation?: 'centered' | 'pinned';
    disabled?: boolean;
    topLayer?: boolean;
    icon?: IconName;
    hint?: string;
  } = $props();
  const id = $props.id();
  let open = $state(false);
  let closing = $state(false);
  const presented = $derived(open || closing);
  let motionRun = 0;
  let reversing: Animation[] = [];
  let layoutValue = $state<Value>();
  const layoutIndex = $derived(options.findIndex(option => option.id === (presented ? layoutValue : value)));
  function openingAnimations() {
    return panel?.getAnimations({subtree:true}).filter(animation =>
      animation instanceof CSSAnimation && /picker-(glass-reveal|choices-in)$/.test(animation.animationName)) ?? [];
  }
  function dismiss(immediate = false) {
    if (!open && !closing) return;
    if (closing && !immediate) return;
    const run = ++motionRun;
    reversing = immediate || !revealed ? [] : openingAnimations().filter(animation =>
      typeof animation.currentTime === 'number' && animation.currentTime > 0);
    closing = reversing.length > 0;
    open = false;
    if (!closing) return;
    for (const animation of reversing) animation.reverse();
    void Promise.allSettled(reversing.map(animation => animation.finished)).then(() => {
      if (run === motionRun) {
        closing = false;
        reversing = [];
      }
    });
  }
  let revealed = $state(false);
  let root: HTMLDivElement;
  let anchor: HTMLDivElement;
  let panel: HTMLDivElement;
  let trigger: HTMLDivElement;
  let menu: HTMLDivElement;
  let choices = $state<HTMLDivElement>();
  let aboveSize = $state(0);
  let belowSize = $state(0);
  let opensAbove = $state(false);
  let space = $state({ above: 0, below: 0, row: 0, height: 0, top: 0, left: 0, width: 0 });
  const pinned = $derived(presentation === 'pinned');
  const visibleAbove = $derived(pinned ? Math.min(space.above, aboveSize) : aboveSize);
  const visibleBelow = $derived(pinned ? Math.min(space.below, belowSize) : belowSize);
  const selectedIndex = $derived(options.findIndex(option => option.id === value));
  const selected = $derived(options[selectedIndex]);
  const selectionChanged = $derived(defaultValue !== undefined && value !== defaultValue);
  const valueChanged = $derived(valueEditor && valueEditor.value !== (valueEditor.defaultValue ?? ''));
  const hasVisuals = $derived(options.some(option => option.logo || option.thumbnail || option.icon));
  const earlier = $derived(options.slice(0, Math.max(0, layoutIndex)));
  const later = $derived(options.slice(layoutIndex + 1));
  const direction = $derived(space.above < space.row && space.below > space.above ? 'down'
    : space.below < space.row && space.above > space.below ? 'up' : 'both');
  const aboveChoices = $derived(direction === 'down' ? [] : direction === 'up' ? [...later, ...earlier] : earlier);
  const belowChoices = $derived(direction === 'up' ? [] : direction === 'down' ? [...later, ...earlier] : later);

  $effect(() => {
    if (!open) return;
    if (disabled) { dismiss(true); return; }
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.contains(event.target)) dismiss();
    };
    const reposition = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLElement && (!target.contains(anchor) || root.contains(target))) return;
      const bounds = anchor.getBoundingClientRect();
      if (target instanceof HTMLElement) {
        const viewport = target.getBoundingClientRect();
        if (bounds.bottom <= viewport.top || bounds.top >= viewport.bottom) {
          dismiss(true);
          return;
        }
      }
      if (pinned) fit(bounds);
      else space = { ...space, top: bounds.top, left: bounds.left, width: bounds.width };
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', reposition, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', reposition, true);
    };
  });

  $effect(() => {
    presented;
    if (panel) document.dispatchEvent(new Event('coast:select-toggle'));
    if (topLayer && panel) {
      if (presented && !panel.matches(':popover-open')) panel.showPopover();
      else if (!presented && panel.matches(':popover-open')) panel.hidePopover();
    }
    return () => document.dispatchEvent(new Event('coast:select-toggle'));
  });

  function viewport() {
    return root.closest<HTMLElement>(topLayer ? '[data-select-viewport], dialog' : '.editor');
  }

  function fit(bounds = anchor.getBoundingClientRect()) {
    const editor = viewport()?.getBoundingClientRect();
    const viewportInset = 8;
    const top = Math.max(viewportInset, editor?.top ?? 0);
    const bottom = Math.min(innerHeight - viewportInset, editor?.bottom ?? innerHeight);
    space = {
      above: Math.max(0, bounds.top - top),
      below: Math.max(0, bottom - bounds.bottom),
      row: trigger.offsetHeight,
      height: bounds.height,
      top: bounds.top,
      left: bounds.left,
      width: bounds.width,
    };
  }

  export function close() {
    dismiss();
    trigger.querySelector('button')?.focus({ preventScroll: true });
  }

  async function expand() {
    if (closing) {
      ++motionRun;
      open = true;
      closing = false;
      for (const animation of reversing) animation.reverse();
      reversing = [];
      return;
    }
    onopen?.();
    layoutValue = value;
    fit();
    aboveSize = 0;
    belowSize = 0;
    opensAbove = false;
    revealed = false;
    open = true;
    await tick();
    if (!open) return;
    // WebKit can leave focus on the scroll region after a pointer click.
    trigger.querySelector('button')?.focus({ preventScroll: true });
    if (topLayer) fit();
    const extraHeight = Math.max(0, Math.min(320, innerHeight * 0.55) - space.height);
    if (pinned && choices) {
      const gap = parseFloat(getComputedStyle(choices).marginBlockStart);
      const listSize = options.length ? Math.min(extraHeight, choices.scrollHeight + gap) : 0;
      opensAbove = topLayer && space.below < listSize && space.above > space.below;
      if (opensAbove) aboveSize = listSize;
      else belowSize = listSize;
      await tick();
      if (!open) return;
      const checkedChoice = choices.querySelector<HTMLElement>('[aria-current="true"]');
      if (checkedChoice) scrollToChoice(checkedChoice, choices);
      revealed = true;
      return;
    }
    const rowBounds = trigger.getBoundingClientRect();
    const valueBounds = valueEditor ? trigger.nextElementSibling?.getBoundingClientRect() : undefined;
    const inlineHeight = (valueBounds?.bottom ?? rowBounds.bottom) - rowBounds.top;
    const offset = rowBounds.top - menu.getBoundingClientRect().top + menu.scrollTop;
    const before = Math.max(0, Math.min(space.above, offset));
    const after = Math.min(space.below, Math.max(0, menu.scrollHeight - offset - inlineHeight));
    aboveSize = Math.min(before, Math.max(extraHeight / 2, extraHeight - after));
    belowSize = Math.min(after, extraHeight - aboveSize);
    await tick();
    if (!open) return;
    menu.scrollTop = offset - aboveSize;
    revealed = true;
  }

  function select(next: Value,pointer=false) {
    const changed=next!==value;
    if (changed) {
      value = next;
      onchange?.(next);
    }
    close();
    if(changed)commitFieldPointer(trigger,pointer);
  }

  function reset(event?:MouseEvent) {
    if (defaultValue === undefined) return;
    select(defaultValue,Boolean(event?.detail));
  }

  function resetValue() {
    valueEditor?.update(valueEditor.defaultValue ?? '');
    dismiss();
    menu.querySelector('input')?.focus({ preventScroll: true });
  }

  async function navigate(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    if (!open && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const current = (event.target as Element).closest('button');
    event.preventDefault();
    if (!open) await expand();
    if (!open) return;
    const rows = [...menu.querySelectorAll<HTMLButtonElement>('button')];
    const index = current ? rows.indexOf(current) : -1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
    const row = rows[next];
    if (!row) return;
    row.focus({ preventScroll: true });
    if (pinned && trigger.contains(row)) return;
    scrollToChoice(row, choices ?? menu);
  }

  function scrollToChoice(row: HTMLElement, scroller: HTMLElement) {
    const rowBounds = row.getBoundingClientRect();
    const listBounds = scroller.getBoundingClientRect();
    if (rowBounds.top < listBounds.top) scroller.scrollTop += rowBounds.top - listBounds.top;
    else if (rowBounds.bottom > listBounds.bottom) scroller.scrollTop += rowBounds.bottom - listBounds.bottom;
  }
  $effect(() => { if (replacedBy || disabled) dismiss(true); });
</script>

{#snippet optionRows(items: readonly Option[], precedingGroup?: string)}
  {#each items as option, index (option.id)}
    {@const detailId = option.detail && `${id}-detail-${option.id}`}
    {#if option.group && option.group !== (index ? items[index - 1].group : precedingGroup)}
      <span class="menu-label" data-field-choice>{option.group}</span>
    {/if}
    <FieldItem label={option.label} icon={option.icon} note={pinned&&option.id===value?'Selected':undefined} choice={{
      selected:option.id===value, inactive:closing, detail:option.detail,
      scale:option.textSize==='large'?'large':option.textSize==='medium'?'regular':'small',
      image:option.logo?{src:option.logo,kind:'logo'}:option.thumbnail?{src:option.thumbnail,kind:'thumbnail'}:undefined,
      alignVisuals:hasVisuals, onselect:event=>select(option.id,event.detail>0), onkeydown:navigate
    }}/>
  {/each}
{/snippet}

<div class="select-field editor-row-layout" class:bare={!renderSurface} class:preview-content={!!replacedBy} class:editable={!!valueEditor} bind:this={root}
  onfocusout={event => { if (event.relatedTarget instanceof Node && !root.contains(event.relatedTarget)) dismiss(); }}>
  <div class="select-anchor" class:expanded={presented} bind:this={anchor}>
    <div class="select-panel" class:measuring={presented && !revealed} class:revealed={presented && revealed} class:closing bind:this={panel} popover={topLayer && presented ? 'manual' : undefined}
      style:--above={presented ? `${visibleAbove}px` : '0px'} style:--below={presented ? `${visibleBelow}px` : '0px'}
      style:top={presented ? `${space.top - visibleAbove}px` : undefined} style:left={presented ? `${space.left}px` : undefined}
      style:width={presented ? `${space.width}px` : undefined} style:height={presented ? `${space.height + visibleAbove + visibleBelow}px` : undefined}>
      {#snippet pickerRows()}
      {#if replacedBy}{@render replacedBy()}{:else}
        <div id={pinned ? undefined : `${id}-choices`} class="menu-content options" class:pinned class:opens-above={opensAbove}
          role="group" aria-label={`${label} options`} bind:this={menu}>
          {#if presented && !pinned}{@render optionRows(aboveChoices)}{/if}
          <FieldItem bind:pickerRow={trigger} {label} {disabled} {busy}
            icon={icon ?? (selected?.logo || selected?.thumbnail ? undefined : selected?.icon ?? 'list')}
            describedBy={hint ? id+'-hint' : undefined}
            picker={{value:selected?.label??emptyLabel,controls:id+'-choices',open,presentation,
              image:!icon&&(selected?.logo||selected?.thumbnail)?{src:selected.logo||selected.thumbnail!}:undefined,
              onactivate:()=>open?dismiss():expand(),onkeydown:navigate}}/>
          {#if valueEditor}
            <PreviewValueInput {...valueEditor} label={`${label} value`} onfocus={() => { dismiss(); }} />
          {/if}
          {#if pinned}
            <div id={`${id}-choices`} class="choice-list" hidden={!presented || !options.length} bind:this={choices}>
              {#if presented}{@render optionRows(options)}{/if}
            </div>
          {:else if presented}
            {@render optionRows(belowChoices, aboveChoices.at(-1)?.group)}
          {/if}
        </div>
      {/if}
      {/snippet}
      {#if renderSurface}{@render renderSurface(pickerRows, !replacedBy)}{:else}{@render pickerRows()}{/if}
    </div>
  </div>
  {#if hint && !replacedBy}<span id={`${id}-hint`} class="sr-only">{hint}</span>{/if}
  {#if !presented && !replacedBy && (selectionChanged || valueChanged)}
    <FieldResetActions actions={[
      ...(selectionChanged ? [{key:'selection',label:'Reset '+label+' to default',run:reset}] : []),
      ...(valueChanged ? [{key:'value',label:'Reset '+label+' value to default',run:resetValue,row:1}] : [])
    ]}/>
  {/if}
</div>

<style>
  .select-field { --editor-row-height:var(--field-item-height); --field-content-height:var(--editor-row-height); position:relative; display:grid; min-inline-size:0; }
  .select-field.editable { --field-content-height:calc(2 * var(--editor-row-height) + var(--editor-menu-row-gap)); }
  .preview-content, .preview-content > .select-anchor, .preview-content .select-panel {display:contents}
  .select-field.bare { --editor-menu-frame:0px; --menu-frame-inset:0px; --menu-inset:var(--space-text); }
  .select-anchor {
    position:relative;
    block-size:calc(var(--field-content-height) + 2 * var(--editor-menu-frame));
    z-index:0;
    transition:z-index 0s var(--fast);
  }
  .select-anchor.expanded { z-index:100; transition:none; }
  .select-panel {
    position:absolute;
    inset-inline:0;
    inset-block-start:0;
    inline-size:100%;
    block-size:calc(var(--field-content-height) + 2 * var(--editor-menu-frame) + var(--above) + var(--below));
  }
  .expanded .select-panel {
    position:fixed;
    right:auto;
    bottom:auto;
  }
  .select-panel[popover] { margin: 0; padding: 0; border: 0; background: transparent; color: inherit; overflow: visible; }
  /* Keep the parent unfiltered while opening so the trigger keeps its backdrop. */
  .select-panel.measuring :is(:global([data-field-choice]), .choice-list) { visibility:hidden; }
  .select-panel.closing :is(:global([data-field-choice]), .choice-list) { pointer-events:none; }
  @media (prefers-reduced-motion:no-preference) {
    .select-panel.revealed {
      --picker-open-duration:var(--field-reveal-duration);
      --picker-open-ease:var(--field-reveal-ease);
      --picker-choice-travel:var(--field-reveal-travel);
    }
    .select-panel.revealed :global(.field-glass-plate) {
      animation:picker-glass-reveal var(--picker-open-duration) var(--picker-open-ease) both;
    }
    .select-panel.revealed :global([data-field-choice]) {
      --picker-choice-start:var(--picker-choice-travel);
      animation:picker-choices-in calc(var(--picker-open-duration) * .85) var(--picker-open-ease) calc(var(--picker-open-duration) * .15) both;
    }
    .select-panel.revealed :is(:global(.current) ~ :global([data-field-choice]), .options:not(.opens-above) .choice-list :global([data-field-choice])) {
      --picker-choice-start:calc(-1 * var(--picker-choice-travel));
    }
  }
  @keyframes picker-glass-reveal {
    /* Animate the glass geometry itself. The separate row keeps its layout and
       backdrop, and the resizable plate does not rebuild SVG optics per frame. */
    from { inset-block:var(--above) var(--below); }
    to { inset-block:0; }
  }
  @keyframes picker-choices-in {
    from { opacity:0; translate:0 var(--picker-choice-start); }
    to { opacity:1; translate:0 0; }
  }
  .options { min-block-size:0; max-block-size:none; overflow:auto; scrollbar-width:thin; overscroll-behavior:contain; }
  .options.pinned { display:flex; flex-direction:column; overflow:hidden; }
  .pinned > :global(:not(.choice-list)) { flex:none; }
  .choice-list:not([hidden]) {
    display:grid;
    align-content:start;
    grid-template-columns:minmax(0, 1fr);
    gap:var(--menu-inset);
    min-block-size:0;
    overflow:auto;
    scrollbar-width:thin;
    overscroll-behavior:contain;
  }
  .opens-above > .choice-list { order: -1; margin-block-start: 0; }
  .options .menu-label { padding-block:calc(2 * var(--menu-inset)) var(--menu-inset); }
  @media (prefers-reduced-motion: reduce) {
    .select-anchor, .chevron { transition:none; }
    .select-panel, .options, .choice-list, .current { transition-property:none; }
    .select-panel.revealed { animation:none; }
  }
</style>
