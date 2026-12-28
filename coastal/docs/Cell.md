# Cell

<!-- options: written by `bun run docs`, from the piece itself -->

One line in `Cells`: what it is on the left, what it says or does on the right. A control at its end takes its name from it, and a press anywhere on the line.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `icon` | `IconName` |  |  |
| `art` | `string` |  | A small picture in front, in place of the icon. |
| `number` | `number` |  | Which one it is, in place of the icon, like a song on its record. While it is pointed at, or has the keyboard, it makes way for a sign that says a press plays it. |
| `plays` | `'now' \| 'held'` |  | With a `number`: this one is what plays, or it is on hold. Then its sign stays, and says what a press does. |
| `line` | `string` |  | One line under the label. |
| `long` | `boolean` | `false` | The line under it may take as many lines as it needs, for a few words of help. |
| `value` | `string` |  | What it is set to, quietly on the right. |
| `heading` | `boolean` | `false` | Only names the lines under it, up to the next heading. |
| `opens` | `boolean` | `false` | Leads to more, and says so with an arrow. While that stands next to it, set `open` and the line stays lit. |
| `pressed` | `boolean` |  | The one chosen in a list. It gets a tick, and no tint. |
| `disabled` | `boolean` |  |  |
| `busy` | `boolean` | `false` |  |
| `danger` | `boolean` |  | Takes something away or cannot be undone. |
| `tone` | `'success' \| 'warning' \| 'info' \| 'danger'` |  | How it went, in its icon. Only next to words that say it too. |
| `hint` | `string` |  | A few words more, shown when a pointer rests on it. |
| `href` | `string` |  | Goes there: a real link. |
| `away` | `boolean` | `false` | That is outside the app, and it says so. |
| `menu` | `Snippet` |  | `Cell`s that come up next to it. In a menu they take its place, with a way back. |
| `keeps` | `boolean` | `false` | In a menu: it stays open after this, for something that is ticked on and off. |
| `one` | `boolean` | `false` | The buttons at its end exclude each other: once one is on, the others step back. |
| `only` | `boolean` | `false` | Only what is at its end shows, spread evenly over the line: a row of stars, or of things to tick. The label is still read out. |
| `details` | `Snippet` |  | More lines that open right under it, in the same glass. |
| `open` | `boolean` | `$bindable(false)` | Whether they are open, or what it `opens`. |
| `onreset` | `() => void` |  | Brings back what it was set to at first. Hand it over only while it is set to something else: a button for it then comes up beside the label, or a line on top of its `menu`. |
| `onclick` | `(event: MouseEvent) => void` |  | Makes the whole line one button. Leave it out when the line holds a control of its own. |
| `children` | `Snippet` |  | A control of its own, at the end. |

<!-- /options -->

## Use

Goes in [Cells](Cells.md).

```svelte
<Cell icon="moon" label="Sleep timer" value="Off" opens onclick={timer} />
<Cell icon="check" label="Rowan wants to join" line="Night Ferry"><Button bare size="small" icon="check" label="Let them in" onclick={accept} /></Cell>
```

- Pointing at it and holding it tint it by the same steps as a button. Being the chosen one does not: its tick says so. The light passes through the label only.
- In a form every line is the same: its icon, its label, and at the end what is written, chosen or set.
- `onreset` is the way back to the default, and is handed over only while something else is set. It stands beside the label, so the control stays where it is. On a line with a `menu` it is the first line of that menu. Pressed in a menu, it leaves that open.
- `long` lets the `line` go on over several lines, for the help of a setting. `heading` only names what stands under it, in a long menu.
- With `details`, a `Field` in there that is not filled in right opens them when the form is sent, and gets the keyboard.
- `value` is what it is set to. `line` says more about the label. Most need neither.
- With a control of its own at the end it has no `onclick`, because a button cannot hold a button. The control takes its name from the cell, and a press anywhere on the line goes to it: [Switch](Switch.md), [Slider](Slider.md), [Field](Field.md), [Rating](Rating.md) or a small `Button`.
- `href` makes it a link, `menu` brings up more next to it, and `details` opens more lines under it, in the same glass.
- In a [Menu](Menu.md) it is a line of that menu by itself. `keeps` leaves the menu open.
- `number` is for the songs of an album, which are known by it. Pointed at, the number makes way for a play button, and so it does for the keyboard. The line itself is what is pressed, so on a phone a press plays it too. The one that `plays` keeps its sign.
- `only` leaves the icon and the label out and gives the whole line to what is at its end, each with the same share from one end to the other: a row of stars, of reactions, or of things to keep. What stands in it is as large as in the lines round it, so its buttons are the normal size, not `small`. The label is still what a screen reader says. Use it for a few things everyone knows by their sign, not to save room.
