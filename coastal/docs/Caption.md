# Caption

<!-- options: written by `bun run docs`, from the piece itself -->

Says one thing at the foot of the screen, with no box, like a subtitle. The rest waits its turn. It is only the words. The blur they stand on is an `Edge` in the blur layer, so the player and the hub stay clear.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | required | Everything there is to say, the newest first. |
| `above` | `boolean \| number` | `false` | Leaves the strip along the bottom free, for the player. Or this much of it, in px, like what the controls of a `FullPlayer` take. |
| `aside` | `boolean` | `false` | Leaves the right side free while it is open. Where that leaves no room at all, it waits. |
| `waits` | `boolean` | `false` | Something else stands in its place for a moment, like the time over the line of a player (`shows` of its `Hands`). It says nothing until that is gone. |
| `onleave` | `(note: NoteContent, sent: boolean) => void` | required | This one has been said, or was sent away by hand, and then `sent` is true. Take it out of `notes`. |
| `saying` | `NoteContent` | `$bindable()` | The one on screen right now, to pass on to the `Edge` it stands on. |
| `stands` | `number` | `$bindable(0)` | How high it is, in px, to pass on as well. |

<!-- /options -->

## Use

For what is worth interrupting: an invite for right now, a plan that is about to start, how near an award is, anything said over the player or a film. It goes in the toast layer, and its `Edge` in the blur layer:

```svelte
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!said} above={playing} {stands} art={said?.art} />{/snippet}
{#snippet toast()}<Caption notes={notes} above={playing} aside={hub} onleave={remove} bind:saying={said} bind:stands />{/snippet}
```

On a phone a [Side](Side.md) covers the blur layer. While it is open there, give it an `Edge` of its own through `over`, and `above` to the caption, so the foot of the side stays free.

With `by="focus"` the blur, the dark and the picture come and go together with the words: the page goes out of focus as the words come into it.

The words have no glass, so they stand still under a hand. Only the buttons on them lift, give and spring back.

It says one note at a time and shows how many wait. It holds still under a pointer or the keyboard, and while the tab is out of sight. Escape or a pull down sends it away. How long it stays comes from the note (`stays`).

Over a player it `waits` while someone is on the line, with `waits={hands.shows}`: the time and the picture of that place stand where it does. It goes out of focus and comes back after, and a note with `stays` has its whole time again.
