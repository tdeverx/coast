# Avatar

<!-- options: written by `bun run docs`, from the piece itself -->

Someone, as their picture in a circle, with how they are as a dot on its edge. Whoever has no picture has the first letter of their name.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `art` | `string` |  |  |
| `status` | `{ label: string; tone?: ComponentProps<typeof Dot>['tone'] }` |  | How they are, like online or busy. Without a tone the dot is an outline, without a status there is none. Say it in words too, or in the label of what this stands in. |
| `size` | `'control' \| 'fill'` | `'control'` | As high as a control, to stand in a row, or as big as the piece it is in. |

<!-- /options -->


## Use

A person in a row or in the pill. A `Note` shows its `faces` with it, status and all. In the pill hand it over as `you`, and it goes over to the side by itself. In the stack and on the dial of a `Switcher` the faces belong to `Faces`.

```svelte
<Avatar name="Morgan" {art} status={{ label: 'Busy', tone: 'danger' }} />
```

The dot is the same `Dot` as beside the word in a `Switcher`, with the same tones, so hand both the same status. The picture is cut out round it, so it can stand on anything.
