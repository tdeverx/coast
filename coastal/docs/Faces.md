# Faces

<!-- options: written by `bun run docs`, from the piece itself -->

Everyone as a small stack of faces, the one in use on top. Opened, the same faces go to a dial you can turn: drag it, flick it, use the arrow keys or press a face. Closed again, they land back in the stack. It fills what it is in, and leaves room for nothing else: the stack stands in the top left corner, the dial one control lower.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `people` | `Person[]` | required |  |
| `value` | `string` | required | The id of the one in use. |
| `open` | `boolean` | `false` |  |
| `near` | `boolean` | `false` | Lets the stack spread a little, when what opens it is under the pointer. |
| `whole` | `boolean` | `false` | For a dial that has the whole screen: larger, with two on either side and no stack to go back to. Keep it `open`. |
| `front` | `string` | `$bindable(value)` | The id of the one in the middle of the dial. |
| `label` | `string` | required | What a screen reader calls the dial. |
| `away` | `boolean` |  | The one in use is somewhere else for now. Its place is kept. |
| `top` | `HTMLElement` | `$bindable()` | The face of the one in use, for what has to start or end where it is. |
| `onopen` | `() => void` | required | The stack was pressed. |
| `onpick` | `(id: string) => void` | required | A face on the dial was pressed. |

<!-- /options -->

## Use

Usually through `Switcher`, which gives it a name, a status and a PIN.

```svelte
<Faces {people} value={me} {open} bind:front label="Profiles" onopen={show} onpick={pick} />
```

It never changes who is in use by itself, it says who was picked. Turning the dial only looks around: `front` is who is in the middle. Three faces show at a time. With more than four people the dial goes round, with fewer it has two ends.

The stack and the dial are the same faces, so opening it moves them there, on carry. A face answers a pointer and a press with the same tint as glass. All sizes come from one control: a face is one high in the stack, three in the middle of the dial and half of that beside it.

`whole` is the dial for a screen of its own, on a `Stage`: five controls high in the middle, with two faces on either side. It has no stack, so it is always `open`.
