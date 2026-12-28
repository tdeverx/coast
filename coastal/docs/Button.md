# Button

<!-- options: written by `bun run docs`, from the piece itself -->

The one button: an icon, a word, or both. Light passes through what it says while it is pointed at, on or busy.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it says. With `bare`, only a screen reader says it. |
| `icon` | `IconName` |  |  |
| `sign` | `string` |  | An emoji in place of the icon, for a reaction. |
| `logo` | `string` |  | What it says as a picture, see-through round it, like the logo of a franchise. It takes the place of the icon too. Without one, or `bare`, it is said in words. |
| `bare` | `boolean` | `false` | The icon alone, in a circle that never changes shape, whatever its size and however little room there is. |
| `news` | `boolean` | `false` | A dot at the icon: there is something new behind it. Say so in the label too. |
| `count` | `number` | `0` | How many are new, in the icon itself. Only for one with room in it, like `chat`. Say it in the label too. |
| `wide` | `boolean` | `false` | As wide as there is room. Without it, as wide as what it says. |
| `size` | `'small' \| 'normal' \| 'large'` | `'normal'` | Small is for a badge or a control in a line. Large is for the one thing a screen is about. |
| `material` | `'glass' \| 'clear' \| 'fill' \| 'none'` | `'glass'` | Glass on its own, clear over a picture that should stay sharp, or nothing: then only its icon and words answer, never a background. A fill is for a badge. |
| `pressed` | `boolean` |  | On or off, for one that switches. |
| `passed` | `boolean` | `false` | Another one beside it is picked. What it says steps back until it is pointed at. For things without a second look, like an emoji. |
| `whenOn` | `Says` |  | What it shows instead while it is on. With another label the words tell it is on. |
| `disabled` | `boolean` |  |  |
| `busy` | `boolean` |  | Is doing it. It keeps the keyboard, and its size unless `whenBusy` says something else. |
| `whenBusy` | `Says` |  | What it shows instead while it is busy. |
| `danger` | `boolean` |  | Takes something away or cannot be undone. |
| `tinted` | `boolean` | `false` | Tinted glass, for the one or two actions something is about, like Join. White, or in the colour of its `tone`. Without glass only what it says is in that colour. |
| `tone` | `'success' \| 'warning' \| 'info' \| 'danger'` |  | How it went, in its icon, or in all of it when it is `tinted`. Only next to words that say it too. |
| `hint` | `string` |  | A few words more, shown when a pointer rests on it. A bare one shows its label by itself. |
| `lit` | `boolean` | `false` | Light keeps passing through it, for a badge that stands out. |
| `ends` | `Ends` |  | When it goes by itself: a tint in it runs out until then. |
| `colour` | `string` |  | The colour of its light, like one taken from a picture. |
| `changes` | `boolean` | `false` | A number in its words turns like a counter when it changes, past every one between. Anything else still goes out of focus. See `Changing`. |
| `connected` | `boolean \| number` |  | One with its neighbour in a `Group`, or pulled away from it, or held between the two. |
| `from` | `HTMLElement` |  | What it is one with while `connected`, when that is not the nearest. |
| `onjoin` | `() => void` |  | It has flowed back into what it is `connected` with. |
| `href` | `string` |  | Goes there: a real link, that opens in a new tab like any other. |
| `submit` | `boolean` |  | Sends the form it stands in. |
| `form` | `string` |  | The id of the form it sends, when it stands outside it. |
| `menu` | `Snippet` |  | `Cell`s that come up next to it when it is pressed. |
| `opens` | `'menu' \| 'dialog'` |  | What it opens, when that is not its own `menu`. |
| `open` | `boolean` |  | Whether what it opens is open. An arrow as its icon turns along. |
| `points` | `'left' \| 'down' \| 'right' \| 'up'` |  | The way its arrow points, with `left` as its icon. It turns there when that changes, like the way back that says where the page will go. |
| `controls` | `string` |  | The id of what it opens, when that is on the page. |
| `onclick` | `(event: MouseEvent) => void` |  | Without this, `href`, `submit` or `menu` it is a badge: it says something and cannot be pressed. |

<!-- /options -->

## Use

```svelte
<Button icon="play" label="Play" onclick={play} />
<Button bare icon="settings" label="Settings" onclick={settings} />
<Button icon="check" label="Watched" pressed={watched} onclick={toggle} />
<Button wide icon="key" label="Switch" {busy} onclick={change} />
<Button size="large" icon="play" label="Play" href="/watch/12" />
<Button icon="plus" label="Add to list" pressed={mine} whenOn={{ icon: 'check', label: 'In your list' }} onclick={add} />
<Button submit label="Save" {busy} whenBusy={{ label: 'Saving' }} />
<Button bare icon="more" label="More" menu={actions} />
<Button size="small" material="fill" label="4K" />
<Button size="small" material="clear" lit icon="sparkle" label="For you" />
<Button tinted tone="info" icon="friends" label="Join" onclick={join} />
```

- With very little to say, like `1`, it is a circle: it is never narrower than it is high.
- Its icon and its words change through [Swap](Swap.md) by themselves, also when `label` or `icon` is simply another one. The glass takes the new size.
- `whenOn` and `whenBusy` say what it shows then. Where the words tell that it is on, a screen reader hears only the words.
- `menu` holds the `Cell`s of a [Menu](Menu.md). `opens` and `open` are for something else it opens.
- `tinted` is for the one or two actions something is about, like the Join of a note. It holds three steps of tint and answers on top of them. With a `tone` the tint and the words are in that colour and it holds two, without one they stay white. It works on glass and on clear glass. Without glass only the colour is left. In a light theme that is not glass the button is in the colour and the words are dark.
- `danger` is for what takes something away. Without anything to do it is a badge.

## Without glass

`material="none"` is for a button that already stands in something, like the ones on the hero, in a menu or at the end of a field. **It never has a background**: not under a pointer, not held, not while it is on. Its icon and its words say all of it, as below. A `fill` is only for a badge, which cannot be pressed. One of the few things a line or a page is about is a glass button instead, `size="small"` in a line.

Everything that is pressed and stands on its own is one of these. A line in a list is a [Cell](Cell.md), one of a few that exclude each other is a [Segmented](Segmented.md).

| State | Glass | Without glass |
| --- | --- | --- |
| Pointed at | The glass lifts, takes one step of tint, and light passes through the words | 80% ink, and light passes through it |
| Held | It stays up, stretches along with the hand, three steps of tint | 60% ink, a little out of focus |
| On | Keeps one step of tint and the light | 80% ink and the light stays. A heart, a star, a bookmark, a bell and a chat bubble fill in. Give any other a `whenOn` with another icon. An emoji has none, so the others beside it are `passed` and step back to 40% until they are pointed at |
| Busy | Quiet, with the light. It keeps its size, its words and the keyboard, and cannot be pressed again | The same |
| Disabled | Quiet, and still | The same |

The lift belongs to the glass, so every surface of glass that can be pressed has it. Without glass a button stays where it is.

In a `Cell` that cannot be used, or in lines that cannot, it cannot be used either.
