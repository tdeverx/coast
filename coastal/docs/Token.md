# Token

<!-- options: written by `bun run docs`, from the piece itself -->

One value of the kit, drawn: how long it is, how round, which colour, or how much ink. It reads the token itself, so it is always the value of now. For building only.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Without the dashes, like `space-gap`. |
| `as` | `'length' \| 'corner' \| 'colour' \| 'share'` | required | What kind of value it is. |

<!-- /options -->

## Use

For the values in the reference. The name comes from `tokens/tokens.css`.

```svelte
<Token name="space-gap" as="length" />
<Token name="success" as="colour" />
```

Text and card shapes are shown with [Text](Text.md), [Media](Media.md) and, for the wall, [World](World.md), which already draw them.
