# Sign

<!-- options: written by `bun run docs`, from the piece itself -->

An icon that shows how much, how far or when, and not only what it is about. It stands where an icon would and is as heavy as one. When what it shows changes, it glides there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `as` | `SignName` | `'pie'` |  |
| `value` | `number` | `0` | From 0 to 1. For `parts` and `count` how many, for `clock` the hour, like 22.5. |
| `of` | `number` | `1` | For `parts`: out of how many. Above eight they run together into one ring. |
| `icon` | `IconName` | `'star'` | For `fill` and `along`: which icon. |
| `size` | `'small' \| 'normal' \| 'large' \| 'title'` | `'normal'` | `title`: as high as the capitals and figures of a title beside it, and a little lighter. |
| `tone` | `'success' \| 'warning' \| 'info' \| 'danger'` |  | Its colour, by the same rule as an `Icon`. |

<!-- /options -->



## Use

An icon that shows how much, how far or when, in a badge or at the end of a line. Say it in words next to it, or in the label of what it stands in.

```svelte
<Sign value={0.62} size="small" />
<Sign as="parts" value={3} of={8} />
<Sign as="clock" value={22.5} />
<Sign as="fill" icon="star" value={0.9} />
```

- `fill` is for what gets full, like a score. `along` is for what runs from left to right, like the pages of a book.
- `size="title"` is for one among the words of a title, like a clock before its time.
- `sound` moves for as long as it is there, so only show it while something plays. It stands still for someone who asked for no movement.
