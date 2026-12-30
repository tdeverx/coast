# Field

<!-- options: written by `bun run docs`, from the piece itself -->

Something to write in: words, a number, a password, a date, a time, a file. Stands in a `Cell`, which names it, and a press anywhere on that line gets here.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `value` | `string` | `$bindable('')` | Always words. A date is kept as `2026-12-24`, a month as `2026-12`, a time as `20:30`. |
| `kind` | `'text' \| 'email' \| 'password' \| 'url' \| 'search' \| 'tel' \| 'number' \| 'lines' \| 'date' \| 'month' \| 'time' \| 'file'` | `'text'` | `lines` grows with what is written. A date is typed in words, and up and down move the part the cursor is in. |
| `label` | `string` |  | For a screen reader, when it does not stand in a `Cell`. |
| `placeholder` | `string` |  | What it says while it is empty: an example, or `Optional` when it may stay that way. |
| `note` | `string` |  | A quiet word behind it that stays, for a unit like `days`. |
| `state` | `'info' \| 'busy' \| 'good' \| 'wrong'` |  | How it is: something to know, being looked at, good, or wrong. What the browser finds wrong shows by itself. |
| `message` | `string` |  | What to say about that. |
| `rules` | `Rule[]` |  | What it has to be, each met or not. |
| `required` | `boolean` | `false` |  |
| `readonly` | `boolean` | `false` | Only to read, with a button to copy it. |
| `disabled` | `boolean` | `false` |  |
| `min` | `string \| number` |  |  |
| `max` | `string \| number` |  |  |
| `step` | `number` |  | For a time in seconds. |
| `length` | `number` |  | The most letters it takes. |
| `pattern` | `string` |  |  |
| `accept` | `string` |  | Which files, like `image/*`. |
| `autocomplete` | `FullAutoFill` |  |  |
| `name` | `string` |  | Sends it along with a form under this name. |
| `first` | `boolean` | `false` | What this is opened for, so writing starts at once. Not under a finger, where half the screen would go to the keyboard. |
| `onchange` | `(value: string) => void` |  | With every letter. |
| `ondone` | `(value: string) => void` |  | Once it is finished. |
| `onfiles` | `(files: FileList) => void` |  |  |

<!-- /options -->

# Field

## Use

```svelte
<Cell icon="mail" label="Email"><Field kind="email" bind:value={email} required /></Cell>
<Cell icon="key" label="Password"><Field kind="password" bind:value={password} state={good ? 'good' : 'info'} rules={[{ label: '12 letters', met: password.length >= 12 }]} /></Cell>
<Cell icon="calendar" label="Release"><Field kind="date" bind:value={day} min="2026-01-01" /></Cell>
<Cell icon="clock" label="Stay signed in"><Field kind="number" bind:value={days} required note="days" /></Cell>
<Cell icon="link" label="Invite"><Field readonly value={invite} /></Cell>
```

A form is a `Cells` with one of these in each line. The label is the cell's, what is written stands at the end, and a press anywhere on the line starts writing. `placeholder` is what it says while it is empty: an example of what goes there, or `Optional` when it may stay that way. `note` is a quiet word behind it that stays, and only for a unit like `days`.

- **Good or wrong.** `state` puts a sign at the end. Pressing it shows `message` and `rules`. What the browser itself finds wrong shows there too, once someone is finished with the field or sends the form. It is said there and not in the browser's own bubble, and the first one that is wrong gets the keyboard.
- **Looking something up.** With `state="busy"` the light passes through the label of its line. Someone can go on writing meanwhile.
- **Dates.** Written the way of whoever's browser it is, `24 December 2026` and `20:30` or `December 24, 2026` and `8:30 PM`. Any of those can be typed, and `2026-12-24` too. Up and down move the day, month or year the cursor is in. On a touch screen there are two buttons for that. A date is only handed on once it is one.
- **First.** What is opened to write in, like a search, takes the keyboard at once with `first`. Only one in a page, and not under a finger.
- **Password** can be shown. **Only to read** can be copied. **File** has a button and shows the names.

A phone zooms in on small letters when someone starts to write. A page on this kit turns that off with `maximum-scale=1` in its viewport, which still lets people zoom in themselves on iOS.
