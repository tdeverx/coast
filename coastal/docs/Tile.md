# Tile

<!-- options: written by `bun run docs`, from the piece itself -->

One thing to pick out of many, in `Tiles`. Unlike a `Cell` it has a body of its own, as big as it matters, and the keys walk over it while the caret stays in the field: the one they are on is `lit`.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `tile` | `TileContent` | required | What it says. See `elements/tile.ts`. |
| `lit` | `boolean` | `false` | The one the keys are on. |
| `now` | `boolean` | `true` | Not one that is leaving, whose name another may have by now. |
| `onpick` | `() => void` | required |  |
| `onpoint` | `() => void` |  | The pointer is on it, to take the keys along. |
| `end` | `Snippet` |  | A control of its own, at the end. |
| `under` | `Snippet` |  | One that needs a line for itself. |

<!-- /options -->

## Use

One of [Tiles](Tiles.md), which draws it. It takes everything it says as one `TileContent`, see `elements/tile.ts`.

```svelte
<Tile tile={{ id: 'saltglass', label: 'Saltglass', line: '58 min left', icon: 'film', fit: 'row', art, done: 0.4, opens: true }} onpick={open} />
```

Give the big fit to the one that is most likely meant. Someone is a `person`, drawn as an [Avatar](Avatar.md) with their status. `bare` is for what lies outside the app. The one you are on is marked with the ink, like any other choice.

In a row with a poster or a cover the name and its line stand at the foot of the picture. Above them there is room for one `badge`, the same as on a [Card](Card.md): only for what is different for this person, or now, and left out when there is nothing to say.
