# Frames

<!-- options: written by `bun run docs`, from the piece itself -->

A row that always has one in the middle, like the frame of a film that is in front of the light. Scrolling the row, or a press on another, brings that one there. The others step back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `items` | `T[]` | required | All of them, in order. |
| `key` | `(item: T) => string` | required | What tells one from another. |
| `at` | `number` | `$bindable(0)` | Which one is in the middle, counted from 0. |
| `above` | `boolean` | `false` | Leaves the strip along the foot of the screen free, for what stands there. |
| `children` | `Snippet<[item: T, middle: boolean, bring: () => void]>` | required | Draws one, all of them as wide as each other. Hears whether it is the one in the middle, and a way to bring it there. |

<!-- /options -->

## Use

For going through many things one by one, with one always in front. What is in the middle is what the rest of the page is about.

```svelte
<Frames label="Every title" items={titles} key={({ id }) => id} bind:at>
  {#snippet children(title, middle, bring)}<Card size="small" name={title.name} art={title.tall} aside={!middle} onclick={bring} />{/snippet}
</Frames>
```

It stands well in the `row` of a [Hero](Hero.md) that shows the one in the middle. With `above` it leaves room for a line at the foot of the screen.
