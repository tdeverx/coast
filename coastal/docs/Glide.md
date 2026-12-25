# Glide

<!-- options: written by `bun run docs`, from the piece itself -->

The sheet of glass that goes from one card of a row to the next one someone points at, and takes its shape on the way. There it hands over to the glass of that card, which lies under its badges. `Section` places it with `glides`, a `Look` tells it where to go.

No options.

<!-- /options -->



## Use

A concept, not approved. `Section` places it, with `glides`, for cards with the look `glide`. Nothing else needs it, and it is `<Glide />` at the end of a row.

```svelte
<Section title="Carry on" glides>{#each titles as title}<Card look="glide" name={title.name} art={title.art} />{/each}</Section>
```

- The sheet only travels when someone goes straight from one card to another. The glass at rest belongs to the card, so its badges stay sharp on top of it.
