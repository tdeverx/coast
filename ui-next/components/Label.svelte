<script module lang="ts">
  let labelMeasureContext: CanvasRenderingContext2D | null | undefined;
</script>
<script lang="ts">
  import Icon, { type IconName } from './internal/Icon.svelte';
  import ContentShimmer from './internal/ContentShimmer.svelte';
  import { labelScale, labelSpacing } from './internal/label-scale.mjs';

  type LabelIcon = IconName | 'coast';
  type Content =
    | { text: string; icon?: LabelIcon; label?: never }
    | { text?: never; icon: LabelIcon; label?: string };
  type Link = {
    spacing?: never;
    href: string;
    linkLabel?: string;
    external?: boolean;
    detailSection?: boolean;
    onclick?: (event: MouseEvent) => void;
    iconPosition?: never;
  };
  type Plain = { href?: never; linkLabel?: never; external?: never; detailSection?: never; onclick?: never; spacing?: keyof typeof labelSpacing; iconPosition?: 'leading' | 'trailing' };
  type Shimmer = { active: boolean; colour?: string; artwork?: string[]; opacity?: number | 'var(--control-ink-inactive-opacity)'; hideChevron?: boolean };
  type Props = {
    scale?: keyof typeof labelScale;
    filled?: boolean;
    tone?: 'danger';
    shimmer?: Shimmer;
  } & ((Content & Plain) | (({ text: string; icon?: LabelIcon; label?: never } |
    { text?: never; icon: LabelIcon; label: string }) & Link));

  const { text, icon, label, scale = 'regular', spacing = 'default', filled, iconPosition, tone,
    href, linkLabel, external, detailSection, onclick, shimmer }: Props = $props();
  const resolvedIcon = $derived(icon ?? (href !== undefined && text ? 'right' : undefined));
  const placement = $derived(href !== undefined ? 'trailing' : iconPosition ?? 'leading');
  const content = $derived(text ? resolvedIcon ? 'both' : 'text' : 'icon');

  let linkFeedback = $state<'hover' | 'pressed'>();
  function observeLinkFeedback(node: HTMLAnchorElement) {
    const preview = node.closest('[data-label-preview]');
    let over = false, down = false;
    const sync = () => {
      const state = preview?.getAttribute('data-label-preview');
      linkFeedback = state === 'pressed' || down ? 'pressed'
        : state === 'hover' || over ? 'hover' : undefined;
    };
    const enter = (event: PointerEvent) => { if (event.pointerType !== 'touch') over = true; sync(); };
    const press = (event: PointerEvent) => { if (event.isPrimary && event.button === 0) down = true; sync(); };
    const release = () => { down = false; sync(); };
    const leave = () => { over = down = false; sync(); };
    const handlers = { pointerenter:enter, pointerleave:leave, pointerdown:press, pointerup:release, pointercancel:leave } as const;
    for (const [name, handler] of Object.entries(handlers)) node.addEventListener(name, handler as EventListener);
    const observer = preview ? new MutationObserver(sync) : undefined;
    if (preview) observer?.observe(preview, { attributes:true, attributeFilter:['data-label-preview'] });
    sync();
    return { destroy() {
      observer?.disconnect();
      for (const [name, handler] of Object.entries(handlers)) node.removeEventListener(name, handler as EventListener);
    } };
  }

  function alignChevron(node: HTMLAnchorElement, value: string | undefined) {
    let copy = value;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (!copy) { node.style.removeProperty('--label-chevron-y'); return; }
      const label = node.querySelector<HTMLElement>('[data-label-text]');
      const baseline = label?.querySelector<HTMLElement>('.label-baseline');
      const icon = node.querySelector<HTMLElement>('.label-link-icon');
      if (!label || !baseline || !icon) return;
      const textNode = [...label.childNodes].find(child => child.nodeType === 3 && child.textContent?.trim());
      if (!textNode) return;
      const range = document.createRange();
      range.selectNodeContents(textNode);
      if (range.getClientRects().length > 1) {
        node.style.removeProperty('--label-chevron-y');
        return;
      }
      if (labelMeasureContext === undefined) labelMeasureContext = document.createElement('canvas').getContext('2d');
      if (!labelMeasureContext) return;
      const {fontStyle, fontWeight, fontSize, fontFamily} = getComputedStyle(label);
      labelMeasureContext.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
      const {actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent} = labelMeasureContext.measureText(copy);
      const box = icon.getBoundingClientRect();
      const textCenter = baseline.getBoundingClientRect().top + (descent - ascent) / 2;
      const offset = textCenter - (box.top + box.height / 2);
      node.style.setProperty('--label-chevron-y', Number.isFinite(offset) ? `${offset.toFixed(3)}px` : '0px');
    };
    let observer: ResizeObserver | undefined;
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const watch = () => {
      if (copy && !observer) {
        observer = new ResizeObserver(schedule);
        observer.observe(node);
        document.fonts.addEventListener('loadingdone', schedule);
      } else if (!copy && observer) {
        observer.disconnect();
        observer = undefined;
        document.fonts.removeEventListener('loadingdone', schedule);
      }
      schedule();
    };
    if (copy) watch();
    return {
      update(next: string | undefined) { copy = next; watch(); },
      destroy() {
        cancelAnimationFrame(frame);
        observer?.disconnect();
        document.fonts.removeEventListener('loadingdone', schedule);
      }
    };
  }

