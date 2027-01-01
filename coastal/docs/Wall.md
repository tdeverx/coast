# Wall

<!-- options: written by `bun run docs`, from the piece itself -->

A wall of posters, leaning, as large as what it stands in: what a network or a studio has made, behind its name. It scrolls while `moves` is on, and stays where it came to.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `arts` | `string[]` | required | The posters, as many as there are. The more, the longer it takes until one comes back. |
| `moves` | `boolean` | `false` | Whether it scrolls, like while someone points at what it is the picture of. |

<!-- /options -->

## Use

Behind the name of a network or a studio at the top of its page. Hand the posters to a [Hero](Hero.md) as `wall`, which draws this in place of a picture and lets it scroll while the pointer is on it.

```svelte
<Hero titles={[{ id: 'harbour', name: 'Harbour Light', facts: ['Studio'], wall: posters }]} />
<Wall arts={posters} moves={pointed} />
```

As one thing to open in a row the same wall is a [World](World.md), or the `wall` of a large [Card](Card.md) where there is something to do with it right there.
