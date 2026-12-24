# Dock

<!-- options: written by `bun run docs`, from the piece itself -->

Stands one thing in its layer, one panel wide and always the same distance from the edge.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'bottom' \| 'center' \| 'left' \| 'top'` | required | Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. |
| `wide` | `boolean` | `false` | From edge to edge instead of one panel wide. |
| `above` | `boolean` | `false` | Leaves the strip along the bottom free, for the player. |
| `shade` | `boolean` | `false` | Darkens everything behind it, for a dialog. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For a player, a dialog, a toast: one thing standing in its layer.

```svelte
<Dock at="bottom" wide><Surface material="glass" size="row">…</Surface></Dock>
```

A toast uses `above`, so it never covers the player. A dialog uses `shade`.
