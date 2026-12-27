# Faces

<!-- options: written by `bun run docs`, from the piece itself -->

Everyone as a small stack of faces, the one in use on top. Opened, the same faces go to a dial you can turn: drag it, flick it, use the arrow keys or press a face. Closed again, they land back in the stack. Each is a circle, and answers like a `Card`. A press only looks at someone: what goes in as them, like a button or a PIN, stands under it. Or they go somewhere else: `fan` puts everyone next to each other, `wheel` below each other with their names, and on `drift` they gather like a `Crowd` and make room for each other. It fills what it is in, and leaves room for nothing else: the stack stands in the top left corner, what it opens to one control lower.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `people` | `Person[]` | required |  |
| `value` | `string` | required | The id of the one in use. |
| `as` | `'dial' \| 'fan' \| 'wheel' \| 'drift'` | `'dial'` | Where the stack opens to. A dial and a wheel are turned until the right one is in the middle, on the others every face is there to press. |
| `open` | `boolean` | `false` |  |
| `near` | `boolean` | `false` | Lets the stack spread a little, when what opens it is under the pointer. |
| `whole` | `boolean` | `false` | For a screen of its own: larger, and no stack to go back to. A dial has two on either side then. Keep it `open`. |
| `front` | `string` | `$bindable(value)` | The id of the one who is looked at: in the middle of the dial or the wheel, picked on a `fan`, the largest on `drift`. |
| `asks` | `string` |  | The id of the one who has to say something first, like a PIN. On a `fan` that one goes to the middle and the others leave. |
| `label` | `string` | required | What a screen reader calls the dial. |
| `away` | `boolean` |  | The one in use is somewhere else for now. Its place is kept. |
| `top` | `HTMLElement` | `$bindable()` | The face of the one in use, for what has to start or end where it is. |
| `high` | `number` | `$bindable(0)` | How high it is what it opens to, in px, for what stands under it. |
| `onopen` | `() => void` | required | The stack was pressed. |
| `onpick` | `(id: string) => void` |  | A face was pressed, and is looked at now. Leave it out where a button under it does the rest. |

<!-- /options -->

## Use

Usually through `Switcher`, which gives it a name, a status and a PIN.

```svelte
<Faces {people} value={me} {open} bind:front label="Profiles" onopen={show} onpick={pick} />
```

It never changes who is in use. Turning it or pressing a face only looks at someone: `front` is who. Put what goes in as them under it, a button or a PIN, so nobody is someone else by a slip. Three faces show at a time. With more than four people the dial goes round, with fewer it has two ends.

The stack and the dial are the same faces, so opening it moves them there, on carry. Each is a circle in a [Look](Look.md), so it answers a pointer and a press like a [Card](Card.md): glass comes over it and the others step back. All sizes come from one control: a face is one high in the stack, three in the middle of the dial and half of that beside it.

`whole` is the dial for a screen of its own, on a `Stage`: five controls high in the middle, with two faces on either side and their names under them. The name in the middle is yours to write, large. A narrow screen shows one whole face on either side. It has no stack, so it is always `open`.

Someone without a `face` is the first letter of their name, or an `icon`, for someone nobody knows yet and for the place of someone new.

`as` says where the stack opens to. The faces are the same, so they fly there and back either way.

- `dial`: three next to each other, the one in the middle large. Turn it.
- `fan`: everyone in a row, or in rows of five, with their names. Who is looked at is frosted with a tick, like a picked card. `whole` makes them larger, for a few. With `asks` that one goes to the middle and the others leave.
- `wheel`: below each other with their names beside them. Drag it, flick it or use the wheel of a mouse, and it always lands on someone.
- `drift`: everyone gathers in the middle with their name and makes room for each other, moved by the same `crowd.ts` as [Crowd](Crowd.md), and `front` is the largest. Take one along and let go, and it goes back between the others. Then they lie still. In the side a finger scrolls, so there only a mouse takes one along.

`high` tells how much room it takes under the stack, for what stands there.
