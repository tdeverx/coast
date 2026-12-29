# Greeting

<!-- options: written by `bun run docs`, from the piece itself -->

Someone comes back: who it greets, how long they were away, and a sentence for each thing that happened, with no box round any of it. It has a side to itself. It comes slowly, the greeting first and then one sentence after another. The one that is read has all of the ink, and that goes down along with how far they scrolled.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `hello` | `string` | required | By the time of day, like `Evening`. |
| `name` | `string` | required |  |
| `line` | `string` | required | How long it was. |
| `label` | `string` | required | What a screen reader calls the sentences together. |
| `all` | `Told[]` | required | The most pressing first. |

<!-- /options -->

## Use

What a side opens with after someone was away. It has the side to itself, with one button at the foot that ends it and leads to what the side always shows.

```svelte
<Side label="Your hub" open footed={greets} {foot}>{#if greets}<Greeting hello="Evening" name="Morgan" line="You were away a day." label="While you were away" all={told} />{:else}…{/if}</Side>
```

Each of `all` is a [Sentence](Sentence.md), the most pressing first. Keep it to what fits in a minute, and only greet when there is something to tell. It is made as it opens, so it is told from the start.
