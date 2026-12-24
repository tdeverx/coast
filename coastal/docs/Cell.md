# Cell

<!-- options: written by `bun run docs`, from the piece itself -->

One line in `Cells`: what it is on the left, what it says or does on the right. A control at its end takes its name from it, and a press anywhere on the line.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `icon` | `IconName` |  |  |
| `art` | `string` |  | A small picture in front, in place of the icon. |
| `line` | `string` |  | One line under the label. |
| `value` | `string` |  | What it is set to, quietly on the right. |
| `opens` | `boolean` | `false` | Leads to more, and says so with an arrow. |
| `pressed` | `boolean` |  | The one chosen in a list. It gets a tick, and no tint. |
| `disabled` | `boolean` | `false` |  |
| `busy` | `boolean` | `false` |  |
| `danger` | `boolean` |  | Takes something away or cannot be undone. |
| `tone` | `'success' \| 'warning' \| 'info' \| 'danger'` |  | How it went, in its icon. Only next to words that say it too. |
| `hint` | `string` |  | A few words more, shown when a pointer rests on it. |
| `href` | `string` |  | Goes there: a real link. |
| `away` | `boolean` | `false` | That is outside the app, and it says so. |
| `menu` | `Snippet` |  | `Cell`s that come up next to it. In a menu they take its place, with a way back. |
| `keeps` | `boolean` | `false` | In a menu: it stays open after this, for something that is ticked on and off. |
| `one` | `boolean` | `false` | The buttons at its end exclude each other: once one is on, the others step back. |
| `details` | `Snippet` |  | More lines that open right under it, in the same glass. |
| `open` | `boolean` | `$bindable(false)` | Whether they are open. |
| `onclick` | `(event: MouseEvent) => void` |  | Makes the whole line one button. Leave it out when the line holds a control of its own. |
| `children` | `Snippet` |  | A control of its own, at the end. |

<!-- /options -->

## Use

Goes in [Cells](Cells.md).

```svelte
<Cell icon="moon" label="Sleep timer" value="Off" opens onclick={timer} />
<Cell icon="check" label="Rowan wants to join" line="Night Ferry"><Button bare material="fill" icon="check" label="Let them in" onclick={accept} /></Cell>
```

- Pointing at it and holding it tint it by the same steps as a button. Being the chosen one does not: its tick says so. The light passes through the label only.
- `value` is what it is set to. `line` says more about the label. Most need neither.
- With a control of its own at the end it has no `onclick`, because a button cannot hold a button. The control takes its name from the cell, and a press anywhere on the line goes to it: [Switch](Switch.md), [Slider](Slider.md), [Field](Field.md), [Rating](Rating.md) or a small `Button`.
- `href` makes it a link, `menu` brings up more next to it, and `details` opens more lines under it, in the same glass.
- In a [Menu](Menu.md) it is a line of that menu by itself. `keeps` leaves the menu open.
