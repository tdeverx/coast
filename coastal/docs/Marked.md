# Marked

<!-- options: written by `bun run docs`, from the piece itself -->

The cards of one letter, one decade or one length. What they have in common is cut out of a picture, as large as one of them, and begins the line.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `mark` | `string` |  | A letter, a year or a number: at most five signs. Without it they begin the line themselves, like `Rank`s, which have a number each. |
| `label` | `string` |  | For a screen reader, where there is no mark. |
| `says` | `string` |  | A word over it, like what the number counts. |
| `many` | `number` | required | How many there are, which may be more than are here yet. |
| `coming` | `{ many: number; shape: 'poster' \| 'wide' \| 'square' \| 'circle' }` |  | Those that belong here now and are still on their way. Each has its room already, that of a `Card` of this shape with its name and a line under it, so nothing under the group moves when they come. |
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
- Marks of as many signs are all one size, a month like a decade. A wide one, like “May”, is never made smaller: it runs on behind the first card.
- Where not even one card fits beside its mark, like a wide one on a phone, the mark stands over them and takes only the height it needs.
- Its cards fill the width the way those of a `Section` with `list="cards"` do.
- `Rank`s have a number each, so they stand in one without a `mark`, ten at a time. They keep their usual size, since a number is as wide as it is.
- `many` is all there are. The cards may come in parts, with `onend`. Say with `coming` how many of this part are not here yet, and the group is as high as it will be from the start.
