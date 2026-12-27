# Title

<!-- options: written by `bun run docs`, from the piece itself -->

What something is called, as large as it can be: its logo when it has one, or else its name, in the largest size that takes two lines, or one.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `logo` | `string` |  | A picture of its name, see-through round it. When it cannot be shown, the name is. |
| `as` | `'h1' \| 'h2' \| 'h3' \| 'p'` | `'h1'` |  |
| `short` | `boolean` | `false` | Where there is no height for two lines of it. |

<!-- /options -->



## Use

The name of a thing at the top of its own place, like a `Hero`. A logo can be up to two lines high. A name takes the largest of three sizes that needs no more than two lines, and only the longest end in three dots.

```svelte
<Title name="Saltglass" logo={picture} />
```
