# Mirror

<!-- options: written by `bun run docs`, from the piece itself -->

The picture of a film that plays somewhere else, like in a `Reel`. It fills what it stands in, cut to fit, or with all of it in sight. Several can show the same film at once, so its picture can go from one place to another and play on.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `of` | `HTMLVideoElement` |  | The film to show. |
| `whole` | `boolean` | `false` | All of it in sight, with room left over where its shape differs. Without it, it is cut to fill. |
| `within` | `HTMLElement` |  | This is where someone looks at the film now, and they point at it while they point at something in this. A browser with a button of its own for films then shows it here. |
| `seen` | `boolean` | `$bindable(false)` | Its picture is there. Until then, and while it has none for a moment, what lies under it can be seen. |
| `onshape` | `(ratio: number) => void` |  | How wide it is for its height, once the film says so. |

<!-- /options -->



## Use

Where a film that plays in a `Reel` is to be seen. `Player` and `FullPlayer` make one themselves when they get `reel`.

```svelte
<Mirror of={video} whole onshape={(ratio) => (shape = ratio)} />
```

- It fills what it stands in. Cut to fit as it comes, or with all of it in sight with `whole`.
- Until the film has a first picture there is nothing of it, so what is under it shows, like its still.
- A film without a picture, only its sound, is never drawn. Safari would wait for its picture for good, and the whole page with it.
- Several can show the same film at once. The glass over it is drawn with it, so at a hard cut both change in the same picture.
- A film from a server that does not allow its pictures to be read is still shown. Only the glass over it cannot bend it.
- With `within`, a browser that has a button of its own for films, like Firefox and Zen, shows it on this picture while someone points at something in there. Give it only while the picture is at rest and someone looks at it.
