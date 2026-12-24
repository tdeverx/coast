<!-- One member of the family. It says one sentence, always in the same type and always on the left, and the rest
     of the box belongs to the chart. No title bar, no buttons, no legend: what you touch changes the sentence. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Roll from '../../charts/kit/Roll.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import { useSurround } from './surround';
  let { name, big = '', note = '', words = 'top', own = false, whole = false, live = false, size = 'small', choices, onchoice, onat, onpress, steps, children }: {
    name: string; big?: string; note?: string;
    /** Where the sentence sits: above a field of marks, over the empty part of one, or in the corner beside a round object. */
    words?: 'top' | 'over' | 'corner' | 'none';
    /** Already an object, so nothing goes around it. */ own?: boolean;
    /** May not be cropped by its container, because every part of it says something different. */ whole?: boolean;
    live?: boolean; size?: 'small' | 'large';
    /** Another way to ask the same question. The end of the sentence is the control. */ choices?: string[]; onchoice?: () => void;
    onat?: (mark: HTMLElement | null) => void; onpress?: (mark: HTMLElement | null, e: MouseEvent) => void;
    steps?: { count: number; at: number | null; set: (i: number | null) => void };
    children: Snippet;
  } = $props();
  const surround = useSurround(), mark = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('[data-day], [data-i]');
  const under = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-day], [data-i]') ?? null;
  function keys(e: KeyboardEvent) { if (!steps || !/^(Arrow|Home|End|Escape)/.test(e.key)) return; e.preventDefault(); const n = steps.count - 1, at = steps.at; steps.set(e.key === 'Escape' ? null : e.key === 'Home' ? 0 : e.key === 'End' ? n : at === null ? n : Math.max(0, Math.min(n, at + (/(Right|Down)$/.test(e.key) ? 1 : -1)))); }
