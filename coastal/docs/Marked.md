# Marked

<!-- options: written by `bun run docs`, from the piece itself -->

The cards of one letter, one decade or one length. What they have in common is cut out of a picture, as large as one of them, and begins the line.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `mark` | `string` | required | A letter, a year or a number: at most five signs. |
| `says` | `string` |  | A word over it, like what the number counts. |
| `many` | `number` | required | How many there are, which may be more than are here yet. |
| `art` | `string` |  | What shows through it. |
| `onend` | `() => void` |  | Its end comes near, so the next of them can be asked for. Without it while they are on their way, and it is asked again after. |
| `children` | `Snippet` | required | The `Card`s, all of one shape. |

<!-- /options -->

## Use

Not approved by itself, made for the library. One group of a long list, in a [Lazy](Lazy.md) that stands in a [Section](Section.md) with `list="whole"`.

```svelte
<Marked mark="S" many={24} art={saltglass.wide} onend={left ? more : undefined}>{#each cards as one (one.id)}<Card name={one.name} art={one.tall} onclick={open} />{/each}</Marked>
```

- Each begins on a line of its own, so a letter is always at the side.
- Its cards fill the width the way those of a `Section` with `list="cards"` do.
- `many` is all there are. The cards may come in parts, with `onend`.
