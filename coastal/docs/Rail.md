# Rail

<!-- options: written by `bun run docs`, from the piece itself -->

A side when it is closed: a slim strip down the right of the screen that is always there, with the pictures and icons of what is in it. No box of its own: like the side it stands on the blur, of which a sliver stays (`Edge rail`). What is pointed at says what it is in one piece of glass beside the strip, that goes along from one to the next.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `there` | `boolean` | `true` | It is part of the screen, so the page leaves room for it. Turn it off on a phone, over a film, or for whoever does not want it. |
| `open` | `boolean` | `false` | The side it belongs to is open and has its place. |
| `top` | `NoteContent[]` | `[]` | The few that stay put above the rest, like what is going on. |
| `notes` | `NoteContent[]` | required | The ones it is about, like friends. As many as there are: they scroll, and only those in sight exist. |
| `foot` | `NoteContent[]` | `[]` | Stays put at the foot, where the side has its `corner`. |

<!-- /options -->

## Use

What a [Side](Side.md) is while it is closed: a slim strip down the right of the screen, always there. Goes in the hub layer, before the `Side`, with the same `Edge` in the blur layer behind both. `rail` tells that `Edge` to leave a sliver.

```svelte
<!-- the blur layer -->
<Edge at="right" shade shown={hub} rail={there} />
<!-- the hub layer -->
<Rail label="Your hub, closed" {there} open={hub} {top} notes={friends} {foot} />
<Side label="Your hub" open={hub} onclose={() => (hub = false)}>…</Side>
```

It has no body of its own. Pictures and icons stand straight on the blur.

Everything on it is a `NoteContent`, the same one the side shows as a row, so both say the same thing. The strip shows the first face, with its status, or else the picture, or else the icon. `news` is a dot at the icon, `done` a line round the picture. What a press does is `open`: open the side at that place. Its `actions` are not offered here, they are in the side.

What is pointed at, or reached by keyboard, says its title, its line and its picture beside the strip. That is one piece of glass: it goes along from one to the next and takes the next size, and it does not exist while nobody points. A finger does not point, so there a press opens the side at once. A screen reader hears the same words as the name of the button.

- `top` is for the few that stay put, `foot` for what the side has in its `corner`, so that button is in the same place either way.
- `notes` can be any number. They scroll between the two, and only those in sight exist.

Open the side and the strip goes out of focus while its sliver of blur widens into the whole. Close it and it comes back the same way, also when a finger pushes the side away.

A [Player](Player.md) that stays open stands where the strip begins, so the strip starts under it for that long. Nothing has to be handed over for that. One that only opens under a pointer goes over the strip for a moment.

`there` is for the page to decide: not on a phone, where the strip would take too much of the width, not over a film, and not for someone who does not want it. While it is there a `Section` and a `Hero` keep what they say and their buttons clear of it. Pictures and rows go on under it.

Its blur and its glass follow a trailer on the page, unlike those of a side, because the page goes on while the strip is there.
