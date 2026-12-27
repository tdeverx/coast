# Scroll

<!-- options: written by `bun run docs`, from the piece itself -->

A list too long for its panel. As tall as a panel is wide, then it scrolls.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | Read out by a screen reader when the list takes focus. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

A long list inside a panel. Pages and sides scroll by themselves and do not need it.

```svelte
<Surface material="glass" size="panel" nest><Scroll label="Layers">…</Scroll></Surface>
```
