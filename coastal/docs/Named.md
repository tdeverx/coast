# Named

<!-- options: written by `bun run docs`, from the piece itself -->

A name and the line that belongs to it, one line each. The same under a picture, beside one, and in a row.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `line` | `string` |  | What belongs to it, quieter. |
| `by` | `By` |  | Who it is about, on a line of their own: their face, their name, which leads to them, and what they did. |
| `under` | `boolean` | `false` | Under a picture: as wide as that, however long the name is. |
| `center` | `boolean` | `false` | In the middle, under something round. |
| `as` | `'span' \| 'p' \| 'h2' \| 'h3'` | `'span'` | What the name means, which changes nothing about how it looks. |

<!-- /options -->

# Named

## Use

What says what a picture is, wherever that is: `Card`, `Deck`, `World`, `Strip` and `Guide` have it under theirs, a `Card` in a line, a `Stub`, `Kept` and `Weeks` beside or above something. Take it instead of two `Text`s, so a name and its line look the same everywhere.

```svelte
<Named name="Saltglass" line="2024" under />
```

- Both are one line and end in dots. What says more than that is a `Text` or a `Cell`.
- With `under` it never makes what it stands under any wider.
- `by` is for what somebody did or sent: their face, their name, which leads to their page with `href`, and in a word or two what they did. It stands under the line, and only where the picture itself doesn't say whose it is.
