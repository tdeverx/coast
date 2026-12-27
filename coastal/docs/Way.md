# Way

<!-- options: written by `bun run docs`, from the piece itself -->

A stop on the way through a story, for the one `Card` in it: it goes to another place when the order changes, or a line runs on from it, to one, to two or from two to one. It is only what stands round the card. The card stays the same card.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `by` | `number` | `0` | How many places further on it stands than where it comes in the row. All cards in it are as wide as each other. |
| `on` | `'next' \| 'apart' \| 'together'` |  | Where the line goes: to the next one, `apart` to the two after it, or `together` from two to one, which stands on the upper of them. |
| `spans` | `boolean` | `false` | As high as both ways. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

# Way

<!-- options -->

## Use

A concept, not approved. Stands round a [Card](Card.md) in a [Section](Section.md).

```svelte
<Way by={story ? one.further : 0}><Card … /></Way>
<Section size="large" high={2} …><Way spans on="apart">…</Way><Way on="together">…</Way><Way>…</Way><Way spans>…</Way></Section>
```

- With `by` the cards stay where they are for the keyboard and a screen reader, and are only seen in the other order.
- After one that goes `apart` the upper and the lower way take turns. The cards on them have a `caption`: the line is measured by that.
