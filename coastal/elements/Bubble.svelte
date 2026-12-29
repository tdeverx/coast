<!--
  One thing someone said, in a drop of glass. It stands in a `Group`: it splits off from the glass it was said in, and flows back into it.
  Whoever said it stands at the edge the chat stands at, so all heads are under each other, and yours holds a tint besides. What others feel
  about it comes up at the other end, and the drop grows for it. While they still write it there are three dots, and the words come in their place.
  Answered with a reaction, its words give way to what there is to pick from, in the same glass and beside the same head, and are back once one is picked.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { resized } from '../materials/resized';
  import Shimmer from '../effects/Shimmer.svelte';
  import Swap from '../materials/Swap.svelte';
  import Avatar from './Avatar.svelte';
  import Heads from './Heads.svelte';
  import Button from './Button.svelte';
  import type { ChatLine, Reaction, Who } from './chat';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { line, lines, you, at = 'left', connected, reactions, onreact, onreply, onedit, onremove, onjoin, onclick }: {
    line: ChatLine;
    /** On a card only, as many lines as fit. Pressing it opens the full message. */
    lines?: 2 | 3;
    /** You, for the picture beside what you said. */
    you?: Who;
    /** The side the pictures stand at, which is the one the chat stands at. */
    at?: 'left' | 'right';
    /** One with the glass it came out of, or pulled away from it. */
    connected?: boolean | number;
    /** What can be felt about it. While they are handed to it they stand in it, in place of the words. */
    reactions?: Reaction[];
    /** One of those is pressed. */
    onreact?: (sign: string) => void;
    /** Offers Reply alongside the reactions. The conversation chooses the line for Write. */
    onreply?: () => void;
    /** Offers Edit for a line its author can change. */
    onedit?: () => void;
    /** Takes it away for good. It stands left of the reactions, for a line that `removes`. The app asks whether they are sure. */
    onremove?: () => void;
    /** It has flowed back, and is out of sight. */
    onjoin?: () => void;
    /** Pressed, for a reaction to it, or to leave it at that. */
    onclick?: () => void;
  } = $props();
  const who = $derived(line.from ?? you);
  const signs = $derived(line.signs ?? []), count = $derived(signs.reduce((sum, one) => sum + one.count, 0));
  /** The heads of who felt it, each once. More than three, or some without a head, and there is a number too. */
  const heads = $derived([...new Map(signs.flatMap(({ by }) => by ?? []).map((one) => one ?? you).filter((one) => !!one).map((one) => [one.name, one])).values()].slice(0, 3));
  const felt = $derived({ signs: signs.slice(0, 3).map(({ sign }) => sign), heads, count: count > Math.max(1, heads.length) ? count : undefined });
  const label = $derived(line.writing ? `${line.from?.name ?? 'You'}: writing` : [line.from?.name ?? 'You', line.text].join(': ') + (count ? `. Reactions: ${[felt.signs.join(''), count > 1 && count, heads.map(({ name }) => name).join(', ')].filter(Boolean).join(' ')}` : ''));
  /** What others feel takes its room from the words, to the part of a px: a rounded one takes it from the space between the two. */
  const taken: Attachment<HTMLElement> = (node) => resized(() => { node.parentElement!.style.setProperty('--taken', getComputedStyle(node).width); }, node);
</script>

{#snippet head()}{#if who}<Avatar name={who.name} art={who.art} />{/if}{/snippet}
{#snippet answers()}<span class="signs" {@attach taken}><Swap id={count && !reactions ? [felt.signs.join(''), count, ...heads.map(({ name }) => name)].join() : 'none'} what={{ felt: count && !reactions ? felt : undefined }} fit>{#snippet children({ felt: what })}{#if what}<span class="felt"><Surface shape="round" size="small" nest="tight" fit>{#each what.signs as sign, i (i)}<Text role="small">{sign}</Text>{/each}{#if what.heads.length}<Heads small faces={what.heads} />{/if}{#if what.count}<Text role="small" counts>{what.count}</Text>{/if}</Surface></span>{/if}{/snippet}</Swap></span>{/snippet}
{#snippet says()}
  <Swap id={reactions ? 'pick' : line.writing ? 'dots' : 'words'} what={{ line, reactions }} fit>
    {#snippet children({ line: what, reactions: all })}
      {#if all}
        <span class="pick" role="group" aria-label="React to this">
          {#if onreply}<Button bare icon="chat" label="Reply" onclick={onreply} />{/if}
          {#if onedit}<Button bare icon="pencil" label="Edit" onclick={onedit} />{/if}
          {#if what.removes && onremove}<Button bare icon="trash" tinted danger label="Delete this message" onclick={onremove} />{/if}
          <span class="feel">
            {#each all as { sign, label } (sign)}<Button bare material="none" {sign} {label} onclick={() => onreact?.(sign)} />{/each}
          </span>
        </span>
      {:else if what.writing}
        <span class="dots"><Shimmer on><Text role="title">•••</Text></Shimmer></span>
      {:else}
        <span class="words"><Text {lines}>{what.text}</Text></span>
      {/if}
    {/snippet}
  </Swap>
{/snippet}

<Surface material="glass" nest fit tinted={!line.from} holds {label} busy={line.writing} {connected} expanded={line.writing ? undefined : !!reactions} {onjoin} {onclick}>
  <span class="all" class:headed={!!who} data-at={at} data-ends>
    {@render (at === 'left' ? head : answers)()}
    {@render says()}
    {@render (at === 'left' ? answers : head)()}
  </span>
</Surface>

<style>
  /* As large as fits in the glass as it is, so that it only gets wider. Each reaches half a gap past its own place, so the first and the last do too. */
  .pick { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); margin-block: calc(-1 * var(--space-tight)); }
  /* Keep the reactions together when the actions and reactions need two lines. */
  .pick, .feel { display: flex; flex-wrap: wrap; }
  .all { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  /* It is there to be read, so all of the ink stays although it can be pressed. */
  .words, .felt { --share: 100%; }
  /* What is in it says how wide it gets, so the words have to know what there is: as wide as what it stands in, without the space round them, the head and what others feel. */
  .all { --taken: 0px; --head: 0px; }
  /* A head stands nearer to its side than words do. */
  .headed { --head: calc(var(--outer-height) + var(--space-nest) - var(--outer-ink)); }
  .words, .pick { max-width: calc(min(100cqi, var(--width-page), var(--size-panel)) - 2 * var(--space-gap) - var(--head) - var(--taken)); }
  .words { display: block; overflow-wrap: anywhere; }
  /* As high as the words that come. */
  .dots { display: flex; align-items: center; font: var(--text-body); height: 1lh; }
  /* With nothing in it, it takes no room: what comes brings its own, and what the words kept at their end. */
  .signs { display: block; flex: none; }
  .felt { display: block; }
  [data-at='left'] > .signs { margin-inline: calc(-1 * var(--space-nest)) var(--outer-ink); }
  [data-at='left'] .felt { margin-inline: var(--space-nest) calc(-1 * var(--outer-ink)); }
  [data-at='right'] > .signs { margin-inline: var(--outer-ink) calc(-1 * var(--space-nest)); }
  [data-at='right'] .felt { margin-inline: calc(-1 * var(--outer-ink)) var(--space-nest); }
  /* It has a body, so it takes back what the words kept at their end. */
  [data-at='left'] .pick { margin-inline: calc(-1 * var(--space-tight)) calc(-1 * var(--outer-ink) - var(--space-tight)); }
  [data-at='right'] .pick { margin-inline: calc(-1 * var(--outer-ink) - var(--space-tight)) calc(-1 * var(--space-tight)); }
</style>
