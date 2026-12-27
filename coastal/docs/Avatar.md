# Avatar

<!-- options: written by `bun run docs`, from the piece itself -->

Someone, as their picture in a circle, with how they are as a dot on its edge, and a pin on the other side for whoever is kept at the top. Whoever has no picture has the first letter of their name, on a face just like one. Pressed, it answers like a `Card`: it is a picture too.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `art` | `string` |  |  |
| `status` | `{ label: string; tone?: ComponentProps<typeof Dot>['tone'] }` |  | How they are, like online or busy. Without a tone the dot is an outline, without a status there is none. Say it in words too, or in the label of what this stands in. |
| `size` | `'control' \| 'fill'` | `'control'` | As high as a control, to stand in a row, or as big as the piece it is in. |
| `pinned` | `boolean` |  | Kept at the top, as a pin across from the dot. It comes and goes by itself, so leave it out only for someone who cannot be. |
| `label` | `string` | `name` | For a screen reader, when it can be pressed. |
| `open` | `boolean` |  | Whether what it opens is open, for a screen reader. |
| `onclick` | `() => void` |  | Makes it a button. |

<!-- /options -->


## Use

A person in a row or in the pill. A `Note` shows its `faces` with it, status and all. In the pill hand it over as `you`, and it goes over to the side by itself. In the stack and on the dial of a `Switcher` the faces belong to `Faces`.

```svelte
<Avatar name="Morgan" {art} status={{ label: 'Busy', tone: 'danger' }} />
```

The dot is the same `Dot` as beside the word in a `Switcher`, with the same tones, so hand both the same status. The picture is cut out round it, so it can stand on anything.

`pinned` is for whoever can be kept at the top: a pin across from the dot, cut out the same way. It is larger than the dot, or nobody could tell what it is. Hand it over as `false` too, so it can come and go.

With `onclick` it lifts, gives and takes the tint of a `Card`, which is a picture as well.
