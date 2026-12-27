# Slate

<!-- options: written by `bun run docs`, from the piece itself -->

Someone who makes films, as the board that is clapped before every shot: a picture of theirs on it, their name and how many there are. Pointed at, it opens, and pressed it claps shut. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `who` | `Face` | required |  |
| `line` | `string` |  | How many there are, or since when. |
| `art` | `string` | required | A wide picture from one of them. |
| `onclick` | `() => void` |  |  |

<!-- /options -->

## Use

A concept, not approved. For directors, in a row of their own.

```svelte
<Slate who={{ name: 'Ada Finch', art: face }} line="7 movies, 5 you’ve seen" art={film.wide} onclick={open} />
```

- The picture is from the film of theirs the person liked best.
- Not for actors: they have their own rows.
