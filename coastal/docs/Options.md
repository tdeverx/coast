# Options

<!-- options: written by `bun run docs`, from the piece itself -->

Gives whatever is in it a menu of its own, on a right click, a long press or the menu key.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `menu` | `Snippet` | required | `Cell`s. The same ones as behind the button that opens them, if there is one. |
| `onopen` | `(is: boolean) => void` |  | Hears that it opened, or that it is gone, for what should stay as it is meanwhile. |
| `children` | `Snippet` | required |  |

<!-- /options -->

# Options

## Use

```svelte
<Options label={film.name} menu={actions} onopen={keep}><Tile {tile} onpick={open} /></Options>
```

The same menu as the button that offers it, on a right click, a long press or the menu key. `onopen` says when it is there, so what it belongs to can stay as it was meanwhile, like a `Card` does. Never the only way to something: someone may not know it is there.
