# Rows

<!-- options: written by `bun run docs`, from the piece itself -->

Notes under each other, each a row of glass on the picture of what it is about. A new one pulls away from its neighbour, one that is dealt with flows back into it and the rest close up. One that says something else changes in its place.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | required | In the order they stand. Take one out and it leaves, hand over a new one with the same `id` and it changes. |
| `label` | `string` | required | What a screen reader calls them together. |

<!-- /options -->

# Rows

## Use

The short list of what is going on, in a side: a party, what someone asked for, a server that wants a look. Each one is the same `NoteContent` that the pill and the caption take, so it says the same thing everywhere.

```svelte
<Rows label="What’s going on" {notes} />
```

It only shows what it is handed. Put a note in `notes` and it pulls away from the row next to it, take it out and it flows back in and the rest close up. Hand over another one with the same `id` and what it says changes in its place, while the row and its picture stay. So an invite that is joined is still the same row, and its button is where it was.

`art` lies in the glass and runs out under the words. With `faces` those stand in front, without them a small copy of the picture does. Title and line keep to one line each, so say the thing in the title and the rest under it. A row with `open` is pressed as a whole, one without it only by its buttons.

In a [Side](Side.md) that opens, the rows arrive one after the other.

Keep it to a few rows, and let the last one lead to the page that has them all.
