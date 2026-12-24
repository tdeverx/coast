# Button

<!-- options: written by `bun run docs`, from the piece itself -->

The one button: an icon, a word, or both. Light passes through what it says while it is pointed at, on or busy.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it says. With `bare`, only a screen reader says it. |
| `icon` | `IconName` |  |  |
| `bare` | `boolean` | `false` | The icon alone, in a circle. |
| `wide` | `boolean` | `false` | As wide as there is room. Without it, as wide as what it says. |
| `material` | `'glass' \| 'clear' \| 'fill' \| 'none'` | `'glass'` | Glass on its own, clear over a picture that should stay sharp, a fill or nothing inside glass. |
| `pressed` | `boolean` |  | On or off, for one that switches. |
| `disabled` | `boolean` |  |  |
| `busy` | `boolean` |  | Is doing it. It keeps its size and its words. |
| `connected` | `boolean` |  | One with its neighbour in a `Group`, or pulled away from it. |
| `onclick` | `(event: MouseEvent) => void` | required |  |

<!-- /options -->

## Use

```svelte
<Button icon="play" label="Play" onclick={play} />
<Button bare icon="settings" label="Settings" onclick={settings} />
<Button icon="check" label="Watched" pressed={watched} onclick={toggle} />
<Button wide icon="key" label="Switch" {busy} onclick={change} />
```

Everything that is pressed and stands on its own is one of these. A line in a list is a [Cell](Cell.md), one of a few that exclude each other is a [Segmented](Segmented.md).

| State | What happens |
| --- | --- |
| Pointed at | The glass lifts, takes one step of tint, and light passes through the words |
| Held | It stays up, stretches along with the hand, three steps of tint |
| On | Keeps one step of tint and the light |
| Busy | Quiet, with the light. It keeps its size, its words and the keyboard, and cannot be pressed again |
| Disabled | Quiet, and still |

The lift belongs to the glass, so every surface of glass that can be pressed has it. A fill stays where it is.
