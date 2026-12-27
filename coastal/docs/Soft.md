# Soft

<!-- options: written by `bun run docs`, from the piece itself -->

A blur of one strength that the browser draws, under a fade on the same curve as the progressive one. For a device that one is too much for. The glass sees the page without it, so what stands on it bends something sharp. With something in it that goes out of focus itself, all of it, and nothing behind it. For a picture in a round corner, which a blur of what is behind does not keep to.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | Where all of it is there. Not with something in it. |
| `words` | `boolean` | `false` | Words stand on a picture there, see `onPicture`. |
| `children` | `Snippet` |  | What goes out of focus, like a picture. |

<!-- /options -->

## Use

`Edge`, `Hero` and `Surface material="blur"` put this in the place of their progressive blur while `blurs.progressive` is off, see [Surface](Surface.md). A page does not need it by itself.

```svelte
<Soft edge="bottom" />
```

It fills what it is in, and it blurs what is behind that. It is as strong as the progressive blur is at its strongest, and only how much of it there is follows the curve, so on its way the sharp picture shows through. Nothing round it may be see-through or have a mask: the browser then blurs only what is in there. Glass on it bends the sharp page, since the glass cannot see what the browser blurs.

Give it something and that goes out of focus itself, all of it, with nothing behind it touched. A [Tile](Tile.md) does that under a name on a picture, since a blur of what is behind does not keep to a round corner. How much of it shows is up to what stands over it, like the sharp picture in a [Fade](Fade.md).

```svelte
<Soft words><img src={art} alt="" /></Soft>
```
