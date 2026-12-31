<!--
  The picture of a film that plays somewhere else, like in a `Reel`. It fills what it stands in, cut to fit, or with all
  of it in sight. Several can show the same film at once, so its picture can go from one place to another and play on.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { frames } from '../materials/linked.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { drew, showsFilm, videoReadable, vouchFor } from '../materials/liquid-glass/vendor/capture/media';
  import { lies, looked } from './offered';
  let { of, whole = false, within, seen = $bindable(false), onshape }: {
    /** The film to show. */
    of?: HTMLVideoElement;
    /** All of it in sight, with room left over where its shape differs. Without it, it is cut to fill. */
    whole?: boolean;
    /** This is where someone looks at the film now, and they point at it while they point at something in this. A browser with a button of its own for films then shows it here. */
    within?: HTMLElement;
    /** Its picture is there. Until then, and while it has none for a moment, what lies under it can be seen. */
    seen?: boolean;
    /** How wide it is for its height, once the film says so. */
    onshape?: (ratio: number) => void;
  } = $props();
  const scene = useMaterialScene();

  const show: Attachment<HTMLCanvasElement> = (canvas) => {
    const film = of, pen = canvas.getContext('2d');
    if (!film || !pen) return;
    showsFilm(canvas);
    let last = -1, shown: CSSNumberish | null = null, fresh = true;
    const draw = () => {
      const { videoWidth: wide, videoHeight: high } = film;
      if (!wide || !high || film.readyState < 2) return;
      // A film can say it is ready and have no picture, like one that came with only its sound. Safari then waits for it for good, and the whole page with it.
      if (!film.getVideoPlaybackQuality().totalVideoFrames) return;
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; onshape?.(wide / high); last = -1; }
      // Once for each picture on the screen, or the film could go on between the glass taking it and the screen showing it.
      const screen = document.timeline.currentTime;
      // A film that is in sight itself says when it has a new picture. Out of sight a browser says that far too seldom.
      if (!fresh && film.offsetWidth && !lies(film)) return;
      if (film.currentTime === last || (last >= 0 && screen !== null && screen === shown)) return;
      last = film.currentTime;
      shown = screen;
      fresh = !film.requestVideoFrameCallback;
      // A film from somewhere that does not allow it can still be drawn, only not read back. The glass then finds that out by itself.
      if (videoReadable(film)) vouchFor(canvas);
      try { pen.drawImage(film, 0, 0, wide, high); drew(canvas); seen = true; } catch { /* not yet */ }
    };
    const once = () => { last = -1; fresh = true; draw(); };
    const gone = () => { seen = false; last = -1; pen.clearRect(0, 0, canvas.width, canvas.height); };
    const stop = new AbortController();
    for (const event of ['loadeddata', 'seeked', 'pause', 'playing']) film.addEventListener(event, once, { signal: stop.signal });
    film.addEventListener('emptied', gone, { signal: stop.signal });
    let call = 0;
    const next = () => { call = film.requestVideoFrameCallback?.(() => { fresh = true; next(); }) ?? 0; };
    next();
    const still = frames(() => { draw(); return true; });
    const glass = scene?.(), leave = glass?.addSource(canvas, draw);
    return () => { still(); stop.abort(); film.cancelVideoFrameCallback?.(call); leave?.(); seen = false; };
  };
</script>

{#key of}<canvas data-cover class:whole class:seen aria-hidden="true" {@attach show} {@attach of && within && looked(of, within)}></canvas>{/key}

<style>
  canvas { visibility: hidden; }
  canvas.whole { object-fit: contain; }
  canvas.seen { visibility: visible; }
</style>
