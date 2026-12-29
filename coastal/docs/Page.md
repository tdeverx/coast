# Page

<!-- options: written by `bun run docs`, from the piece itself -->

The scrolling page: an optional hero that runs to every edge, then sections. It owns the space between sections and the room the bar and the player need. In a `Side`, which has that room itself, only the sections. Nothing blurs it but what comes over it, like a `Caption`.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `hero` | `Snippet` |  |  |
| `aside` | `boolean` | `false` | Leaves the right side free, for a side that stays open next to the page. Not on a screen too small for both. |
| `children` | `Snippet` |  | The sections. Without them the hero is all there is to the page, so make it a `full` one. |

<!-- /options -->

## Use

Goes in the content layer. Put sections in it, and a `Hero` if the page opens on a picture.

```svelte
<Page hero={lead}><Section title="New to you">…</Section></Page>
```

`aside` is for a page with a `Side` that stays open next to it, like a tool with its settings. The page then ends where the side begins, and makes room for it in step with the side as that comes and goes. On a screen too small for both the side goes over it.

It keeps the strips along the top and the foot free at rest, for the bar and the player. What scrolls under them stays sharp: they stand on their own glass.

In a `Side` a page is only its sections: the side has the room at both ends itself.

`top()` glides back up to the hero, for when something pressed further down changes what stands there. Bind the page to call it: `bind:this={page}`, then `page.top()`. `down()` glides to the first section, clear of the bar, for something in the hero that is about what stands there.
