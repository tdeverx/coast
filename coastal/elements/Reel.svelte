<!--
  What plays, itself: one film and one sound, out of sight. It is made once and stays, so that what plays never stops when
  its picture goes from one place to another. Where it is to be seen, a `Mirror` shows it. The app plays; this only holds
  the two elements and passes on what they tell.
-->
<script lang="ts">
  import type { HTMLAudioAttributes, HTMLVideoAttributes } from 'svelte/elements';
  import { offered } from './offered';
  let { video = $bindable(), audio = $bindable(), holder = $bindable(), name, tracks = [], film = {}, sound = {}, ontrack, oncues }: {
    /** The film's element, for whoever plays. */
    video?: HTMLVideoElement;
    /** The sound's element, for what is only heard. */
    audio?: HTMLAudioElement;
    /** What the film stands in. */
    holder?: HTMLElement;
    /** What plays, for whoever cannot see it. */
    name?: string;
    /** Subtitles that come as files. They are read, never drawn: the words go to whoever shows them. */
    tracks?: { index: number; url?: string; label: string; language?: string | null }[];
    /** What the film's element is to hear of, like `onplaying`. */
    film?: HTMLVideoAttributes;
    /** The same for the sound. */
    sound?: HTMLAudioAttributes;
    /** A file of subtitles came, or did not. */
    ontrack?: (index: number, how: 'loaded' | 'failed') => void;
    /** Other words are being said now. */
    oncues?: () => void;
  } = $props();
</script>

<div class="reel" aria-hidden="true" bind:this={holder} {@attach offered(video)}>
  <video bind:this={video} aria-label={name} playsinline preload="metadata" tabindex="-1" {...film}>
    {#each tracks as track (track.url)}<track kind="subtitles" src={track.url} data-subtitle-index={track.index} srclang={track.language ?? 'en'} label={track.label}
      onload={() => ontrack?.(track.index, 'loaded')} onerror={() => ontrack?.(track.index, 'failed')} oncuechange={oncues} />{/each}
  </video>
  <audio bind:this={audio} aria-label={name} preload="metadata" {...sound}><track kind="captions" /></audio>
</div>

<style>
  /* It takes no room and nobody sees it. Its frames keep coming all the same, for whoever mirrors it. */
  .reel { position: fixed; inset: 0 auto auto 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none; }
  video { display: block; width: 100%; height: 100%; }
  /* Someone points at its picture, and it lies over that for the button a browser puts on it. See `offered.ts`. Its words are said elsewhere. */
  .reel:global([data-over]) { visibility: visible; }
  .reel:global([data-over]) > video { box-sizing: border-box; border: 0 solid transparent; object-fit: none; }
  .reel:global([data-over]) > video::cue { visibility: hidden; }
</style>
