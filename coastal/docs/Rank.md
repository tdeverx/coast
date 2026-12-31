# Rank

<!-- options: written by `bun run docs`, from the piece itself -->

A place in a row, for the one `Card` in it: which number it is, and how the row shows that. It is only what stands round the card. The card stays the same card. A large number is cut out of a picture, a small one is a badge on the card itself.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `place` | `number \| string` |  | Which one it is, a day of the month, or a decade. Without it the card only takes its size or its room from here. |
| `as` | `'window' \| 'step' \| 'tuck' \| 'votes' \| 'line' \| 'joined'` | `'window'` | `window`: a number nearly as large as the card, with a picture showing through it. `step`: the card is as large as its `size`. `tuck`: each card lies over the one before. `votes`: whoever chose it stands on top. `line`: the number before a card that is a line. `joined`: whoever is in this one and in the next stands between the two. |
| `art` | `string` |  | What shows through the number. |
| `label` | `string` |  | A few words over a `window`, like which month, or under who is `joined`. Over a `window` they make room for themselves when they are wider than the number. |
| `href` | `string` |  | Where the words over a `window` lead, when what begins there has a page of its own. |
| `size` | `number` | `1` | How large the card is, where 1 is as large as any in this row. For `step` and `votes`. |
| `faces` | `Face[]` | `[]` | Who chose it. |
| `spans` | `boolean` | `false` | As high as all the lines of a row that has several. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

## Use

A `window`, a `line`, and one that `spans` before lines are approved. `step` for cards that get smaller, `tuck`, `votes` and `joined` are concepts. Stands round a [Card](Card.md) in a row, and says which one it is. The card keeps its look, its badges and its size, and steps back with the rest of its row.

```svelte
<Section title="Top 10 this week">{#each titles as title, i}<Rank place={i + 1} art={title.wide}><Card name={title.name} art={title.tall} caption="inside" /></Rank>{/each}</Section>
<Section title="Your friends’ top 10" foot>{#each titles as title}<Rank as="votes" faces={title.faces}><Card name={title.name} art={title.tall} caption="inside" /></Rank>{/each}</Section>
```

- A large number is a `window`, a small one a badge on the card. Those are the only two ways a number looks. In a `line` it is a title before it.
- `window` is also for a date or a decade: hand it the day, and the month or weekday as `label`. A top ten, days and decades all use it, so they look the same.
- With `href` the words over a `window` are a bare [Link](Link.md), like the title of a show that begins there. Only when they name something with a page elsewhere: what is on the page someone is already on stays text.
- What has no number of its own stands in the group of the one before. The gap between two groups is the same as in them.
- `step` and `votes` are not as high as each other, so their `Section` is `foot`.
- `line` holds a `Card` with `place="side"`, in a `Section` with `high={4}`. One that `spans` stands before them as high as all of them.
