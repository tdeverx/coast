# Changing

<!-- options: written by `bun run docs`, from the piece itself -->

A few words that change where they stand, like how much is left. Only for something short: a badge, a number, a state. What it stands in takes the next size along with it, the way glass does.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `by` | `ChangingBy` | `'focus'` | How they give way. See `elements/changing.ts`. |
| `role` | `'title' \| 'body' \| 'small'` | `'body'` |  |

<!-- /options -->

## Use

A concept, not approved. A few words that change where they stand: how much is left, which episode, whether it is in yet. Never for a sentence, and never for something that changes many times a second. What is said in a film is [Words](Words.md).

```svelte
<Changing text={`${left} min`} role="small" by="roll" />
<Button size="small" material="clear" icon="download" label={state} changes="count" />
```

- `focus` is how everything in glass changes, and the one to start with. `roll` and `count` are for numbers: a `count` that has nothing to count goes out of focus instead.
- What it stands in takes the next size along with it, as with [Swap](Swap.md).
- One change at a time. What comes in while it moves waits, and only the last one is shown.
- Someone who asked for no movement gets the next words at once, and a screen reader always finds whole words.
- A [Button](Button.md) and a [Card](Card.md) take the same names as `changes`.
