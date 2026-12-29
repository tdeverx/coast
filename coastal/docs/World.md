# World

<!-- options: written by `bun run docs`, from the piece itself -->

A place many titles belong to, as one thing to open: a world in its own colour with its titles going round it, two worlds where they meet, or a network or a studio as a wall of what it has made, seen through its logo. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Of the world or the network, or of the title two worlds meet in. |
| `line` | `string` |  |  |
| `logo` | `string` |  | Its name as a picture, for all but a `meet`. A world takes its colour from it when it has a strong one, or else from the first picture. Without it the name is written. |
| `arts` | `string[]` | required | For a `planet` the wide picture of the world and then its posters, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. |
| `more` | `() => Promise<string[]>` |  | More posters for all but a `meet`, asked for once it is pointed at. Without it, it goes on with the ones it has. |
| `as` | `'planet' \| 'meet' \| 'wall'` | `'planet'` | `planet`: a ball in the colour of the world, with its logo inside. Its titles are in orbit, before it and then behind it. Every planet has an orbit of its own, another one each time. `wall`: through its logo. Pointed at, one goes in through a letter and the wall scrolls for as long as that lasts, with any of its posters coming in. |
| `onclick` | `() => void` |  |  |

<!-- /options -->

# World

<!-- options -->

## Use

The `wall` is approved, for networks, studios and the places of the library, and the `planet` for worlds. `meet` is a concept. For a world or a network in a row, where a [Card](Card.md) is one title and a [Deck](Deck.md) a few that belong together.

```svelte
<World name="Tidewater" logo={world.logo} line="9 movies, 3 shows" arts={[world.wide, ...titles.map(({ tall }) => tall)]} onclick={open} />
<World as="meet" name={film.name} line="Tidewater meets Northern" arts={[film.wide, tidewater.wide, northern.wide]} onclick={open} />
<World as="wall" name="Harbour" logo={harbour.logo} line="14 shows, 9 movies" arts={posters} onclick={open} />
```

- A `planet` needs a `Section` with `size="large"`, or its titles are too small to know.
- `logo` is the name as its owner draws it. On a `wall` it is cut out of the dark sheet, and light letters in a coloured box stay letters. In a `planet` it stands still in the middle of a ball. A strong colour in it is the colour of the ball. One in gold, silver, black or white leaves that to the first picture. Where it would be lost on its ball it is drawn in black or white, whichever reads better. The kit has no logos: give it the one your source knows, from a place that lets it be read.
- All of it is in the drawing itself, so glass over it sees the posters, the sheet and the logo.
- A `wall` has a shape of its own, `--shape-wall`: three times as wide as it is high. It is lower than a card, so a place is not taken for a title. It is the same for networks, studios and the places of the library. While a row of them loads, use [Waiting](Waiting.md) with `shape="wall"`.
- A `wall` has its name under it as well, because the one on it is gone while it is pointed at: it comes nearer and nearer until one is through a letter, and back the same way.
- It scrolls while it is pointed at, those beside each other in opposite ways, and what comes in is any poster that is not on it already. Give it `more` for others than the six it begins with: they are only asked for when someone points at it. For whoever asked their device for less movement it stands still.
- It is drawn, since glass sets straight what leans. With a picture from a place that does not let it be read, the wall is there without the glass.
