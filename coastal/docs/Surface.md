# Surface

<!-- options: written by `bun run docs`, from the piece itself -->

Anything with a body, made of one of the materials. Nesting works itself out: inside a surface, the corner is the outer one minus the gap, and so is the height.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `material` | `'glass' \| 'clear' \| 'blur' \| 'fill' \| 'line' \| 'none'` | `'fill'` | Liquid glass, the same glass without frost, progressive blur, a plain tint, a line in a list that is only tinted while it answers, or nothing. A button is glass or nothing: without glass only what it says answers. |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` | `'bottom'` | Where the blur is strongest. Only for blur. |
| `shape` | `'corner' \| 'round' \| 'circle' \| 'pill'` | `'corner'` | The system's corner, a capsule, a circle, or a pill: a capsule up to a row high, and never rounder than that when it grows. |
| `size` | `'small' \| 'control' \| 'row' \| 'panel'` | `'control'` | One control high, as high as what stands nested in one, a row that can hold a control, or as tall as what is inside. |
| `nest` | `boolean \| 'tight'` | `false` | Leaves the nested gap round what is inside, for things with a shape of their own. `tight` is for what fills it side by side. |
| `fit` | `boolean` | `false` | As wide as what is inside. Without it, as wide as there is room. |
| `leads` | `boolean` | `false` | An icon stands first in it, with words after it. In a small round one it goes in the middle of the round end. |
| `label` | `string` |  | For a screen reader, when there is no text inside. |
| `hint` | `string` |  | A few words more, shown when a pointer rests on it. |
| `pressed` | `boolean` |  | On or off, for anything that switches. |
| `passed` | `boolean` | `false` | Another one beside it is picked. What it says steps back until it is pointed at. For things without a second look, like an emoji. |
| `expanded` | `boolean` |  | Whether what it opens is open, for a screen reader. It looks no different: what opened shows it. |
| `disabled` | `boolean` | `false` | Cannot be used now. |
| `busy` | `boolean` | `false` | Is doing it. Cannot be pressed again meanwhile. |
| `danger` | `boolean` | `false` | Takes something away or cannot be undone. What it says and how it answers are in `--danger`. |
| `tinted` | `boolean \| 'success' \| 'warning' \| 'info' \| 'danger'` |  | Holds a tint of its own, for what is asked for most: in the ink, or in the colour of a tone, and then what it says is in that colour too, on a little shade that keeps it readable on any picture. |
| `answers` | `boolean` | `false` | Lights up under a pointer although it is not a button, for a line that hands a press on to what is in it. |
| `pointed` | `boolean` | `false` | Someone points at something that stands on it, which it cannot see itself. |
| `interactive` | `boolean` |  | Follows the hand: it stretches and gives when it is pressed or pulled, and springs back. A button does so by itself. Only for glass. |
| `anchored` | `boolean` | `false` | Other glass never moves it: what splits off it or flows into it bounces as ever, and it stays where it is, also when it grows or shrinks. It still answers a hand. The one approved exception to how glass bounces, for the bar of a `FullPlayer`. Only for glass. |
| `connected` | `boolean \| number` |  | On: it is one with the nearest glass in its `Group`. Off: it pulls away to its own place. A number is a finger that holds it between the two. Left out, it does neither. Only for glass. |
| `from` | `HTMLElement` |  | The glass in its `Group` it is one with while `connected`, when that is not the nearest. |
| `onjoin` | `() => void` |  | It has just flowed into what it connects with, and cannot be seen. The moment to change what is in it. |
| `much` | `number` | `1` | How much of the glass there is, from 0 to 1, while it comes and goes: it starts to bend, then it is there. Hand it what `share` or `focus` hears. Only for glass. |
| `frosts` | `number` | `0` | For clear glass: how far it is on its way to `glass`, from 0 to 1. What frosts over as something else moves goes with it, share by share. |
| `gives` | `number` | `0` | How far it is held down, from 0 to 1, for a large piece like a card: the glass gets stronger. See `pressed` in `tokens/materials.ts`. |
| `lit` | `boolean` | `false` | For clear glass over a whole picture: a bright one stays as bright as it is. Not where something has to be read on it. |
| `href` | `string` |  | Makes it a link. |
| `submit` | `boolean` | `false` | Makes it the button that sends a form. |
| `form` | `string` |  | The id of that form, when it does not stand in it. |
| `tells` | `{ ticked?: boolean; role?: 'menuitem' \| 'menuitemradio' \| 'menuitemcheckbox' \| 'radio'; checked?: boolean; opens?: 'menu' \| 'dialog'; open?: boolean; controls?: string; about?: string; named?: boolean }` | `{}` | What it is beyond a button, for a screen reader: what it opens, whether that is open, and its part in a menu or a list of choices. `named`: its words already tell whether it is on. `ticked`: a tick does, so it takes no tint for it. |
| `element` | `HTMLElement` | `$bindable()` | The element itself, for what has to stand next to it. |
| `art` | `string` |  | A picture that lies in it: whole at the end, and nothing left of it under the words at the start. |
| `whole` | `boolean` |  | With `art`: all of the picture, darker towards the words. `false` for one that may show it. |
| `onclick` | `(event: MouseEvent) => void` |  | Makes it a button. Every surface then answers the pointer the same way. |
| `holds` | `boolean` | `false` | With `onclick`: it holds buttons of its own, which are pressed apart from the rest of it. |
| `children` | `Snippet` |  |  |

<!-- /options -->

## Use

Anything with a body: a button, a row, a panel, a pill. Before making a new piece, see if it is one of these.

```svelte
<Surface material="glass" shape="round" nest label="Your hub" onclick={open}><Surface shape="circle" /></Surface>
<Surface material="line" onclick={pick}><Text>One of many</Text></Surface>
```

A button is tinted by one step of `--opacity-hover` when it is pointed at or on, two when it is both, and three when it is held down. Glass takes the tint into the glass itself. Without glass a button has no background and no tint, only its text and icons answer, so `fill` draws nothing under one. A `line` is for one of many in a list or a menu, and takes the tint while it answers. Clear glass takes none, since it would no longer be clear.

With `tinted` it holds three steps by itself, one while it is off or busy, and answers on top of that. In a colour it holds two and answers in one step more: it is only a tint of what is behind it, and livelier when pointed at. Clear glass takes this one too.

On a plain body as light as paper no colour can be read. There the colour is the whole button, 70% of it and more with each step, and its words and icons have the dark ink all else there has. By itself: nothing has to be said for it.

Its text and icons follow by themselves: 70% at rest, 80% when pointed at or on, 60% and out of focus when held down, 40% when disabled or busy. With a tint in a colour they are whole until they are held down, or they would sink into it. See [Text](Text.md). A control that is not a `Surface` puts `data-ink={inkOf(answer.steps, off)}` on itself.

`interactive` is the touch of the system: glass stretches along with the hand, gives a little and springs back. Buttons of glass have it by themselves, `interactive={false}` takes it away, and `interactive` gives it to glass that is not a button. `connected` is explained in [Group](Group.md).

`holds` is for a surface that is pressed as a whole and has buttons in it too, like the pill with a note. The press then goes to a button under everything else.

`art` lays a picture in it, whole at the end and gone under the words at the start, on the curve of the blur, twice over so it is well clear of them. Buttons on it are a shade instead of a tint, so they can be read on any picture. It is for a row that is about that picture. `Rows` does it by itself for a note with `art`. With `whole` all of the picture is there, only darker towards its start and its foot, for something higher than a row. Words on it then have the ink they have on every picture, whatever colour the theme gives the glass.

An icon alone always stands in a circle, and the check looks for one that does not. A circle keeps its size: what stands in it cannot make it higher, and a full row cannot make it narrower.

What is as long as what it says is never narrower than it is high, however little that is, and then it stands in the middle. So a round one stops at a true circle: a round end is a half circle, and it only eases into the long sides as far as there is length for it, so on a circle nothing is left of the continuous corner and it comes back bit by bit as it gets longer. A `fit` one with the system's corner, like the bubble of one letter, gets there too: its corner is at least half of its height. That is so for all of it, glass or not, and a piece never sets it.

Corners and heights nest by themselves: what stands inside is less round by the gap round it, whatever it is. With `nest`, things with a shape of their own can stand inside, and text beside them still ends well clear of the side. Without it, put text or an icon inside.

The space at both ends is worked out too (`tokens/ends.css`): a picture or a button stands as far from the side as from the top, text and icons stand `gap` from the glass, and 8 further in a capsule one row high. A line of its own inside a surface puts `data-ends` on itself, and something new with a body puts `data-body` on itself. The check refuses side padding in any other piece.

## Blur, or none

All the glass shares one drawing surface. When copying it is slow and it is more than three times the area the next picture needs, the renderer gives back the spare room straight away. The pieces keep their resolution, shape and blur.

The kit starts without any blur: `blurs.none` (from the kit) is on. Set it to `false` for the blurs, and `blurs.progressive` is then the one switch for every progressive blur. That one is on. Off, every `material="blur"` is one strength, its full one, under a fade that follows the same curve, so it comes in where the blur would have. The browser draws it, in plain CSS, and the glass has nothing to do for it. The glass doesn't see it either: a control that stands on it bends the sharp page. What scrolls away in a `Side`, a `Rail` and a `Chat` then only fades. The app keeps what someone chose and sets it: `blurs.progressive = false`.

With `blurs.none` no blur is drawn at all, and the glass has nothing to do for it. Where a blur would have been there is only the dark, from nothing to `--fill-shade` on the same curve. An `Edge` with `shade` already has that dark, so it keeps just that; a `Hero` gets it over the dark of its own. What scrolls away fades. It beats `blurs.progressive`.

A large piece over a picture, like the sheet on a card, takes four more: `much` lets it come and go, `frosts` takes clear glass to `glass`, `gives` makes it stronger while it is held down, and `lit` keeps a bright picture bright. Hand the first three what `share` hears, so the glass moves with the rest.

`clear` and `glass` are the primary and the secondary material. Someone may have made either plain, given it a colour, or changed its edge, light and shadow (`theme`, see the README). A piece never asks which: what is only for glass here, like following the hand, works the same.
