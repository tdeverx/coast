# Blurred

<!-- options: written by `bun run docs`, from the piece itself -->

A picture out of focus, as a ground for something in its colours. The browser blurs the picture itself, once: a blur of what lies behind something is worked out again with every step it moves. It fills what it stands in, and that cuts it off.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required |  |
| `from` | `'top' \| 'bottom'` | `'top'` | Which end of the picture stays in sight where it is cut off. |
| `paper` | `boolean` | `false` | With a wash over it, so words and cards can stand on it. It steps back with what it stands in, which hands down `--share`. |
| `hides` | `boolean` | `false` | Nobody may see what is on it, only its colours. Glass over it draws a picture itself, without the blur, so here there is no more to it than a few dots. |

<!-- /options -->

# Blurred

<!-- options -->

## Use

The ground of something that belongs to one picture and is too often on the screen to be glass, like a [Stub](Stub.md).

```svelte
<Blurred art={film.tall} />
```

- What it stands in has its own shape and hides what goes past it.
- Words on it need a sheet between, or a [Shade](Shade.md).
