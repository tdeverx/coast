# Sample

<!-- options: written by `bun run docs`, from the piece itself -->

One theme in `Themes`: a picture with a few small pieces on it that are really made of it. Far from the screen there is only the picture.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `theme` | `Theme` | required |  |
| `art` | `string` | required | What the pieces stand on. |
| `shape` | `'wide' \| 'square'` | `'wide'` | As wide as a still, or square, with more of the picture between its pieces. |
| `on` | `boolean` | `false` | It is the one in use. |
| `large` | `boolean` | `false` | Its pieces as large as on a page. |
| `onpick` | `() => void` | required |  |

<!-- /options -->

## Use

One theme in [Themes](Themes.md), which draws it. By itself it is for a place that shows only the one in use.

```svelte
<Sample name="Lagoon" {theme} art={picture} on onpick={open} />
```
