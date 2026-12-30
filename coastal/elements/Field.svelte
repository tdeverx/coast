<!-- Something to write in: words, a number, a password, a date, a time, a file. Stands in a `Cell`, which names it, and a press anywhere on that line gets here. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { FullAutoFill } from 'svelte/elements';
  import { MediaQuery } from 'svelte/reactivity';
  import { useLink } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { lasts } from '../tokens/hands';
  import Button from './Button.svelte';
  import Cell from './Cell.svelte';
  import { isDate, partsOf, read, say, shape, stepped, wrong, type Part } from './dates';
  import { useLine } from './line';
  import Text from './Text.svelte';
  type Rule = { label: string; line?: string; met?: boolean };
  let { value = $bindable(''), kind = 'text', label, placeholder, note, state: how, message, rules, required = false, readonly = false, disabled = false, min, max, step, length, pattern, accept, autocomplete, name, first = false, onchange, ondone, onfiles }: {
    /** Always words. A date is kept as `2026-12-24`, a month as `2026-12`, a time as `20:30`. */
    value?: string;
    /** `lines` grows with what is written. A date is typed in words, and up and down move the part the cursor is in. */
    kind?: 'text' | 'email' | 'password' | 'url' | 'search' | 'tel' | 'number' | 'lines' | 'date' | 'month' | 'time' | 'file';
    /** For a screen reader, when it does not stand in a `Cell`. */
    label?: string;
    /** What it says while it is empty: an example, or `Optional` when it may stay that way. */
    placeholder?: string;
    /** A quiet word behind it that stays, for a unit like `days`. */
    note?: string;
    /** How it is: something to know, being looked at, good, or wrong. What the browser finds wrong shows by itself. */
    state?: 'info' | 'busy' | 'good' | 'wrong';
    /** What to say about that. */
    message?: string;
    /** What it has to be, each met or not. */
    rules?: Rule[];
    required?: boolean;
    /** Only to read, with a button to copy it. */
    readonly?: boolean;
    disabled?: boolean;
    min?: string | number;
    max?: string | number;
    /** For a time in seconds. */
    step?: number;
    /** The most letters it takes. */
    length?: number;
    pattern?: string;
    /** Which files, like `image/*`. */
    accept?: string;
    autocomplete?: FullAutoFill;
    /** Sends it along with a form under this name. */
    name?: string;
    /** What this is opened for, so writing starts at once. Not under a finger, where half the screen would go to the keyboard. */
    first?: boolean;
    /** With every letter. */
    onchange?: (value: string) => void;
    /** Once it is finished. */
    ondone?: (value: string) => void;
    onfiles?: (files: FileList) => void;
  } = $props();
  const link = useLink(), line = useLine(), id = $props.id(), finger = new MediaQuery('pointer: coarse');
  const off = $derived(disabled || !!line?.disabled || !!line?.busy);
  const time = $derived(isDate(kind) ? kind : undefined), limits = $derived({ min: min === undefined ? undefined : String(min), max: max === undefined ? undefined : String(max), step });
  let element = $state<HTMLInputElement | HTMLTextAreaElement>(), seen = $state(false), copied = $state(false), found = $state(''), files = $state('');
  let part = $state<Part>();

  // What is written of a date, which is not always a date yet.
  let draft = $state(''), last: string | undefined;
  $effect.pre(() => { if (time && value !== last) { last = value; draft = say(time, value); } });
  $effect(() => { element?.setCustomValidity(time ? wrong(time, read(time, draft), limits) : ''); });
  const steps = $derived(!off && !readonly && (kind === 'number' || (!!time && !!value)));

  $effect(() => line?.holds(() => { if (kind === 'file') element?.click(); else element?.focus(); }));
  // What it stands in may still be on its way in, and until that is seen nothing in it can be written in.
  $effect(() => { if (first && !finger.current) { let left = 1; return link.glide((dt) => { element?.focus({ preventScroll: true }); return document.activeElement !== element && (left -= dt) > 0; }); } });
  const put = (next: string) => { value = last = next; onchange?.(next); };
  function write(text: string) {
    if (found) found = '';
    if (!time) return put(text);
    draft = text; part = undefined;
    put(read(time, text) ?? '');
  }
  /** What the browser has against it, once someone is finished with it. */
  function done() {
    found = element?.validity.valid === false ? element.validationMessage : '';
    if (time && value && !found) draft = say(time, value);
    ondone?.(value);
  }
  /** Sent while it is not right. It says so itself, so the browser's own bubble stays away. With that goes what it does for the first one, which is to give it the keyboard. */
  function refused(event: Event) {
    event.preventDefault();
    found = element?.validationMessage ?? '';
    if (element && element.form?.querySelector(':is(input, textarea):invalid') === element) element.focus();
  }
  function select() {
    if (!time || !element || !steps) return;
    const at = element.selectionStart ?? 0, all = partsOf(time, draft), one = all.find(({ end }) => at <= end) ?? all.at(-1);
    if (one) { part = one.name; element.setSelectionRange(one.start, one.end); }
  }
  function move(by: 1 | -1) {
    if (!element) return;
    if (!time) { const input = element as HTMLInputElement; if (by > 0) input.stepUp(); else input.stepDown(); write(input.value); ondone?.(value); return; }
    const all = partsOf(time, draft), one = part ?? all[0]?.name, next = one && stepped(time, value, one, by, limits);
    if (!next) return;
    draft = say(time, next); put(next); ondone?.(next);
    const spot = partsOf(time, draft).find(({ name }) => name === one);
    element.value = draft;
    if (spot && document.activeElement === element) element.setSelectionRange(spot.start, spot.end);
  }
  function key(event: KeyboardEvent) {
    if (!time || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') part = undefined;
    if (!steps || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    if (!part) select();
    move(event.key === 'ArrowUp' ? 1 : -1);
  }
  let forget: ReturnType<typeof setTimeout> | undefined;
  async function copy() {
    await navigator.clipboard.writeText(value);
    copied = true;
    clearTimeout(forget);
    forget = setTimeout(() => (copied = false), lasts.brief * 1000);
  }
  $effect(() => () => clearTimeout(forget));

  const now = $derived(found ? 'wrong' as const : how), says = $derived(found || message);
  $effect(() => { line?.works(now === 'busy'); });
  const signs = { info: 'info', busy: 'refresh', good: 'checkCircle', wrong: 'closeCircle' } as const, tones = { info: undefined, busy: undefined, good: 'success', wrong: 'danger' } as const;
  const shared = $derived({
    disabled: off, readonly, required, placeholder: placeholder ?? (time && shape(time)), 'aria-label': label, 'aria-labelledby': label ? undefined : line?.id,
    'aria-invalid': now === 'wrong' || undefined, 'aria-busy': now === 'busy' || undefined, 'aria-describedby': [note && `${id}-note`, says && `${id}-says`].filter(Boolean).join(' ') || undefined, oninvalid: refused, maxlength: length,
  });
</script>

{#snippet why()}
  {#if says}<div class="why" data-ends="all"><Text>{says}</Text></div>{/if}
  {#each rules ?? [] as rule (rule.label)}<Cell label={rule.label} line={rule.line} icon={rule.met === undefined ? 'info' : rule.met ? 'checkCircle' : 'closeCircle'} tone={rule.met === undefined ? undefined : rule.met ? 'success' : 'danger'} />{/each}
{/snippet}

<!-- For a finger. A keyboard has the arrow keys. -->
{#snippet by()}<Button bare size="small" material="none" icon="minus" label={`Less${time ? `, ${part ?? partsOf(time, draft)[0]?.name}` : ''}`} onclick={() => move(-1)} /><Button bare size="small" material="none" icon="plus" label={`More${time ? `, ${part ?? partsOf(time, draft)[0]?.name}` : ''}`} onclick={() => move(1)} />{/snippet}
{#snippet eye()}<Button bare size="small" material="none" icon="eye" label="Show it" pressed={seen} whenOn={{ icon: 'eyeOff', label: 'Hide it' }} disabled={off} onclick={() => (seen = !seen)} />{/snippet}
{#snippet copies()}<Button bare size="small" material="none" icon="copy" label="Copy" busy={copied} whenBusy={{ icon: 'check', label: 'Copied' }} onclick={copy} />{/snippet}
{#snippet ending(there: boolean, what: Snippet)}<Swap fit id={there ? 'there' : undefined} what={there ? what : undefined}>{#snippet children(what)}<span class="part">{@render what()}</span>{/snippet}</Swap>{/snippet}

<span class="field" data-fills>
  {#if says}<span id="{id}-says" hidden>{says}</span>{/if}
  {#if kind === 'lines'}
    <textarea rows="1" {...shared} {name} {autocomplete} {value} bind:this={element} oninput={(event) => write(event.currentTarget.value)} onchange={done}></textarea>
  {:else if kind === 'file'}
    <!-- The browser's own button cannot be drawn, so it is there and out of sight. -->
    <span class="chosen">{#if files}<Text quiet lines={1}>{files}</Text>{/if}</span>
    <input class="hidden" type="file" tabindex="-1" {name} {accept} {required} disabled={off} aria-label={label ?? line?.label} bind:this={element} onchange={(event) => { const all = event.currentTarget.files!; files = [...all].map((one) => one.name).join(', '); found = ''; onfiles?.(all); }} />
    <Button size="small" material="none" label="Choose" hint={`Choose a file for ${label ?? line?.label ?? 'this'}`} disabled={off} onclick={() => element?.click()} />
  {:else}
    <input {...shared} type={time ? 'text' : kind === 'password' && seen ? 'text' : kind} name={time ? undefined : name} {pattern} {min} {max} step={kind === 'number' ? step : undefined} autocomplete={autocomplete ?? (time ? 'off' : undefined)} spellcheck={time || kind === 'password' ? false : undefined}
      value={time ? draft : value} bind:this={element} oninput={(event) => write(event.currentTarget.value)} onchange={done} onclick={select} onkeydown={key} />
    {#if time && name}<input type="hidden" {name} {value} disabled={off} />{/if}
  {/if}
  {#if note}<span class="note" id="{id}-note"><Text quiet>{note}</Text></span>{/if}
  <!-- Whatever stands at the end comes and goes like anything in glass, and takes its gap along. -->
  {@render ending(steps && finger.current, by)}
  {@render ending(kind === 'password' && !readonly && !!value, eye)}
  {@render ending(readonly && !!value && kind !== 'file', copies)}
  <Swap fit id={now && 'sign'} what={now && { now, says, asks: !!says || !!rules?.length }}>{#snippet children({ now, says, asks })}<span class="part"><Button bare size="small" material="none" icon={signs[now]} tone={tones[now]} busy={now === 'busy'} label={says ?? 'About this'} menu={asks ? why : undefined} /></span>{/snippet}</Swap>
</span>

<style>
  .field { display: flex; flex: 1; align-items: center; justify-content: flex-end; min-width: 0; pointer-events: auto; }
  input, textarea { flex: 1; min-width: 0; width: 100%; margin: 0; padding: var(--space-nest) 0; border: 0; border-radius: 0; outline: none; background: none; color: color-mix(in srgb, currentColor var(--share), transparent); font: var(--text-body); text-align: end; appearance: none; resize: none; field-sizing: content; }
  input { field-sizing: fixed; }
  input[type='number'] { appearance: textfield; }
  /* by hand: lines of a longer text before it scrolls */
  textarea { max-height: calc(4 * var(--size-control)); overscroll-behavior: contain; scrollbar-width: none; }
  input::-webkit-outer-spin-button, input::-webkit-inner-spin-button, input::-webkit-search-cancel-button { display: none; }
  /* The browser paints what it filled in itself. This keeps that to the letters. */
  input:autofill { -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: var(--ink); }
  :placeholder-shown { color: color-mix(in srgb, currentColor var(--share-quiet), transparent); }
  ::placeholder { color: inherit; opacity: 1; }
  .hidden { position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none; }
  .chosen { min-width: 0; }
  .field > :global(.swap) { flex: none; }
  .part { display: flex; gap: var(--space-tight); margin-inline-start: var(--space-tight); }
  .note { flex: none; margin-inline-start: var(--space-nest); }
  .why { padding-block: var(--space-nest); }
</style>
