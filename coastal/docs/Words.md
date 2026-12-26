# Words

<!-- options: written by `bun run docs`, from the piece itself -->

A few words that change where they stand, like how much is left. Only for something short: a badge, a number, a state. What it stands in takes the next size along with it, the way glass does.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `by` | `WordsBy` | `'mix'` | How they give way. See `elements/words.ts`. |
| `role` | `'title' \| 'body' \| 'small'` | `'body'` |  |

<!-- /options -->

# Words

## Use

A concept, not approved. A few words that change where they stand: how much is left, which episode, whether it is in yet. Never for a sentence, and never for something that changes many times a second.

```svelte
<Words text={`${left} min`} role="small" />
<Words text={state} by="focus" />
<Button size="small" material="clear" icon="download" label={state} changes="mix" />
```

- `mix` is the one to start with. When only a number changed, its digits roll, up for more and down for less. When a part of the words is the same, that part stays or glides to its place and the rest comes into focus. When all of it is new, all of it comes into focus, one letter after the other.
- What it stands in takes the next size along with it, as with [Swap](Swap.md).
- One change at a time. What comes in while it moves waits, and only the last one is shown.
- Someone who asked for no movement gets the next words at once, and a screen reader always finds whole words.
- A [Button](Button.md) and a [Card](Card.md) take the same names as `changes`.
