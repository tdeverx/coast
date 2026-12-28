# Kept

<!-- options: written by `bun run docs`, from the piece itself -->

Something someone keeps up, like nights in a row, as the large number of a list: a picture shows through it, with a mark for every time under it and what it is. It says how far they once came, and never less. What is missed takes nothing away.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `many` | `number` | required | How many times, at its best. Hand it the longest run there was, not the one that is going on, so it only ever grows. |
| `name` | `string` | required | What is kept up. |
| `line` | `string` |  | When it was, or something good about it. Never what is about to be lost. |
| `art` | `string` | required | What shows through the number. |
| `faces` | `Face[]` | `[]` | Who it is kept up with. |
| `marks` | `boolean` | `true` | A mark for every time under the number. Without them it is only how much, like stars that were given. |

<!-- /options -->

## Use

Approved, for a profile. Stands in a [Section](Section.md) with `foot`, one for each thing someone keeps up. Its number is the one a [Rank](Rank.md) has, and it steps back with its row in the same way.

```svelte
<Section title="What you keep up" foot steps>{#each kept as one}<Kept {...one} />{/each}</Section>
```

- `many` is the longest there was. A missed night starts a new run, and the number stays until that one is longer.
- `line` says when that was, like “In November”. No countdown, and nothing about what will be lost.
- Two or three times is not yet something someone keeps up, so leave it out until there is more. A row with none of them stays away.
- Up to sixty times there is a mark for each, after that only the number.
- Without `marks` it is only how much, like the stars two people gave the same thing. Then it may stand outside a row, in the middle of the screen.
