// The film in a window of its own, over everything else on the screen, also over other apps: the browser's own picture in picture.
// The browser draws that window and its buttons. What plays stays in the `Reel`, so its picture can go there and come back while it plays on.
import { untrack } from 'svelte';

/** by hand: seconds, longer than anything is said. Its end is set when something else is */
const LONG = 3600;

export class Aloft {
  /** The film is in a window of its own now. */
  is = $state(false);
  /** This browser can do that. */
  can = $state(false);
  readonly #film: () => HTMLVideoElement | undefined;

  /** Make it while a component is being made. `film` is what a `Reel` has, `words` what is being said. */
  constructor(film: () => HTMLVideoElement | undefined, words: () => string | undefined = () => undefined) {
    this.#film = film;
    $effect(() => {
      const one = film();
      this.can = !!one && document.pictureInPictureEnabled === true && typeof one.requestPictureInPicture === 'function';
      if (!one) return;
      const stop = new AbortController(), look = () => { this.is = document.pictureInPictureElement === one; };
      for (const event of ['enterpictureinpicture', 'leavepictureinpicture']) one.addEventListener(event, look, { signal: stop.signal });
      look();
      return () => { stop.abort(); this.is = false; };
    });
    // Only the browser can write in that window, so it gets the words as its own subtitles. Chrome has no place for them there.
    let track: TextTrack | undefined, of: HTMLVideoElement | undefined;
    $effect(() => {
      const one = film(), said = words();
      if (!one || !this.is || !said) return;
      return untrack(() => {
        if (of !== one) { track = one.addTextTrack('captions'); of = one; }
        const cue = new VTTCue(Math.max(0, one.currentTime - 1), one.currentTime + LONG, said), own = track!;
        own.mode = 'showing';
        own.addCue(cue);
        return () => { own.removeCue(cue); own.mode = 'disabled'; };
      });
    });
  }

  /** Into a window of its own, or back. A browser only does it for a press or a key, and once there is a picture. */
  flip = async () => {
    try { if (this.is) await this.back(); else await this.#film()?.requestPictureInPicture(); } catch { /* It stays where it is. */ }
  };
  back = async () => { if (this.is) await document.exitPictureInPicture().catch(() => {}); };
}
