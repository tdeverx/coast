# Screen

<!-- options: written by `bun run docs`, from the piece itself -->

A whole screen inside a page, to look at a piece that places itself at the edges of one. As wide as there is room, or as narrow as a phone. It is a page of its own in there, so everything that asks how big the screen is gets a true answer. For building only.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `src` | `string` | required | The page to show. When only what comes after the `#` changes, it hears so and does not start over. |
| `label` | `string` | required | For a screen reader. |
| `phone` | `boolean` | `false` |  |
| `width` | `number` |  | This many px wide instead, or as wide as there is room. |
| `fit` | `boolean` | `false` | Half as high, for above the options in a side. |

<!-- /options -->

## Use

A `Frame` belongs to the whole window, so there is one on a page. To show another next to it, give it a page of its own.

```svelte
<Screen src="screen.html#Pill" label="Pill" />
<Screen phone src="screen.html#Pill" label="Pill on a phone" />
<Screen width={700} src="screen.html#Pill" label="Pill where a phone ends" />
```

Each one draws its own glass, so keep them to the few that are in sight, in a [Lazy](Lazy.md). Glass of the page round it sees nothing of what is in here.
