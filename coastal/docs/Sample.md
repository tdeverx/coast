# Sample

<!-- options: written by `bun run docs`, from the piece itself -->

One theme in `Themes`: three rounds, each really made of one of its materials, over one picture that shows only through them. Far from the screen there is only the picture.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `theme` | `Theme` | required |  |
| `art` | `string` | required | What shows through the rounds. |
| `on` | `boolean` | `false` | It is the one in use. |
| `onpick` | `() => void` | required |  |

<!-- /options -->

## Use

One theme in [Themes](Themes.md), which draws it. By itself it is for a place that shows only the one in use.

Three rounds: the secondary material on top, the primary and what comes up under a finger below. The picture shows only through them, and the name stands under them with a tick when it is the one in use.

```svelte
<Sample name="Lagoon" {theme} art={picture} on onpick={open} />
```
