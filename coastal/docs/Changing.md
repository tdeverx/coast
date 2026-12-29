# Changing

<!-- options: written by `bun run docs`, from the piece itself -->

A few words that change where they stand, like how much is left. Only for something short: a badge, a number, a state. A number turns like a counter, past every one between. Anything else goes out of focus, like all that stands in glass. What it stands in takes the next size along with it, the way glass does.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `role` | `'title' \| 'body' \| 'small'` | `'body'` |  |

<!-- /options -->

## Use

A few words that change where they stand: how much is left, which episode, whether it is in yet. Never for a sentence, and never for something that changes many times a second. What is said in a film is [Words](Words.md).

```svelte
<Changing text={`${left} min`} role="small" />
<Button size="small" material="clear" icon="download" label={state} changes />
```

- When only numbers are different, each digit turns like a counter: past those between, up for more and down for less. What stands round them stays, or moves along.
- When a word changes too, all of it goes out of focus and the next comes into it, like everything in glass. There is nothing to pick.
- What it stands in takes the next size along with it, as with [Swap](Swap.md).
- Only the box around the words tracks that size. The letters inside keep their own measurements as they turn.
- One change at a time. What comes in while it moves waits, and only the last one is shown.
- Someone who asked for no movement gets the next words at once, and a screen reader always finds whole words.
- The badges of a [Card](Card.md) do it by themselves, a [Button](Button.md) with `changes`.
