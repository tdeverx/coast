# Caption

<!-- options: written by `bun run docs`, from the piece itself -->

Says one thing at the foot of the screen, with no box, like a subtitle. The rest waits its turn. It is only the words. The blur they stand on is an `Edge` in the blur layer, so the player and the hub stay clear.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | required | Everything there is to say, the newest first. |
| `above` | `boolean \| number` | `false` | Leaves the strip along the bottom free, for the player. Or this much of it, in px, like what the controls of a `FullPlayer` take. |
| `aside` | `boolean` | `false` | Leaves the right side free while it is open. Where that leaves no room at all, it waits. |
| `onleave` | `(note: NoteContent) => void` | required | This one has been said, or was sent away. Take it out of `notes`. |
| `saying` | `NoteContent` | `$bindable()` | The one on screen right now, to pass on to the `Edge` it stands on. |
| `stands` | `number` | `$bindable(0)` | How high it is, in px, to pass on as well. |

<!-- /options -->

## Use

For what is worth interrupting: an invite with a clock on it, an award, anything said over the player or a film. It goes in the toast layer, and its `Edge` in the blur layer:

```svelte
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!said} above={playing} {stands} art={said?.art} />{/snippet}
{#snippet toast()}<Caption notes={notes} above={playing} aside={hub} onleave={remove} bind:saying={said} bind:stands />{/snippet}
```

With `by="focus"` the blur, the dark and the picture come and go together with the words: the page goes out of focus as the words come into it.

It answers a hand like glass of its size does, although it has no glass: it lifts under a pointer, gives when it is pressed or pulled, and springs back (`useWhole`).

It says one note at a time and shows how many wait. It holds still under a pointer or the keyboard, and while the tab is out of sight. Escape or a pull down sends it away. How long it stays comes from the note (`stays`).
