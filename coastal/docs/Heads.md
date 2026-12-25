# Heads

<!-- options: written by `bun run docs`, from the piece itself -->

Several people as one: each a little behind the one before, with a clear edge between the two. The first is in front.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `faces` | `Face[]` | required |  |
| `upright` | `boolean` | `false` | Under each other instead of side by side. |
| `behind` | `boolean` | `false` | Someone stands right before them, as an `Avatar` as high as they are: the first goes behind that one too. |
| `small` | `boolean` | `false` | As high as an icon, to stand in a line of small text. |

<!-- /options -->


## Use

A few people who belong together: a party in the pill, who a note is from, friends on a card, who reacted to a message. Wherever faces stand close, they do it with this.

```svelte
<Heads faces={[june, rowan]} />
```

The first is in front, and every next one is cut out round the one before, status dot and all, so they can stand on any glass. For more than two or three, hand the first few and write how many more there are beside them.

In the `Pill` yours is in front: hand the others with `behind`, and they go behind your picture. They need to be as high as it is.
