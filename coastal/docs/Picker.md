# Picker

<!-- options: written by `bun run docs`, from the piece itself -->

One or several out of a list, in one line: what is chosen stands at its end, the choices come up next to it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `icon` | `IconName` |  | Without one, the line shows the picture of what is chosen, if that can only be one. |
| `line` | `string` |  | One line under the label. |
| `long` | `boolean` | `false` | The label and the line go on over more lines instead of being cut off, like in a `Cell`. |
| `options` | `Choice[]` | required | Choices with the same `group` stand together under its name, so keep them next to each other. |
| `value` | `string \| string[] \| undefined` | required | The one that is chosen. A list means several can be, and the choices stay open. |
| `empty` | `string` | `'Choose'` | What it says while nothing is chosen. |
| `all` | `string` |  | For several that are too many to name: what it says when every one is chosen. Two or more of them are then counted. |
| `disabled` | `boolean` | `false` |  |
| `busy` | `boolean` | `false` |  |
| `name` | `string` |  | Sends it along with a form under this name. |
| `more` | `Snippet` |  | More `Cell`s under the choices, like one to type something else in. |
| `onreset` | `() => void` |  | Brings back what was chosen at first. Hand it over only while something else is: the first line of the choices then does it. |
| `onchange` | `(value: string \| string[]) => void` |  |  |

<!-- /options -->

# Picker

## Use

```svelte
<Picker icon="subtitles" label="Subtitles" options={languages} bind:value={language} />
<Picker icon="film" label="Genres" options={genres} bind:value={several} empty="Any" />
```

For more than fit in a [Segmented](Segmented.md), or when the choice is only made now and then. It is a line in `Cells`. With a list as `value` several can be chosen and the menu stays open. `more` adds cells under the choices, like one with a `Field` for a value that is not in the list.

Choices with the same `group` stand under its name. `onreset` puts a way back to the default on top of them. Without an `icon` the line shows the picture of what is chosen.
