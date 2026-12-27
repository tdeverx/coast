# Lineup

<!-- options: written by `bun run docs`, from the piece itself -->

Everyone next to each other with their name, for a screen that asks who you are. One row that never wraps: with more than fit it scrolls. Whoever is asked for something goes to the middle, and the others step out of the way until that is done.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `people` | `Person[]` | required | In an order that never changes, so everyone is always in the same place. |
| `label` | `string` | required | What a screen reader calls them together. |
| `asks` | `string` |  | The id of the one who has to say something first, like a PIN. |
| `columns` | `boolean` | `false` | Three beside each other and the rest under them, for a side. Then nobody moves, and whoever is asked is tinted. |
| `onlook` | `(id: string) => void` |  | Someone points at one, or got there with the keyboard. |
| `onpick` | `(id: string) => void` | required |  |

<!-- /options -->



## Use

For a screen that asks who someone is, on a `Stage`. In a side, `columns` puts three beside each other.

```svelte
<Lineup {people} label="Profiles" asks={asked} onlook={look} onpick={pick} />
```

It never changes who is in use, it says who was picked. Hand back that id as `asks` while they still have to say something, like a `Pin`: they go to the middle, on push, and the others go out of focus. Take it away and everyone is back. A face is three controls wide, lifts like a card, and answers with the same tint as everything else. Whoever has a `lock` has a key beside their name.

`Faces` is the same people as a stack or a dial, for one place that shows who you are and lets you change it.
