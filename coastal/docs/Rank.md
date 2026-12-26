# Rank

<!-- options: written by `bun run docs`, from the piece itself -->

A place in a row, for the one `Card` in it: which number it is, and how the row shows that. It is only what stands round the card. The card stays the same card.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `place` | `number` |  | Which one it is, or a day of the month. Without it the card only takes its size or its room from here. |
| `as` | `'window' \| 'step' \| 'tuck' \| 'votes' \| 'line'` | `'window'` | `window`: a number as large as the card, with a picture showing through it. `step`: the card is as large as its `size`, with the number under it. `tuck`: each card lies over the one before, with its number on what is left to see. `votes`: whoever chose it stands on top. `line`: the number before a card that is a line. |
| `art` | `string` |  | What shows through the number. |
| `label` | `string` |  | A few words with the number, like the name, or which month. |
| `size` | `number` | `1` | How large the card is, where 1 is as large as any in this row. Only for `step`. |
| `faces` | `Face[]` | `[]` | Who chose it. |
| `spans` | `boolean` | `false` | As high as all the lines of a row that has several. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

## Use

A concept, not approved. Stands round a [Card](Card.md) in a row, and says which one it is. The card keeps its look, its badges and its size.

```svelte
<Section title="Top 10 this week">{#each titles as title, i}<Rank place={i + 1} art={title.wide}><Card look="stage" name={title.name} art={title.tall} /></Rank>{/each}</Section>
<Section title="Your friends’ top 10" foot>{#each titles as title}<Rank as="votes" faces={title.faces}><Card look="stage" name={title.name} art={title.tall} /></Rank>{/each}</Section>
```

- `window` is also for a date: hand it the day, and the month or weekday as `label`.
- `step` and `votes` are not as high as each other, so their `Section` is `foot`.
- `line` holds a `Card` with `place="side"`, in a `Section` with `high`. One that `spans` stands before them as high as all of them.
- In a `tuck` the cards take `look="spot"`. Glass over a card keeps drawing the one that has just moved off it.
