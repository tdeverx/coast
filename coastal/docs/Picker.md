# Picker

<!-- options: written by `bun run docs`, from the piece itself -->

One or several out of a list, in one line: what is chosen stands at its end, the choices come up next to it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `icon` | `IconName` |  |  |
| `line` | `string` |  | One line under the label. |
| `options` | `Choice[]` | required |  |
| `value` | `string \| string[] \| undefined` | required | The one that is chosen. A list means several can be, and the choices stay open. |
| `empty` | `string` | `'Choose'` | What it says while nothing is chosen. |
| `all` | `string` |  | For several that are too many to name: what it says when every one is chosen. Two or more of them are then counted. |
| `disabled` | `boolean` | `false` |  |
| `busy` | `boolean` | `false` |  |
| `name` | `string` |  | Sends it along with a form under this name. |
| `more` | `Snippet` |  | More `Cell`s under the choices, like one to type something else in. |
| `onchange` | `(value: string \| string[]) => void` |  |  |

<!-- /options -->

# Picker

## Use

```svelte
<Picker icon="subtitles" label="Subtitles" options={languages} bind:value={language} />
<Picker icon="film" label="Genres" options={genres} bind:value={several} empty="Any" />
```

For more than fit in a [Segmented](Segmented.md), or when the choice is only made now and then. It is a line in `Cells`. With a list as `value` several can be chosen and the menu stays open. `more` adds cells under the choices, like one with a `Field` for a value that is not in the list.
