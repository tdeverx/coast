# Bubble

<!-- options: written by `bun run docs`, from the piece itself -->

One thing someone said, in a drop of glass. It stands in a `Group`: it splits off from the glass it was said in, and flows back into it. Whoever said it stands at the edge the chat stands at, so all heads are under each other, and yours holds a tint besides. What others feel about it comes up at the other end, and the drop grows for it. While they still write it there are three dots, and the words come in their place. Answered with a reaction, its words give way to what there is to pick from, in the same glass and beside the same head, and are back once one is picked.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `line` | `ChatLine` | required |  |
| `lines` | `2 \| 3` |  | On a card only, as many lines as fit. Pressing it opens the full message. |
| `you` | `Who` |  | You, for the picture beside what you said. |
| `at` | `'left' \| 'right'` | `'left'` | The side the pictures stand at, which is the one the chat stands at. |
| `connected` | `boolean \| number` |  | One with the glass it came out of, or pulled away from it. |
| `reactions` | `Reaction[]` |  | What can be felt about it. While they are handed to it they stand in it, in place of the words. |
| `onreact` | `(sign: string) => void` |  | One of those is pressed. |
| `onreply` | `() => void` |  | Offers Reply alongside the reactions. The conversation chooses the line for Write. |
| `onedit` | `() => void` |  | Offers Edit for a line its author can change. |
| `onremove` | `() => void` |  | Takes it away for good. It stands left of the reactions, for a line that `removes`. The app asks whether they are sure. |
| `onjoin` | `() => void` |  | It has flowed back, and is out of sight. |
| `onclick` | `() => void` |  | Pressed, for a reaction to it, or to leave it at that. |

<!-- /options -->

# Bubble

## Use

Something said, in a `Group` with the glass it comes out of. `Chat` does all of that, so this is only for a chat that stands somewhere else.

```svelte
<Group><Bubble line={{ id: '1', text: 'Lights off then', from: sol }} /></Group>
```

- However many stand under each other, there is one `gap` between them.
- `at` is the side the chat stands at. The picture stands there and reactions at the other end. Without `you` your own lines have none.
- On its way out of sight it goes out of focus in a `Fade` with `blurs` round the whole `Group`, glass and words together.
- It is as wide as what it says, up to what it stands in, and has the corner of the system however long that is.
- Its words keep all of the ink although it can be pressed, since they are there to be read.
- `signs` on a line come up inside it, opposite the picture, and the glass grows for them. With `by` they have the heads of up to three who felt it, and a number once there are more.
- With `writing` there are three dots with the shimmer of what is busy, and it cannot be pressed. The words come into focus in their place, and the glass grows for them.
- What it stands in is a size container where it is narrower than a panel, so long words break within that space. A card can set `lines` for a preview. Leave it out in the conversation to show the whole message.
- For comments, pass `onreply` to choose a line to answer in `Write`. Offer `onedit` only on the author’s own lines. All three are icons, so with the reactions they fit on one line of a panel. A line with `removes` also needs `onremove`, which asks for confirmation before deleting it. Where the controls need more room the reactions wrap together below them.
