# Note

<!-- options: written by `bun run docs`, from the piece itself -->

One thing the app tells you: who or what it is about, what happened, and what you can do about it. It has no body of its own. Put it in a surface for a row, or on a blur for a caption.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `note` | `NoteContent` | required | What it says. See `elements/note.ts`. |
| `loud` | `boolean` | `false` | Says it in the size of a title, for when it is the only thing being said. |
| `material` | `'glass' \| 'fill'` | `'fill'` | What its buttons are made of. Glass wherever it is a toast, in the pill as in a caption. A tint in a list, where many stand under each other. |
| `more` | `number` | `0` | How many wait behind it. |
| `short` | `boolean` | `false` | Keeps the title and the line under it to one line each, for rows that are all as high. |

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
| `faces`, `art`, `icon` | What stands in front, the first of these it has |
| `tone` | How it went, as the colour of the icon: `danger` for a failure |
| `done` | A download or a long job, as a ring round the picture |
| `left` | An invite that runs out. The app counts |
| `actions` | Up to two buttons. The `main` one is tinted green. With an `icon` it is a circle, without one it says its `text` |
| `open` | Where pressing the note itself goes |
| `news` | How many new things are in it, as a badge, for a row that leads to more |
| `stays` | Seconds a toast says it for. Without it, it waits |
| `own` | Anything else, made of pieces, like the week behind an award |

In a capsule one row high, like the pill, a note that starts or ends in words, a time or a count keeps 24 to the glass. One that ends in a button keeps the nested gap. `tokens/ends.css` works it out, a note picks nothing.

To change what it says, hand over a new one with the same `id`. Do not make a second kind of row for a new kind of notification: use `own`, or add to `NoteContent`.

The buttons of a toast are glass, so `Pill` and `Caption` both ask for that, and the `main` one is tinted glass. In a row they are a tint.

`short` is for rows under each other: the title and the line stay on one line each and end in dots, so every row is as high as the next. A pill or a caption shows all of it.

`loading` shows empty shapes in place of the words. Hand over the real note with the same `id` and it comes into focus in the same row.
