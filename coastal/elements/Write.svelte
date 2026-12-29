<!--
  The line of a `Chat`, where a conversation stands by itself: in a side, or on a page. The same glass and the same line to write in, with the same button nested at its end: it turns the line into reactions, and with something written it sends that.
  It stays where it is put and is always open. A `Chat` is the one over the screen, which comes out of a pill.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { useLink } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import Button from './Button.svelte';
  import { reactions as usual, type Reaction } from './chat';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Surface from './Surface.svelte';

  let { hint = 'Say something', draft = $bindable(''), editing = false, reactions = usual, first = false, stays = false, onsend, onreact, oncancel }: {
    /** Stands in the empty line, and says what is written to. */
    hint?: string;
    /** What is in the line. Bind it to keep a new message separate from a correction. */
    draft?: string;
    /** The words are a correction, so the button says Save. */
    editing?: boolean;
    /** What can be felt in one press. */
    reactions?: Reaction[];
    /** Takes the keyboard as soon as it is there, for a line that was opened to write in. Not under a finger, where half the screen would go to the keyboard. Only one in a page. */
    first?: boolean;
    /** Stays in sight at the foot of what scrolls while there is more of the conversation than fits, and what was said goes on under its glass. Its own place is still the end, so under a short one nothing changes. */
    stays?: boolean;
    /** Return false if the words could not be saved. They stay in the line for another try. */
    onsend: (text: string) => void | boolean | Promise<void | boolean>;
    /** Someone presses a reaction. Without it there is nothing here to feel something about, and the button is only there to send. */
    onreact?: (sign: string) => void;
    /** Leave a reply or correction. Escape does the same. */
    oncancel?: () => void;
  } = $props();

  let picking = $state(false), input = $state<HTMLTextAreaElement>();
  /** Bring the line back into view when a particular message is chosen. */
  export async function focus() {
    picking = false;
    await tick();
    input?.focus();
  }
  const text = $derived(draft.trim()), view = $derived(picking ? 'pick' : 'write'), sends = $derived(view === 'write' && !!text);
  let sending = false;
  async function send() {
    if (sending || !text) return;
    const written = draft, correction = editing;
    sending = true;
    try {
      if (await onsend(text) !== false && editing === correction && draft === written) draft = '';
    } finally {
      sending = false;
    }
  }
  function key(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Escape' && oncancel) {
      event.stopPropagation();
      event.preventDefault();
      if (!sending) oncancel();
      return;
    }
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    void send();
  }
  function press() { if (sends) void send(); else picking = !picking; }
  function feel(sign: string) { onreact?.(sign); picking = false; }
  /** A sheet has no height of its own, so its place takes that of the line, which grows with what is written. */
  const measure: Attachment<HTMLElement> = (node) => resized(() => node.closest<HTMLElement>('.stays')!.style.setProperty('--high', `${node.offsetHeight}px`), node);
  // As a `Field` does: what it stands in may still be on its way in, and takes no keyboard until it is there.
  const link = useLink(), finger = new MediaQuery('pointer: coarse');
  $effect(() => { if (first && !finger.current) { let left = 1; return link.glide((dt) => { input?.focus({ preventScroll: true }); return document.activeElement !== input && (left -= dt) > 0; }); } });
</script>

{#snippet line()}
<Surface material="glass" size="panel" shape="pill" nest holds label={hint} onclick={() => { if (!picking) input?.focus(); }}>
  <div class="in">
    {#if oncancel}<div class="end"><Button bare icon="close" label={editing ? 'Cancel edit' : 'Cancel reply'} onclick={() => { if (!sending) oncancel?.(); }} /></div>{/if}
    <div class="line"><Swap id={view} what={view} fit>{#snippet children(view)}
      {#if view === 'write'}<div class="write" data-ends><textarea rows="1" aria-label={hint} placeholder={hint} enterkeyhint="send" bind:value={draft} bind:this={input} onkeydown={key}></textarea></div>
      {:else}<div class="pick" role="group" aria-label="React">{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} onclick={() => feel(sign)} />{/each}</div>{/if}
    {/snippet}</Swap></div>
    {#if onreact || sends}<div class="end"><Button bare icon={picking ? 'chat' : sends ? editing ? 'check' : 'send' : 'smile'} label={picking ? 'Write' : sends ? editing ? 'Save' : 'Send' : 'React'} tinted={sends} tone={sends ? 'success' : undefined} onclick={press} /></div>{/if}
  </div>
</Surface>
{/snippet}
{#if stays}<div class="stays"><Plane><div class="held" {@attach measure}>{@render line()}</div></Plane></div>{:else}{@render line()}{/if}

<style>
  .stays { --high: 0px; position: sticky; bottom: 0; height: var(--high); }
  .held { pointer-events: auto; }
  /* The line takes what room there is, and the button stands at its end, on its last line. */
  .in { display: flex; align-items: end; gap: var(--space-nest); }
  .line { flex: 1; min-width: 0; }
  .write, .pick { display: flex; align-items: center; min-height: var(--size-control); }
  .pick { justify-content: space-between; }
  .end { --outer-height: var(--size-control); }
  textarea { flex: 1; min-width: 0; max-height: var(--width-least); margin-block: 0; padding: 0; border: 0; outline: none; background: none; color: inherit; font: var(--text-body); appearance: none; resize: none; field-sizing: content; overscroll-behavior: contain; scrollbar-width: none; }
</style>
