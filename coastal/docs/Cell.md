# Cell

<!-- options: written by `bun run docs`, from the piece itself -->

One line in `Cells`: what it is on the left, what it says or does on the right.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `icon` | `IconName` |  |  |
| `line` | `string` |  | One line under the label. |
| `value` | `string` |  | What it is set to, quietly on the right. |
| `opens` | `boolean` | `false` | Leads to more, and says so with an arrow. |
| `pressed` | `boolean` |  | The one chosen in a list. It gets a tick. |
| `disabled` | `boolean` |  |  |
| `busy` | `boolean` |  |  |
| `onclick` | `(event: MouseEvent) => void` |  | Makes the whole line one button. Leave it out when the line holds a control of its own. |
| `children` | `Snippet` |  | A control of its own, at the end. |

<!-- /options -->

## Use

Goes in [Cells](Cells.md).

```svelte
<Cell icon="moon" label="Sleep timer" value="Off" opens onclick={timer} />
<Cell icon="check" label="Rowan wants to join" line="Night Ferry"><Button bare material="fill" icon="check" label="Let them in" onclick={accept} /></Cell>
```

- Pointing at it, holding it and being on tint it by the same steps as a button. The light passes through the label only.
- `value` is what it is set to. `line` says more about the label. Most need neither.
- With a control of its own at the end it has no `onclick`, because a button cannot hold a button.
