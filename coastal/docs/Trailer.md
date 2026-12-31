# Trailer

<!-- options: written by `bun run docs`, from the piece itself -->

A trailer that plays by itself over the picture it stands on, without its black bars. Until it plays, when it stops and when it cannot play there is nothing of it, so what is under it is what you see. The glass over it follows it. While something has the whole screen over it, it lets go of its film, so nothing of it loads, and goes on from there after.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `src` | `string` | required |  |
| `part` | `Part` |  | The part of it that is film, in px of the video itself. The rest are black bars, and stays outside. |
| `wait` | `boolean` | `false` | Where its film is, is still being looked up. It loads, and does not start. |
| `from` | `number` | `0` | Where it starts, in seconds. |
| `play` | `boolean` | `false` | Plays and is in sight. Without it, it loads and stands ready. |
| `stays` | `boolean` | `false` | Paused, it stays in sight where it is for now. Without it, what is under it comes back at once. |
| `sound` | `boolean` | `false` |  |
| `onplay` | `() => void` |  | It has started. |
| `onend` | `() => void` |  | It has come to its end. |
| `onfail` | `() => void` |  |  |
| `onplace` | `(seconds: number) => void` |  | Where it is, in seconds, a few times a second and when it stops. To go on from there somewhere else. |
| `ongone` | `() => void` |  | It is out of sight again. |

<!-- /options -->



## Use

A `Hero` has one for its title. On its own it goes over a picture, in something with a place of its own. It has no sound until it is asked to, and no buttons: whoever shows it says when it plays.

```svelte
<Trailer src={video} part={{ x: 0, y: 140, width: 1920, height: 800 }} play={shown} onend={next} />
```

`part` cuts the black bars off, so the film fills its place without being stretched. Without it, or when it cannot be right, the whole video does. While `wait` is on it loads but does not start.

A `Mirror` shows its film, not the video itself. A browser shows a video ahead of a page that is busy, and the glass over it then came after it at every cut.

While something has the whole screen over it, it lets go of its film, so nothing is loaded for what nobody sees. It keeps where it was, and goes on from there once whoever shows it says that it plays.
