# Titled

<!-- options: written by `bun run docs`, from the piece itself -->

One part of a side with its name over it, the way `Cells` and `Rows` have theirs, for what has none of its own.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required |  |
| `runs` | `boolean` | `false` | Holds a `Section` of cards: they are as high as on a page, and run on past the side and out along with the blur behind it. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

[Rows](Rows.md), [Cells](Cells.md) and [Widget](Widget.md) have their own title. This gives one to anything else, so all titles in a side are the same and stand as far from what they name.

```svelte
<Titled title="From friends" runs><Page><Section title="From friends" alone>…</Section></Page></Titled>
```

With `runs` it holds a row of cards. They are as high as on a page, where a side would have them smaller, and go on past the side to run out along with the blur behind it. The [Side](Side.md) makes room for that by itself.
