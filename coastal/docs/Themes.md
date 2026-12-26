# Themes

<!-- options: written by `bun run docs`, from the piece itself -->

Themes to pick from, each as a few small pieces really made of it, on one picture for all of them. At the top left is the primary material, at the top right what comes up under a finger, and the name stands on the secondary.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `themes` | `T[]` | required | Each with an `id`, a `name` and its `theme`. |
| `value` | `string` |  | The `id` of the one in use. |
| `art` | `string` | required | What the pieces stand on, the same for all, so only the materials differ. |
| `shape` | `'wide' \| 'square'` | `'wide'` | Each one as wide as a still, or square. |
| `as` | `'side' \| 'page' \| 'row'` | `'side'` | Two beside each other in a side, larger and as many as fit on a page, or in the row of a `Section`. |
| `menu` | `Snippet<[theme: T]>` |  | `Cell`s behind a right click or a long press on one. |
| `onpick` | `(theme: T) => void` | required |  |
| `add` | `string` |  | What the place for one more says. |
| `onadd` | `() => void` |  |  |

<!-- /options -->

## Use

Give it every theme there is, on a picture that shows what the materials do: not too dark, with something to bend. Each `theme` is a `Finish` for all three materials, as `theme` in the README takes them.

```svelte
<Themes label="Themes" {themes} value={now.id} art={picture} onpick={use} add="New" onadd={add} />
```

- The pieces in it are the real ones, so a theme never looks better here than in use. Standing still they are not drawn again, and far from the screen there is only the picture.
- Picking one does not set anything by itself. Set `theme` in `onpick`.
- `menu` is for what can be done with one, like copying it. Have the same somewhere in sight too.
