<!--
  The picture of a film that plays somewhere else, like in a `Reel`. It fills what it stands in, cut to fit, or with all
  of it in sight. Several can show the same film at once, so its picture can go from one place to another and play on.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { frames } from '../materials/linked.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { vouchFor } from '../materials/liquid-glass/vendor/capture/media';
  import { pictures } from './pictures';
  import { careful, silent, stand } from './places';
  let { of, whole = false, onshape }: {
    /** The film to show. */
    of?: HTMLVideoElement;
    /** All of it in sight, with room left over where its shape differs. Without it, it is cut to fill. */
    whole?: boolean;
    /** How wide it is for its height, once the film says so. */
    onshape?: (ratio: number) => void;
  } = $props();
  const scene = useMaterialScene();
  let seen = $state(false), itself = $state(false);
  $effect.pre(() => { itself = !!of && silent.has(of); });

  const show: Attachment<HTMLCanvasElement> = (canvas) => {
    const film = of, pen = canvas.getContext('2d');
    if (!film || !pen) return;
    vouchFor(canvas);
    let last = -1;
    const draw = () => {
      const { videoWidth: wide, videoHeight: high } = film;
      if (!wide || !high || film.readyState < 2) return;
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; onshape?.(wide / high); last = -1; }
      if (film.currentTime === last) return;
      last = film.currentTime;
      // A film from somewhere that does not allow it can still be drawn, only not read back.
      try { pen.drawImage(film, 0, 0, wide, high); seen = true; } catch { /* not yet */ }
    };
    const once = () => { last = -1; draw(); };
    const gone = () => { seen = false; last = -1; pen.clearRect(0, 0, canvas.width, canvas.height); };
    const stop = new AbortController();
    if (!careful) for (const event of ['loadeddata', 'seeked', 'pause', 'playing']) film.addEventListener(event, once, { signal: stop.signal });
    film.addEventListener('emptied', gone, { signal: stop.signal });
    const still = careful ? pictures(film, once, frames, () => { silent.add(film); itself = true; }) : frames(() => { draw(); return true; });
    const glass = scene?.(), leave = glass?.addSource(canvas);
    return () => { still(); stop.abort(); leave?.(); };
  };

  const stands: Attachment<HTMLElement> = (place) => {
    const film = of;
    if (!film) return;
    const stop = new AbortController();
    const shape = () => { if (film.videoWidth && film.videoHeight) onshape?.(film.videoWidth / film.videoHeight); };
    for (const event of ['resize', 'loadedmetadata']) film.addEventListener(event, shape, { signal: stop.signal });
    shape();
    const leave = stand(film, place);
    return () => { stop.abort(); leave(); };
  };
</script>

<!-- The glass must not draw the film itself either. -->
{#if itself}<div class="place" class:whole data-lg-ignore aria-hidden="true" {@attach stands}></div>{:else}{#key of}<canvas class:whole class:seen aria-hidden="true" {@attach show}></canvas>{/key}{/if}

<style>
  canvas { display: block; width: 100%; height: 100%; object-fit: cover; visibility: hidden; }
  canvas.whole { object-fit: contain; }
  canvas.seen { visibility: visible; }
  .place { width: 100%; height: 100%; }
  .place > :global(video) { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
  .place.whole > :global(video) { object-fit: contain; }
</style>
