# World

<!-- options: written by `bun run docs`, from the piece itself -->

A place many titles belong to, as one thing to open: a world with its titles going round it, two worlds where they meet, or a network as a wall of what it has made. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Of the world or the network, or of the title two worlds meet in. |
| `line` | `string` |  |  |
| `arts` | `string[]` | required | For an `orbit` the world and then up to six titles, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. |
| `as` | `'orbit' \| 'meet' \| 'wall'` | `'orbit'` |  |
| `onclick` | `() => void` |  |  |

<!-- /options -->

# World

<!-- options -->

## Use

The `wall` is approved, for networks. The others are concepts. For a universe or a network in a row, where a [Card](Card.md) is one title and a [Deck](Deck.md) a few that belong together.

```svelte
<World name="Tidewater" line="9 movies, 3 shows" arts={[world.wide, ...titles.map(({ tall }) => tall)]} onclick={open} />
<World as="meet" name={film.name} line="Tidewater meets Northern" arts={[film.wide, tidewater.wide, northern.wide]} onclick={open} />
<World as="wall" name="Harbour" line="14 shows, 9 movies" arts={posters} onclick={open} />
```

- An `orbit` needs a `Section` with `size="large"`, or its titles are too small to know.
- A `wall` has the name on it, so only the line stands under it.
