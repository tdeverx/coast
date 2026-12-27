# Menu

<!-- options: written by `bun run docs`, from the piece itself -->

Choices and actions that come up next to what was pressed. `Button`, `Cell` and `Options` open one by themselves, and `Frame` draws it in the menu layer. A cell with a menu of its own opens that on top, as wide and in the same glass, and the one it came from goes under it.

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
- It stands under what opened it, or over it when there is more room, and always on the screen. It shows everything in it for as long as the screen is high enough: where neither side is, it moves over what opened it. Only one higher than the screen scrolls.
- One on top that is higher than there is room for glides to where it fits, and back when it goes.
- A cell with a `menu` of its own opens that on top: its own glass, as wide as the one it came from, with a line back at the top. The one it came from goes under it whole, one `nest` back, a little smaller with everything in it, and as quiet as what cannot be used. A press on what still shows of it goes back to it.
- A line with only things to press in it, like stars, reactions or what to keep, is a `Cell` with `only`.
- What is pressed closes it. A cell with `keeps`, a button with `pressed` and one that stops its press (`event.preventDefault()`), like a step up or down, leave it open.
- Up, down, Home and End go through it, letters go to what starts with them, right goes in, left goes back, Escape goes back or closes. The keyboard then stands where it was.
- The first press beside it only closes it.
- A [Divider](Divider.md) sets its groups apart.
