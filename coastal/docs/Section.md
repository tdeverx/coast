# Section

<!-- options: written by `bun run docs`, from the piece itself -->

One titled part of a page. A row runs past both edges and starts and stops on them, a list fills the width in columns, and a whole one is as wide as the page.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required |  |
| `href` | `string` |  | The whole of it is there, and the title leads to it. |
| `list` | `boolean \| 'whole'` | `false` | As many columns one panel wide as fit, all in view, instead of a row that scrolls. `whole`: one column, for things that place themselves. |
| `instead` | `Snippet` |  | Stands in its place while there is nothing in it: a `Waiting`, or an `Empty` that says why. Another snippet is another thing, so it comes into focus as the one before goes. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

One row of a page. Put any pieces in it, they line up and scroll together.

```svelte
<Section title="Carry on">{#each titles as title}<Card shape="wide" art={title.art} name={title.name} />{/each}</Section>
```

`list` is for rows, like notes or settings: all of them in view, in as many columns as fit.

`list="whole"` is one column as wide as the page, for what places itself, like a few `Stack`s.

With `href` the title leads to the whole of it, and a quiet arrow says so.

`instead` stands in the place of the row while there is nothing in it: a [Waiting](Waiting.md) with the shape of its cards, or an [Empty](Empty.md) that says why. The title stays. Take it away and the cards come into focus.

```svelte
<Section title="Carry on" instead={loading ? waiting : undefined}>…</Section>
```
