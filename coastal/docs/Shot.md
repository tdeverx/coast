# Shot

<!-- options: written by `bun run docs`, from the piece itself -->

A picture to press, as big as what it stands in, for a chart whose marks are things to do. It answers a hand like any picture. Whatever is not the one is under the shade, and the chosen one has the ink's line round it, as in every chart.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  |  |
| `label` | `string` | required | What it is and what a press does, for a screen reader. |
| `on` | `boolean` | `false` | It is the chosen one: the ink's line goes round it. |
| `back` | `boolean` | `false` | Another one counts, or it cannot be had: it goes under the shade. |
| `pressed` | `boolean` |  | On or off, for one that switches. |
| `disabled` | `boolean` | `false` |  |
| `onclick` | `() => void` |  |  |
| `children` | `Snippet` |  | What lies on the picture: a few words, or what covers a part of it. Nothing that can be pressed. |

<!-- /options -->

## Use

For a widget that holds a few things to press instead of being pressed as a whole. It comes from `coastal/charts`.

```svelte
<Shot art={thing.art} label={thing.name} back={tooLong} onclick={open} />
```

- `on` puts the ink's line round it and `back` puts it under the shade: the one way every chart says which.
- Its corner follows what it stands in. What is given as children lies on the picture and cannot be pressed.
