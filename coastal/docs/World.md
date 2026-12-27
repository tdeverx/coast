# World

<!-- options: written by `bun run docs`, from the piece itself -->

A place many titles belong to, as one thing to open: a world with its titles going round it, two worlds where they meet, or a network or a studio as a wall of what it has made, seen through its name. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Of the world or the network, or of the title two worlds meet in. |
| `line` | `string` |  |  |
| `arts` | `string[]` | required | For a `planet`, a `circle` or `wheels` the wide picture of the world and then its posters, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. |
| `more` | `() => Promise<string[]>` |  | More posters for all but a `meet`, asked for once it is pointed at. Without it, it goes on with the ones it has. |
| `as` | `'planet' \| 'circle' \| 'wheels' \| 'meet' \| 'wall'` | `'planet'` | `planet`: the world turns, and its titles are in orbit, before it and then behind it. Every planet has an orbit of its own, another one each time. `circle`: they go round its name. `wheels`: they turn past each other behind its name. `wall`: through the letters of its name. Pointed at, the name goes and the wall scrolls for as long as that lasts, with any of its posters coming in. |
| `onclick` | `() => void` |  |  |

<!-- /options -->

# World

<!-- options -->

## Use

The `wall` is approved, for networks and studios, and the `planet` for universes. The others are concepts. For a universe or a network in a row, where a [Card](Card.md) is one title and a [Deck](Deck.md) a few that belong together.

```svelte
<World name="Tidewater" line="9 movies, 3 shows" arts={[world.wide, ...titles.map(({ tall }) => tall)]} onclick={open} />
<World as="meet" name={film.name} line="Tidewater meets Northern" arts={[film.wide, tidewater.wide, northern.wide]} onclick={open} />
<World as="wall" name="Harbour" line="14 shows, 9 movies" arts={posters} onclick={open} />
```

- `planet`, `circle` and `wheels` are three takes on one thing, a world with its titles going round it; the `planet` is the one that was picked. It needs a `Section` with `size="large"`, or its titles are too small to know.
- A `wall` and `wheels` have their name under them as well, because the one on them is gone while they are pointed at.
- It scrolls while it is pointed at, those beside each other in opposite ways, and what comes in is any poster that is not on it already. Give it `more` for others than the six it begins with: they are only asked for when someone points at it. For whoever asked their device for less movement it stands still.
- It is drawn, since glass sets straight what leans. With a picture from a place that does not let it be read, the wall is there without the glass.
