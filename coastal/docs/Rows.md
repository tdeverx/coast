# Rows

<!-- options: written by `bun run docs`, from the piece itself -->

Notes under each other, each a row of glass on the picture of what it is about. A new one pulls away from its neighbour, one that is dealt with flows back into it and the rest close up. One that says something else changes in its place.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | required | In the order they stand. Take one out and it leaves, hand over a new one with the same `id` and it changes. |
| `label` | `string` | required | What a screen reader calls them together. |
| `named` | `boolean` | `false` | Says the label over them, where everyone reads it, like the title of `Cells`. |
| `under` | `Snippet<[note: NoteContent]>` |  | What stands under a note in its own row, like `Bars` of what it counts. `lower` says which ones have it. |
| `lower` | `(note: NoteContent) => boolean` |  | Which rows have an `under`. |

<!-- /options -->

# Rows

## Use

The short list of what is going on, in a side: a party, what someone asked for, a server that wants a look. Each one is the same `NoteContent` that the pill and the caption take, so it says the same thing everywhere.

```svelte
<Rows label="What’s going on" {notes} />
```

It only shows what it is handed. Put a note in `notes` and it pulls away from the row next to it, take it out and it flows back in and the rest close up. Hand over another one with the same `id` and what it says changes in its place, while the row and its picture stay. So an invite that is joined is still the same row, and its button is where it was.

`art` lies in the glass and runs out under the words. With `faces` those stand in front, without them a small copy of the picture does. Title and line keep to one line each, so say the thing in the title and the rest under it. A row with `open` is pressed as a whole, one without it only by its buttons. Every row lifts and gives under a hand, either way. When one comes or leaves, the rows below it go along and bounce the way they went, also those of the next `Rows` in the same side.

`big` makes a row two rows high, on its picture in full: who is in it at the top, the title and the buttons at the foot. It is for what someone is part of, like the party they are in or one they said yes to. `'tall'` is three rows high, for what is going on right now, and shows more of the picture. Both show up to six faces. What only asks something stays small. Say `false` for one that may become big, and it grows into it, and back, while the rest move along.

In a [Side](Side.md) that opens, the rows arrive one after the other.

With `named` the label stands over them, for a second list under the first, like the friends under what is going on. It looks like the title of `Cells`, so all titles in a side are the same.

`under` puts something of its own under the note in a row, for the ones `lower` picks, like who is watching as [Bars](Bars.md) under the way to the server. It lies in the same glass, and the row is still pressed as a whole.

Friends are rows too: the name in the title, what they are on under it and as the picture, and how they are on their face.

Keep it to a few rows, and let the last one lead to the page that has them all.
