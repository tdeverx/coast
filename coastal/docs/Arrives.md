# Arrives

<!-- options: written by `bun run docs`, from the piece itself -->

What is in it and says `data-arrives` comes slowly, one after the other. It starts a moment after what it stands in, so it arrives in its own time and not in that of the side it is in.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` |  | What `Side` can glide to by. |
| `waits` | `boolean` | `false` | Only made once it is about to be seen, so the glass of what is far down costs nothing until then. False again makes it at once, for when something is on its way there. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For what should be told and not just be there, like the greeting of a [Greeting](Greeting.md), and for the parts far down a long side. Say `data-arrives` on each thing that comes by itself. [Rows](Rows.md), [Cells](Cells.md) and [Titled](Titled.md) say it already.

```svelte
<Arrives waits><Rows named label="Friends" notes={friends} /></Arrives>
```

With `waits` it keeps some room and is made half a screen before it comes into sight. That is for a part with glass in it. A long list of the same thing is a [Lazy](Lazy.md). When something glides past it on its way down, take `waits` away first, or the way gets longer while it is on it.
