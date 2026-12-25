# Look

<!-- options: written by `bun run docs`, from the piece itself -->

How a picture answers and what it says about itself, whatever its shape: pointed at, held down, picked, and how far along it is. A `Card` stands its picture in one. So does anything smaller, so a face in a list and a poster on a page are one family.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `look` | `LookName` | `'lift'` |  |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` |  |
| `small` | `boolean` | `false` | It stands in a line, as high as a control. |
| `near` | `boolean` | `false` | Pointed at, or reached by keyboard. |
| `held` | `boolean` | `false` |  |
| `picked` | `boolean` |  | Whether it is one of those picked. Leave it out while nothing is being picked. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at, for a look where the rest steps back. |
| `done` | `number` |  | How far along it is, from 0 to 1. |
| `inside` | `boolean` | `false` | Its name stands in the foot of the picture, over any glass. The line under it comes up when it is pointed at. |
| `name` | `string` |  |  |
| `line` | `string` |  |  |
| `children` | `Snippet` | required | The picture: a `Media`. |

<!-- /options -->

## Use

A concept, not approved: `looks` to pick one of. [Card](Card.md) stands its picture in one, on a page and in a line. When one is picked the others go, and so does the option.

```svelte
<Look look="track" shape="circle" done={0.45} small><Media name="June" art={june.face} shape="circle" size="control" /></Look>
```

- Give it the shape of the `Media` in it, so the edge follows the picture.
- `done` runs round the edge by length, so half is half on every shape.
