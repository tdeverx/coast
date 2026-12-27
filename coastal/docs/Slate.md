# Slate

<!-- options: written by `bun run docs`, from the piece itself -->

Someone who makes films, as the board that is clapped before every shot, with a few of their films on it. Its ground is a picture of theirs, blurred, like the paper of a `Stub`. Pointed at, it opens, and pressed on their name it claps shut. The cards on it stay the same cards, and answer as they do anywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `who` | `Face` | required |  |
| `line` | `string` |  | How many there are, or since when. |
| `art` | `string` |  | What its ground is made of: a picture from one of them. |
| `onclick` | `() => void` |  | Their name is pressed. |
| `children` | `Snippet` | required | A few `Card`s of theirs. |

<!-- /options -->

## Use

A concept, not approved. For directors, in a row of their own.

```svelte
<Slate who={{ name: 'Ada Finch', art: face }} line="7 movies, 5 you’ve seen" art={film.wide} onclick={open}>
  {#each films as { id, name, tall } (id)}<Card {name} art={tall} {menu} onclick={() => watch(id)} />{/each}
</Slate>
```

- Three cards: the ones of theirs the person has not seen first. More are on their own page, behind their name.
- `art` gives it its colour. It is not glass, as a [Stub](Stub.md) is not.
- Not for actors: they have their own rows.