</script>

{#snippet mark()}
  {#if resolvedIcon === 'coast'}
    <span class="coast-mark" aria-hidden="true"></span>
  {:else if resolvedIcon}
    <Icon name={resolvedIcon} {scale} {filled} />
  {/if}
{/snippet}

{#snippet glyph()}
  {#if resolvedIcon && href !== undefined}<span class="label-link-icon" aria-hidden="true">{@render mark()}</span>
  {:else}{@render mark()}{/if}
{/snippet}

{#snippet copy()}
  {#if placement === 'leading'}{@render glyph()}{/if}
  {#if text}<span class="label-text" data-label-text>{#if href !== undefined && resolvedIcon === 'right'}<span class="label-baseline" aria-hidden="true"></span>{/if}{text}</span>{/if}
  {#if placement === 'trailing'}{@render glyph()}{/if}
{/snippet}

{#snippet ink()}
  {#if shimmer && resolvedIcon !== 'coast'}
    <ContentShimmer active={shimmer.active}
      colour={shimmer?.colour} artwork={shimmer?.artwork}>{@render copy()}</ContentShimmer>
  {:else}
    {@render copy()}
  {/if}
{/snippet}

{#if href !== undefined}
  <a class="coast-label label-link" class:chevron-link={resolvedIcon === 'right' && placement === 'trailing'} {href} data-label-size={scale} data-label-content={content} data-label-tone={tone}
    data-detail-section={detailSection ? '' : undefined} style:--content-ink-opacity={shimmer?.opacity} data-link-managed={shimmer ? '' : undefined} data-link-hide-chevron={shimmer?.hideChevron ? '' : undefined}
    data-link-feedback={shimmer ? undefined : linkFeedback} aria-label={linkLabel ?? label} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}
    use:alignChevron={resolvedIcon === 'right' ? text : undefined} use:observeLinkFeedback {onclick}>
    {#if resolvedIcon !== 'coast'}
      <ContentShimmer active={shimmer?.active ?? (linkFeedback === 'hover')}
        colour={shimmer?.colour} artwork={shimmer?.artwork}>{@render copy()}</ContentShimmer>
    {:else}<span class="label-link-ink">{@render copy()}</span>{/if}
  </a>
{:else}
  <span class="coast-label" data-label-size={scale} data-label-spacing={spacing} data-label-content={content} data-label-tone={tone}
    role={!text && label ? 'img' : undefined} aria-label={!text ? label : undefined}
    style:--content-ink-opacity={shimmer?.opacity}>
    {@render ink()}
  </span>
{/if}

<style>
  .coast-label{
    display:inline-flex;align-items:center;justify-content:inherit;min-inline-size:0;max-inline-size:100%;
    --content-ink-fallback-opacity:var(--label-standalone-opacity,.8);
    gap:var(--label-gap-default);font-family:var(--font-sans);font-size:var(--label-size);font-weight:var(--label-weight)
  }
  [data-label-spacing=button]{gap:var(--label-gap-button)}
  [data-label-spacing=field]{gap:var(--label-gap-field)}
  .coast-label:not(.label-link,:has(.content-shimmer)){opacity:var(--label-standalone-opacity,var(--content-ink-fallback-opacity))}
  [data-label-tone=danger]{color:var(--danger)}
  .label-text{min-inline-size:0;text-align:inherit}
  :is([data-label-content=both],[data-label-spacing=field]) .label-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:start}
  [data-label-content=both] :global(img){flex-shrink:0}

  .label-link{
    gap:var(--label-link-gap);
    --content-ink-opacity:var(--control-ink-rest-opacity,.7);
    --label-press-filter:none;
    --label-filter-motion:var(--control-ink-release-motion)
  }
  .label-link[data-label-content=both]:not(.chevron-link) .label-link-icon :global(svg),
  .label-link[data-label-content=both]:not(.chevron-link) .label-link-icon :global(img),
  .label-link[data-label-content=both]:not(.chevron-link) .label-link-icon .coast-mark{
    inline-size:var(--label-size)!important;block-size:var(--label-size)!important
  }
  .label-link.chevron-link .label-link-icon :global(path[stroke]){stroke-width:var(--label-chevron-stroke)}
  /* Align the painted chevron rather than the SVG’s padded outer box. */
  .label-link.chevron-link[data-label-content=both] .label-link-icon{margin-inline-start:var(--label-chevron-offset)}
  .label-baseline{display:inline-block;inline-size:0;block-size:0;vertical-align:baseline}
  .label-link.chevron-link[data-label-content=both] .label-link-icon :global(svg){
    inline-size:var(--label-chevron-size)!important;block-size:var(--label-chevron-size)!important;
    translate:0 var(--label-chevron-y,0px)
  }

  .label-link:is([data-link-feedback=hover],:focus-visible):not([data-link-feedback=pressed],[data-link-managed],:active){
    --content-ink-opacity:var(--control-ink-hover-opacity,.8)
  }
  .label-link > :is(:global(.content-shimmer),.label-link-ink){
    filter:var(--label-press-filter);transition:filter var(--label-filter-motion)
  }
  .label-link:is([data-link-feedback=pressed],:active):not([data-link-managed]){
    --content-ink-opacity:var(--control-ink-pressed-opacity,.6);
    --label-press-filter:blur(var(--control-ink-press-blur));
    --label-filter-motion:var(--control-ink-press-motion)
  }
  .label-link.chevron-link[data-label-content=both][data-link-hide-chevron] .label-link-icon{visibility:hidden}
  @media(prefers-reduced-motion:reduce){
    .label-link > :is(:global(.content-shimmer),.label-link-ink){transition:none!important}
  }
  .label-link.chevron-link[data-label-content=both]:not([data-link-feedback],[data-link-managed],:focus-visible,:active) .label-link-icon{
    opacity:calc(var(--control-ink-inactive-opacity,.4) / var(--control-ink-rest-opacity,.7))
  }
  .label-link-icon{
    display:inline-flex;flex:none;align-items:center
  }
  .label-link-ink{
    display:inline-flex;align-items:center;justify-content:inherit;gap:inherit;min-inline-size:0;
    opacity:var(--content-ink-opacity)
  }
  .label-link:focus-visible{outline:var(--focus-ring, 2px solid currentColor);outline-offset:var(--focus-outset, 3px)}
  @media(forced-colors:active){
    .label-link{color:LinkText}
    .label-link:not([data-link-managed]){--content-ink-opacity:1!important}
    .label-link:focus-visible{outline-color:Highlight}
    .label-link.chevron-link[data-label-content=both] .label-link-icon{opacity:1!important}
  }
  .coast-mark{
    display:block;flex:none;inline-size:var(--label-mark-size);block-size:var(--label-mark-size);
    background:currentColor;mask:url('/coast-mark.png') center / contain no-repeat;
    -webkit-mask:url('/coast-mark.png') center / contain no-repeat
  }
</style>
