# Page

<!-- options: written by `bun run docs`, from the piece itself -->

The scrolling page: an optional hero that runs to every edge, then sections. It owns the edges, the space between sections and the room the bar and the player need.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `hero` | `Snippet` |  |  |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Goes in the content layer. Put sections in it, and a `Hero` if the page opens on a picture.

```svelte
<Page hero={lead}><Section title="New to you">…</Section></Page>
```

It keeps the strips along the top and the foot free, for the bar and the player.
