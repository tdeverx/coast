# Reel

<!-- options: written by `bun run docs`, from the piece itself -->

What plays, itself: one film and one sound, out of sight. It is made once and stays, so that what plays never stops when its picture goes from one place to another. Where it is to be seen, a `Mirror` shows it. The app plays; this only holds the two elements and passes on what they tell.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `video` | `HTMLVideoElement` | `$bindable()` | The film's element, for whoever plays. |
| `audio` | `HTMLAudioElement` | `$bindable()` | The sound's element, for what is only heard. |
| `holder` | `HTMLElement` | `$bindable()` | What the film stands in. |
| `name` | `string` |  | What plays, for whoever cannot see it. |
| `tracks` | `{ index: number; url?: string; label: string; language?: string \| null }[]` | `[]` | Subtitles that come as files. They are read, never drawn: the words go to whoever shows them. |
| `film` | `HTMLVideoAttributes` | `{}` | What the film's element is to hear of, like `onplaying`. |
| `sound` | `HTMLAudioAttributes` | `{}` | The same for the sound. |
| `ontrack` | `(index: number, how: 'loaded' \| 'failed') => void` |  | A file of subtitles came, or did not. |
| `oncues` | `() => void` |  | Other words are being said now. |

<!-- /options -->



## Use

Once, anywhere on the page, for as long as the app can play something. It is out of sight and takes no room.

```svelte
<Reel bind:video bind:audio name={title} {tracks} film={{ onplaying, onpause, ontimeupdate }} sound={{ onended }} />
<Player {playing} reel={video} … />
```

- The app plays: it sets the source on `video` or `audio`, starts, stops and seeks. The reel holds the two elements and passes on what they tell, through `film` and `sound`.
- It is never taken away while something plays. The picture is shown by a `Mirror`, which `Player` and `FullPlayer` make themselves when they get `reel`, so the film plays on while its picture goes from the small player to the whole screen and back.
- Subtitles that come as files are read here and never drawn. `oncues` says when other words are being said; the app reads them from the track and hands them on as `words`.
- `Aloft` (`elements/aloft.svelte.ts`) puts its film in a window of its own over other apps, the browser's own picture in picture, and back. Make it while a component is being made: `new Aloft(() => video, () => words)`. `can` says whether this browser does that, `is` whether it is there now, `flip` goes there and back, for a press or a key only, and `back` ends it. It draws what is said as the browser's own subtitles there. Safari and Firefox show those in the window, Chrome does not. The film stays here meanwhile, so a `Mirror` can still show it.
- Firefox and Zen put a button of their own on every film someone points at, which takes it into its own window. While someone points at the picture in a `Mirror` that has a `within`, the film lies over it, see-through and cut to that button (`elements/offered.ts`). The film never moves into a player, or it would leave that window. So the reel is written after the `Frame`: what comes later on the page lies over it. Other browsers have no such button, and nothing happens there.