</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="piece-of" data-words={words} data-surround={own ? 'bare' : surround()} data-size={size} class:whole class:own class:live role="group" aria-label={name}
  onpointermove={e => { if (e.pointerType === 'mouse') onat?.(mark(e)); else if (live) onat?.(under(e)); }} onpointerdown={e => { if (live && e.pointerType !== 'mouse') onat?.(mark(e)); }} onpointerleave={() => onat?.(null)} onpointercancel={() => onat?.(null)}
  onclick={e => { if (!(e.target as HTMLElement).closest('[data-own]')) onpress?.(mark(e), e); }}>
  {#if !own && surround() === 'filled'}<i class="skin"></i>{/if}
  <div class="box">
    {#if !live && onpress}<button class="hit" type="button" aria-label={`${name}. ${big}, ${note}`}></button>{/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="chart field" role={live && steps ? 'slider' : 'presentation'} tabindex={live && steps ? 0 : undefined} aria-label={live && steps ? name : undefined} aria-valuemin={live && steps ? 1 : undefined} aria-valuemax={live && steps ? steps.count : undefined} aria-valuenow={live && steps ? (steps.at ?? steps.count - 1) + 1 : undefined} aria-valuetext={live && steps ? `${big}, ${note}` : undefined} onkeydown={keys}>{@render children()}</div>
    {#if words !== 'none'}<div class="words"><strong><Roll value={big} /></strong>{#if choices && onchoice && live}<button type="button" data-own class="choice" aria-label={`${note}. Change to ${choices.join(' or ')}`} onclick={onchoice}>{note}<Icon name="chevronsUpDown" size={14} /></button>{:else}<span>{note}</span>{/if}</div>{/if}
  </div>
</div>
<style>
  .piece-of { --pad: 16px; --bleed: calc(-1 * var(--pad)); position: relative; height: 100%; min-width: 0; color: #fff; isolation: isolate; border-radius: 24px; } .skin { position: absolute; inset: 0; z-index: -1; border-radius: 24px; background: rgb(9 11 17 / .52); box-shadow: inset 0 1px 1px -.5px rgb(255 255 255 / .34), inset 0 -1px 1px -.5px rgb(255 255 255 / .18), inset 0 0 0 .5px rgb(255 255 255 / .1); }
  .box { position: absolute; inset: 0; border-radius: inherit; container-type: size; } [data-surround=filled] .box { overflow: hidden; overflow: clip; } [data-surround=sheet] .box { overflow: clip; border-radius: 0; } [data-surround=bare] { --pad: 4px; --bleed: 0px; }
  .hit { position: absolute; inset: 0; border: 0; padding: 0; background: none; border-radius: 24px; cursor: pointer; } .piece-of:not(.live) { cursor: pointer; }
  .words { position: absolute; z-index: 2; left: var(--pad); right: var(--pad); display: grid; justify-items: start; pointer-events: none; text-shadow: 0 1px 2px rgb(0 0 0 / .45), 0 2px 16px rgb(0 0 0 / .55); } strong { font: 850 28px/32px var(--font-sans); letter-spacing: -.035em; white-space: nowrap; } .words > span, .choice { font: 650 13px/18px var(--font-sans); color: rgb(255 255 255 / .78); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .choice { pointer-events: auto; display: flex; align-items: center; gap: 4px; padding: 4px 10px; margin: 0 -10px; border: 0; border-radius: 99px; background: none; text-shadow: inherit; cursor: pointer; transition: background var(--action-feedback); position: relative; } .choice::after { content: ''; position: absolute; inset: -8px 0; } .choice:hover { background: rgb(255 255 255 / .14); color: #fff; } .choice { margin-top: -2px; }
  .field { position: absolute; min-width: 0; outline-offset: 4px; border-radius: 12px; transition: filter .3s; }
  /* At rest the whole set shares one exposure. What you point at comes up to full light. */
  .piece-of:not(.live) .field { filter: saturate(.86) brightness(.86); } .piece-of:not(.live):hover .field, .piece-of:not(.live):focus-within .field { filter: none; }
  [data-words=none] .field { inset: var(--pad); }
  [data-words=top] .words { top: var(--pad); } [data-words=top] .field { inset: calc(var(--pad) + 62px) calc(var(--pad) + var(--bleed)) calc(var(--pad) + var(--bleed)); }
  [data-words=over] .words { top: var(--pad); } [data-words=over] .field { inset: var(--pad) calc(var(--pad) + var(--bleed)) calc(var(--pad) + var(--bleed)); }
  /* Round things. The container crops them when nothing is lost by it. */
  [data-words=corner] .words { bottom: calc(var(--pad) - 2px); } [data-words=corner] .field { aspect-ratio: 1; border-radius: 50%; }
  [data-words=corner] .field { width: 104cqw; left: 20cqw; bottom: calc(50cqh - 36cqw); } [data-words=corner].whole .field, [data-words=corner][data-surround=bare] .field { width: min(100cqw - 2 * var(--pad), 100cqh - 2 * var(--pad) - 58px); left: auto; right: 8px; top: 8px; bottom: auto; }
  @container (min-aspect-ratio: 11/10) { [data-words=corner] .field { width: 116cqh; left: auto; right: -26cqh; bottom: -10cqh; } [data-words=corner].whole .field, [data-words=corner][data-surround=bare] .field { width: calc(100cqh - 20px); right: 10px; top: 10px; } }
  [data-words=corner]:not([data-surround=bare]) .box::after { content: ''; position: absolute; z-index: 1; inset: 40% 30% 0 0; background: radial-gradient(farthest-side at 0 100%, rgb(5 6 10 / .82), transparent); pointer-events: none; }
  [data-size=large] { --pad: 24px; } [data-size=large][data-surround=bare] { --pad: 4px; } [data-size=large] strong { font-size: 44px; line-height: 48px; } [data-size=large] .words > span, [data-size=large] .choice { font-size: 15px; line-height: 20px; } [data-size=large][data-words=top] .field { top: calc(var(--pad) + 84px); }
</style>
