<!--
  A trailer that plays by itself over the picture it stands on, without its black bars. Until it plays, when it stops and
  when it cannot play there is nothing of it, so what is under it is what you see. The glass over it follows it.
  While something has the whole screen over it, it lets go of its film, so nothing of it loads, and goes on from there after.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { under } from '../materials/under';
  import { filled, type Part } from './crop';
  import Mirror from './Mirror.svelte';
  let { src, part, wait = false, from = 0, play = false, stays = false, sound = false, onplay, onend, onfail, onplace, ongone }: {
    src: string;
    /** The part of it that is film, in px of the video itself. The rest are black bars, and stays outside. */
    part?: Part;
    /** Where its film is, is still being looked up. It loads, and does not start. */
    wait?: boolean;
    /** Where it starts, in seconds. */
    from?: number;
    /** Plays and is in sight. Without it, it loads and stands ready. */
    play?: boolean;
    /** Paused, it stays in sight where it is for now. Without it, what is under it comes back at once. */
    stays?: boolean;
    sound?: boolean;
    /** It has started. */
    onplay?: () => void;
    /** It has come to its end. */
    onend?: () => void;
    onfail?: () => void;
    /** Where it is, in seconds, a few times a second and when it stops. To go on from there somewhere else. */
    onplace?: (seconds: number) => void;
    /** It is out of sight again. */
    ongone?: () => void;
  } = $props();
  const { fade } = useMotion();
  let video = $state.raw<HTMLVideoElement>(), size = $state.raw({ width: 0, height: 0 }), room = $state.raw({ width: 0, height: 0 }), runs = $state(false), seen = $state(false), hidden = $state(false), empty = $state(false);
  /** Where it was when it let go of its film. */
  let left: number | undefined;
  const place = $derived(filled(size, room, part)), ready = $derived(!!place && !wait && !empty);
  const shows = $derived((play && runs) || (stays && seen));

  const measure: Attachment<HTMLElement> = (node) => resized(() => { room = { width: node.clientWidth, height: node.clientHeight }; }, node);
  const covered: Attachment<HTMLElement> = (node) => under(node, (is) => { hidden = is; });
  const load: Attachment<HTMLVideoElement> = (node) => {
    video = node; left = undefined;
    // Told to the element itself, or a browser may hold back one that starts without being asked.
    node.muted = untrack(() => !sound);
    // Safari lets no one read the frames of a film given inline, unless it is asked for like this.
    if (src.startsWith('data:')) node.crossOrigin = 'anonymous';
    node.src = src;
    return () => {
      untrack(tell);
      node.pause(); node.removeAttribute('src'); node.load();
      video = undefined;
    };
  };
  const stand: Attachment<HTMLElement> = (node) => {
    if (!place) return;
    for (const side of ['width', 'height', 'left', 'top'] as const) node.style[side] = `${place[side].toFixed(2)}px`;
  };
  const tell = () => { if (video && seen) onplace?.(video.ended ? 0 : video.currentTime); };

  $effect(() => { if (video) video.muted = !sound; });
  // Only once the last of it is out of sight, or it would go black on its way.
  $effect(() => {
    const node = video;
    if (!node || !hidden || seen) return;
    left = node.ended ? 0 : node.currentTime || left;
    node.pause(); node.removeAttribute('src'); node.load();
    empty = true;
    return () => { empty = false; if (video === node) node.src = untrack(() => src); };
  });
  $effect(() => {
    const node = video;
    if (!node) return;
    if (!play || !ready) return node.pause();
    let here = true;
    untrack(() => void node.play().catch(() => { if (here) onfail?.(); }));
    return () => { here = false; };
  });
</script>

<div class="trailer" aria-hidden="true" {@attach measure} {@attach covered} {@attach fade(() => shows, 'refocus', { gone: () => { seen = false; ongone?.(); } })}>
  <!-- A browser shows a film by itself, ahead of the page while that is busy, and the glass is drawn with the page. So a mirror over it shows it, drawn together with the glass. The film stays in sight under it: a browser may stop one that is hidden. -->
  <div class="film" {@attach stand}>
    <video data-lg-ignore muted playsinline preload="auto" disablepictureinpicture tabindex="-1" {@attach load}
      onloadedmetadata={({ currentTarget: node }) => { size = { width: node.videoWidth, height: node.videoHeight }; const start = left ?? from; if (start > 0 && start < node.duration - 1) node.currentTime = start; }}
      onplaying={() => { runs = seen = true; onplay?.(); }} ontimeupdate={tell} onpause={() => { tell(); runs = false; }} onended={() => { tell(); runs = false; onend?.(); }} onerror={() => { if (video?.getAttribute('src')) onfail?.(); }}></video>
    {#if seen}<div class="over"><Mirror of={video} /></div>{/if}
  </div>
</div>

<style>
  /* Nothing under the film: the glass fades each layer by itself, so a black one would darken it halfway. The film fills it. */
  .trailer { position: absolute; inset: 0; overflow: hidden; opacity: 0; visibility: hidden; pointer-events: none; }
  .film { position: absolute; }
  .over { position: absolute; inset: 0; }
  video { display: block; width: 100%; height: 100%; }
</style>
