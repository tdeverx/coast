# Stub

<!-- options: written by `bun run docs`, from the piece itself -->

A ticket round the one `Card`: when someone saw it, and with whom. The stub under the holes comes a little loose when it is pointed at. The card stays the same card, and answers as it does anywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `day` | `string` | required | When it was. |
| `line` | `string` |  | Where, or at what time. |
| `faces` | `Face[]` | `[]` | Who else was there. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

# Stub

<!-- options -->
<!-- /options -->

## Use

A concept, not approved. Stands round a [Card](Card.md) in a row of what someone has seen.

```svelte
<Stub day="Fri 25 Dec" line="21:10" {faces}><Card name={film.name} art={film.tall} {menu} onclick={open} /></Stub>
```

- `faces` are only the others. Someone who saw it alone has none.
