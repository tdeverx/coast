# Write

<!-- options: written by `bun run docs`, from the piece itself -->

The line of a `Chat`, where a conversation stands by itself: in a side, or on a page. The same glass and the same line to write in, with the same button nested at its end: it turns the line into reactions, and with something written it sends that. It stays where it is put and is always open. A `Chat` is the one over the screen, which comes out of a pill.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `hint` | `string` | `'Say something'` | Stands in the empty line, and says what is written to. |
| `draft` | `string` | `$bindable('')` | What is in the line. Bind it to keep a new message separate from a correction. |
| `editing` | `boolean` | `false` | The words are a correction, so the button says Save. |
| `reactions` | `Reaction[]` | `usual` | What can be felt in one press. |
| `first` | `boolean` | `false` | Takes the keyboard as soon as it is there, for a line that was opened to write in. Not under a finger, where half the screen would go to the keyboard. Only one in a page. |
| `stays` | `boolean` | `false` | Stays in sight at the foot of what scrolls while there is more of the conversation than fits, and what was said goes on under its glass. Its own place is still the end, so under a short one nothing changes. |
| `onsend` | `(text: string) => void \| boolean \| Promise<void \| boolean>` | required | Return false if the words could not be saved. They stay in the line for another try. |
| `onreact` | `(sign: string) => void` |  | Someone presses a reaction. Without it there is nothing here to feel something about, and the button is only there to send. |
| `oncancel` | `() => void` |  | Leave a reply or correction. Escape does the same. |

<!-- /options -->

# Write

## Use

A conversation that stands somewhere: what was said to a comment in a side, with this under it.

```svelte
<Group down>{#each lines as line (line.id)}<Bubble {line} />{/each}</Group>
<Write hint="Answer Sol" onsend={answer} onreact={feel} />
```

- It is the line of a `Chat`, and looks and answers like it: Enter sends, Shift with Enter starts a new line, and the button at its end sends in tinted glass once something is written.
- With nothing written that button turns the line into the reactions, in the same glass, and back.
- Without `onreact` there is nothing to feel something about, so the button is only there while there is something to send.
- It is as wide as what it stands in. For people who watch something together, over the screen, use `Chat`.
- In something that scrolls, `stays` keeps it in sight: a long conversation goes on under its glass, and at the end, or under a short one, it stands in its own place.
- `hint` says what is written to, like "Answer Sol". It is the only thing that tells two of these apart.
- `onsend` may wait for a save. While it waits, a second press cannot send the same words twice. Return `false` to keep the draft after a failed save. A successful save leaves any newer writing alone.
- A conversation can bind `draft` to the correction while `editing` and put the unfinished message back afterwards. Call `focus()` when someone selects a line. Give `oncancel` to go back with the close button or Escape.
