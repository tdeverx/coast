# Mirror

<!-- options: written by `bun run docs`, from the piece itself -->

The picture of a film that plays somewhere else, like in a `Reel`. It fills what it stands in, cut to fit, or with all of it in sight. Several can show the same film at once, so its picture can go from one place to another and play on.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `of` | `HTMLVideoElement` |  | The film to show. |
| `whole` | `boolean` | `false` | All of it in sight, with room left over where its shape differs. Without it, it is cut to fill. |
| `onshape` | `(ratio: number) => void` |  | How wide it is for its height, once the film says so. |

<!-- /options -->



## Use

Where a film that plays in a `Reel` is to be seen. `Player` and `FullPlayer` make one themselves when they get `reel`.

```svelte
<Mirror of={video} whole onshape={(ratio) => (shape = ratio)} />
```

- It fills what it stands in. Cut to fit as it comes, or with all of it in sight with `whole`.
- Until the film has a first picture there is nothing of it, so what is under it shows, like its still.
- In Safari it draws a picture only once the film tells of it. Asking a film that is still loading or jumping can stop the whole page in Safari.
- After a jump while the film stands still, Safari can keep the picture from before it. The film then goes back a tenth of a second, at most three times, which brings the right one.
- Several can show the same film at once. The glass over it follows it, as with any picture.
- A film that runs for a second in Safari and tells of no picture, like that of a guest in a party, is not drawn at all. The film itself then goes to the largest mirror, and back to its `Reel` when that is gone. The glass does not see it there.
- A film from a server that does not allow its pictures to be read is still shown. Only the glass over it cannot bend it.
