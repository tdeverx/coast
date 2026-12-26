# Look

<!-- options: written by `bun run docs`, from the piece itself -->

How a picture answers and says that it is picked, whatever its shape. Pointed at, a sheet of glass eases in over it while the others beside it step back. Held down, the glass gets stronger. Picked, it frosts over and holds a tick. A `Card` stands its picture in one. So does anything smaller, so a face in a list and a poster on a page are one family.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` |  |
| `small` | `boolean` | `false` | It stands in a line. There it only steps back, and the line itself answers: the rim of the glass would be most of the picture. |
| `near` | `boolean` | `false` | Pointed at, or reached by keyboard. |
| `held` | `boolean` | `false` |  |
| `picked` | `boolean` |  | Whether it is one of those picked. Leave it out while nothing is being picked. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at, so this one steps back. |
| `inside` | `boolean` | `false` | Its name stands in the foot of the picture, over any glass. The line under it comes up when it is pointed at. |
| `name` | `string` |  |  |
| `line` | `string` |  |  |
| `under` | `Snippet` |  | What lies on the picture under the glass, like the blur and the dark that words stand on. It comes over the shade of stepping back, so a blur in it reads that shade and does not get it a second time. |
| `children` | `Snippet` | required | The picture: a `Media`. |

<!-- /options -->

## Use

[Card](Card.md) stands its picture in one, on a page and in a line.

```svelte
<Look shape="circle" near={over} {picked}><Media name="June" art={june.face} shape="circle" /></Look>
```

- Give it the shape of the `Media` in it, so the glass follows the picture.
- `picked` is only there while someone picks several: with `false` it steps back, with `true` it frosts over.
