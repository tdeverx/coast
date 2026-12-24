# Icon

<!-- options: written by `bun run docs`, from the piece itself -->

One size, one stroke: a little heavier than the text beside it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `IconName` | required |  |

<!-- /options -->

## Use

Next to text, or alone in a circle with a `label` on the surface.

```svelte
<Icon name="search" />
```

An icon is always a little heavier than the text beside it, never lighter and never set by hand. The check compares its line with the stems of `--text-body` and fails outside 10 to 25% heavier, so when the text's weight, its size or `--size-icon` moves, the stroke moves along.
