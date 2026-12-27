# Note

<!-- options: written by `bun run docs`, from the piece itself -->

One thing the app tells you: who or what it is about, what happened, and what you can do about it. It has no body of its own. Put it in a surface for a row, or on a blur for a caption.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `note` | `NoteContent` | required | What it says. See `elements/note.ts`. |
| `loud` | `boolean` | `false` | Says it in the size of a title, for when it is the only thing being said. |
| `more` | `number` | `0` | How many wait behind it. |
| `short` | `boolean` | `false` | Keeps the title and the line under it to one line each, for rows that are all as high. |
| `big` | `boolean \| 'tall'` | `false` | On its picture in full: who it is about at the top, and what it says at the foot in the size of a title. `tall` leaves more of the picture between the two. |
| `turned` | `boolean` | `false` | The other way round, behind a picture that stands there already: it leaves room for that at its end, and the words run up to it. |

<!-- /options -->

## Use

One content for every notification: the row in a hub or a timeline, the caption, and later the pill. The app writes a `NoteContent` once and hands the same one to all of them, so what happens to it in one place happens in the others.

```svelte
<Surface size="row" nest><Note note={note} /></Surface>
```

Only `id` and `title` are needed. The rest is there for the kinds that want it, and a kind leaves out what it has no use for:

| In a `NoteContent` | For |
| --- | --- |
| `line` | A second line |
| `faces`, `art`, `icon` | What stands in front, the first of these it has. A face can have a `status`, the dot on its edge, and goes without `art`: then its first letter stands there |
| `tone` | How it went, as the colour of the icon: `danger` for a failure |
| `done` | A download or a long job, as a ring round the picture |
| `left` | An invite that runs out. The app counts |
| `actions` | Up to two buttons. Its `tone` is what it does: `success` for a yes, `danger` for a no or for what takes something away, and none for the rest. With an `icon` it is a circle, without one it says its `text` |
| `ends` | When a row goes by itself. A pill and a caption know it from `stays`. An action that `runs`, like Undo, shows it as a tint in the button that runs out |
| `sign` | What kind of thing it is about, like a film or a game, as an icon at the end. It steps aside for `actions` |
| `open` | Where pressing the note itself goes |
| `news` | How many new things are in it, as a badge, for a row that leads to more |
| `stays` | Seconds a toast says it for. Without it, it waits |
| `own` | Anything else, made of pieces, like the week behind an award |

In a capsule one row high, like the pill, a note that starts or ends in words, a time or a count keeps 24 to the glass. One that ends in a button has as much beside it as over and under it. `tokens/ends.css` works it out, a note picks nothing.

To change what it says, hand over a new one with the same `id`. Do not make a second kind of row for a new kind of notification: use `own`, or add to `NoteContent`.

The buttons are small glass ones, in a toast and in a row alike. Said loud, as in a caption, they are a step larger like the words. All are glass, and one with a `tone` is tinted in it. A small button is still pressed over the height of a normal one.

`short` is for rows under each other: the title and the line stay on one line each and end in dots, so every row is as high as the next. A pill or a caption shows all of it.

`turned` is for a note that comes out from behind its picture, to the left: the words end at the right and leave room there for that picture, which the note does not draw.

`loading` shows empty shapes in place of the words. Hand over the real note with the same `id` and it comes into focus in the same row.
