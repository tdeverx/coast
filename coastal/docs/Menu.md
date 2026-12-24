# Menu

<!-- options: written by `bun run docs`, from the piece itself -->

Choices and actions that come up next to what was pressed. `Button`, `Cell` and `Options` open one by themselves, and `Frame` draws it in the menu layer. A cell with a menu of its own goes one deeper in the same glass, which glides to its new size.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `cells` | `Snippet` | required | What is in it: `Cell`s, and a line of `Button`s in one. |
| `from` | `() => DOMRect \| { x: number; y: number }` | required | What it stands next to, or a point. |
| `here` | `boolean` | required | It is wanted. Without it, it goes. |
| `returns` | `HTMLElement` |  | Gets the keyboard back. |
| `onleave` | `() => void` | required | Something was chosen, or it was sent away. |
| `ongone` | `() => void` | required | It is out of sight. |

<!-- /options -->

# Menu

## Use

Nobody places this one. `Button`, `Cell`, `Picker` and `Options` open it with their `menu`, and `Frame` draws it in the menu layer.

```svelte
{#snippet actions()}
  <Cell icon="plus" label="Add to a list" menu={lists} />
  <Cell icon="share" label="Share" onclick={share} />
  <Cell icon="trash" label="Remove" danger onclick={remove} />
{/snippet}
<Button bare icon="more" label="More" menu={actions} />
<!-- What it draws: <Menu label="More" cells={actions} ... /> -->
```

- Its lines stand `tight` from the glass and from each other, at every level. What is chosen has a tick and no tint.
- It stands under what opened it, or over it when there is more room, and always on the screen.
- A cell with a `menu` of its own goes one deeper in the same glass, with a line back at the top. The glass takes the new size.
- What is pressed closes it. A cell with `keeps` and a button with `pressed` leave it open.
- Up, down, Home and End go through it, letters go to what starts with them, right goes in, left goes back, Escape goes back or closes. The keyboard then stands where it was.
- The first press beside it only closes it.
