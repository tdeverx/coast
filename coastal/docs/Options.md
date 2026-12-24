# Options

<!-- options: written by `bun run docs`, from the piece itself -->

Gives whatever is in it a menu of its own, on a right click, a long press or the menu key.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `menu` | `Snippet` | required | `Cell`s. The same ones as behind the button that opens them, if there is one. |
| `children` | `Snippet` | required |  |

<!-- /options -->

# Options

## Use

```svelte
<Options label={film.name} menu={actions}><Media art={film.poster} name={film.name} /></Options>
```

The same menu as the button that offers it, on a right click, a long press or the menu key. Never the only way to something: someone may not know it is there.
