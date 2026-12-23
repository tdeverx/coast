<!-- NEW. The frame every widget shares: glass, one title line, and the space under it. Not everything needs one:
     `bare` is for something that is already an object, `round` for a dial whose fine marks need a surface behind them. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Plate from './Plate.svelte'; import Icon, { type IconName } from '../components/internal/Icon.svelte';
  let { shape = 'plate', small = false, icon, title, src, fade = 'none', shade = !!src && fade === 'none', tint, label, onclick, aside, children }: { shape?: 'plate' | 'round' | 'bare'; small?: boolean; icon?: IconName; title?: string; src?: string; fade?: 'end' | 'up' | 'none' | 'soft'; shade?: boolean; tint?: string; label?: string; onclick?: (e: MouseEvent) => void; aside?: Snippet; children: Snippet } = $props();
</script>
{#if shape === 'bare'}<div class="bare" role="group" aria-label={label ?? title}>{#if onclick}<button type="button" aria-label={label ?? title} {onclick}></button>{/if}<div class="fit" class:small>{@render children()}</div></div>
{:else if shape === 'round'}<div class="round"><div><Plate radius="50%" label={label ?? title} {onclick}><div class="well" role="group" aria-label={label ?? title}>{@render children()}</div></Plate></div></div>
{:else}<Plate {src} {fade} {tint} label={label ?? title} {onclick}><div class="in" class:shade>
  {#if title}<div class="cap">{#if icon}<Icon name={icon} />{/if}<span>{title}</span>{#if aside}<b class="nums">{@render aside()}</b>{/if}</div>{/if}<div class="body">{@render children()}</div></div></Plate>{/if}
<style>
  .round { height: 100%; container-type: size; display: grid; place-items: center; } .round > div { width: min(100cqw, 100cqh); height: min(100cqw, 100cqh); } .well { height: 100%; box-sizing: border-box; padding: 9%; container-type: size; }
  .bare { position: relative; text-shadow: 0 1px 3px rgb(0 0 0 / .6), 0 2px 14px rgb(0 0 0 / .5); } .bare > button { position: absolute; inset: 0; z-index: 1; border: 0; padding: 0; background: none; border-radius: 28%; cursor: pointer; }
  .bare { height: 100%; box-sizing: border-box; padding: 4px; container-type: size; display: flex; flex-direction: column; justify-content: center; filter: drop-shadow(0 8px 14px rgb(0 0 0 / .4)); }
  .fit { width: 100%; height: 100%; container-type: size; margin: auto; } .fit.small { max-width: 178px; max-height: 178px; }
  .in { height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: var(--glass-surface-radius); box-sizing: border-box; overflow: hidden; } .shade { background: linear-gradient(rgb(0 0 0 / .42), transparent 40%, rgb(0 0 0 / .7)); }
  .cap { display: flex; align-items: center; gap: 6px; font: 750 12px/16px var(--font-sans); text-shadow: 0 1px 6px rgb(0 0 0 / .6); min-width: 0; } .cap span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cap b { margin-left: auto; font: inherit; } .cap :global(svg) { width: 14px; height: 14px; flex: none; }
  .body { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; container-type: size; position: relative; }
</style>
