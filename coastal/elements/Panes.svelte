<!--
  The whole screen shared out between a few people, each a slice of the picture of their own page. The one pointed at gets more room.
  Picked, it takes all of it, so what someone chose is already the page they come to. On a phone they lie on top of each other.
-->
<script lang="ts">
  import { type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { useAnswer } from '../materials/answer.svelte';
  import Shade from '../materials/Shade.svelte';
  import { screen } from '../tokens/screen';
  import type { Person } from './Faces.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Text from './Text.svelte';
  let { people, label, picked, onpick, children }: {
    /** In an order that never changes. `art` is the picture of their page. */
    people: (Person & { art: string })[];
    /** What a screen reader calls them together. */
    label: string;
    /** The id of the one that has the whole screen. */
    picked?: string;
    onpick: (id: string) => void;
    /** Under the name of the one that is picked, like a PIN. */
    children?: Snippet;
  } = $props();
  const { follow, focus } = useMotion();
  /** Next to one with a share of its own, the one pointed at has two. Picked, nobody else has any. */
  const LOOKED = 2, ALL = 4;
  let looked = $state<string>();
  const answers = $derived(new Map(people.map(({ id }) => [id, useAnswer(() => !picked, () => false)])));
  const share = (id: string) => (picked ? (picked === id ? ALL : 0) : looked === id ? LOOKED : 1);
  const looks = (id: string): Attachment<HTMLElement> => (node) => pointed(node, (is) => { if (is) looked = id; else if (looked === id) looked = undefined; });
</script>

<div class="panes" class:stacked={screen.phone} role="group" aria-label={label}>
  {#each people as { id, name, face, art, lock } (id)}
    {@const answer = answers.get(id)!}
    <div class="pane" inert={!!picked && picked !== id} {@attach follow('--share', () => share(id), 'push', '')} {@attach looks(id)}>
      <div class="art"><img src={art} alt="" draggable="false" /></div>
      <Shade edge="bottom" />
      <button type="button" data-tint data-answer={answer.steps || undefined} {@attach answer.watch} aria-label={lock ? `${name}, asks for a PIN` : name} disabled={picked === id} onfocus={() => (looked = id)} onblur={() => { if (looked === id) looked = undefined; }} onclick={() => onpick(id)}></button>
      <div class="who">
        <span class="face"><Media art={face} {name} shape="circle" size="fill" /></span>
        <span class="name"><Text role="title">{name}</Text>{#if lock}<Icon name="key" size="small" />{/if}</span>
        <div class="under" inert={picked !== id || !children} {@attach focus(() => picked === id && !!children)}>{#if picked === id}{@render children?.()}{/if}</div>
      </div>
    </div>
  {/each}
</div>

<style>
  .panes { position: absolute; inset: 0; display: flex; overflow: hidden; pointer-events: auto; }
  .pane { --share: 1; position: relative; flex: max(0, var(--share)) 1 0; min-width: 0; min-height: 0; overflow: hidden; }
  .stacked { flex-direction: column; }
  /* As large as the screen however much of it shows, so more room shows more of it and nothing is stretched. */
  .art { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; }
  img { display: block; width: 100vw; max-width: none; height: 100svh; object-fit: cover; }
  .pane + .pane::before { content: ''; position: absolute; inset: 0 auto 0 0; width: var(--size-line); background: var(--canvas); }
  .stacked > .pane + .pane::before { inset: 0 0 auto; width: auto; height: var(--size-line); }
  button { position: absolute; inset: 0; margin: 0; padding: 0; border: 0; background: none; cursor: pointer; }
  button:focus-visible { outline-offset: calc(-1 * var(--size-line)); }
  .who { position: absolute; inset: auto 0 var(--space-section); display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: var(--space-gap); pointer-events: none; }
  .face { display: block; width: calc(2 * var(--size-control)); height: calc(2 * var(--size-control)); }
  .name { display: flex; align-items: center; gap: var(--space-nest); }
  .stacked .who { inset: 0; align-content: center; gap: var(--space-nest); }
  .stacked .face { width: calc(1.5 * var(--size-control)); height: calc(1.5 * var(--size-control)); }
  .stacked .under { min-height: 0; }
  .under { min-height: var(--size-control); opacity: 0; visibility: hidden; }
</style>
