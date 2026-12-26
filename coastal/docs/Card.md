# Card

<!-- options: written by `bun run docs`, from the piece itself -->

The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge. Under a pointer or the keyboard it lifts, and what you can do with it comes up.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Always said by a screen reader. Shown under the picture with `caption`, or in place of a picture that is missing. |
| `art` | `string` |  |  |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person. |
| `caption` | `boolean \| 'inside'` | `false` | The name under the picture, for a picture that does not say it itself, or `inside` it, in its foot. |
| `line` | `string` |  | One line under the name, like which episode. Only with `caption`. |
| `badges` | `CardBadge[]` | `[]` | Everything there is to say about it now. See `elements/card.ts`. |
| `corners` | `Corners` | `{}` | Which of those stand where. This is what a person sets, once for all cards of a kind. |
| `action` | `{ icon: IconName; label: string; onclick: () => void }` |  | The one thing to do with it right here, in the middle. A finger finds it in the menu. |
| `menu` | `Snippet` |  | `Cell`s, behind a button in the corner, a right click or a long press. |
| `look` | `LookName` | `'lift'` | How it answers and how it says it is picked. See `elements/card.ts`. |
| `place` | `'page' \| 'side' \| 'search'` | `'page'` | On a page or in a row of cards, in a line of the side, or in what a search found. It keeps its shape, its look and what it knows. |
| `fit` | `FitName` | `'frame'` | In a line: how pictures of every shape get along there. See `elements/card.ts`. |
| `wide` | `string` |  | The same title as a wide picture, where there is one. For a line where all have a wide frame. |
| `kind` | `string` |  | What it is, like Film. A search finds all sorts, so there it says so. |
| `picked` | `boolean` |  | Whether it is one of those picked. Leave it out while nothing is being picked. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at, or picked. |
| `done` | `number` |  | How far along it is, from 0 to 1, for a look that shows it. |
| `as` | `'near' \| 'held'` |  | Looks as if it is pointed at or held down, for a page that shows how that looks. |
| `href` | `string` |  |  |
| `onclick` | `(event: MouseEvent) => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. It is still there while a menu of the card is open. |

<!-- /options -->

# Card

## Use

Every title someone can open, whatever it is. A new kind of artwork is a new `shape`, never a new card. A picture that is part of something else, like a face in a row, is a [Media](Media.md).

```svelte
<Card name={film.name} art={film.poster} badges={known(film)} {corners} action={{ icon: 'play', label: 'Play', onclick: play }} {menu} onclick={open} />
<Card shape="wide" name={show.name} art={show.still} caption line="Season 2, episode 4" onclick={open} />
```

- Under a pointer or the keyboard the card lifts, takes one step of tint, and `action`, as the large button, and the button for `menu` come into focus. They are glass, so they are only made then.
- A finger opens the card with a tap and the same `menu` with a long press. Put the `action` in the menu too, or a finger cannot reach it.
- While a menu of it is open, from its button, a badge or a right click, the card stays as it was: lifted, with its look and its buttons.
- `caption` is for a picture that does not say its own name, like a still or an album. A poster does.

### Looks and places, a concept

- `look` is how it answers, how it says it is picked and how far along it is. The same on every shape. See [Look](Look.md).
- `place` makes it a line, for the side or for what a search found. It keeps its shape, its look and its badges, there without glass. In a search it says its `kind`. `fit` says how posters, squares and wide pictures get along in one list: `frame`, `fill`, `even` or `own`.
- `picked` is only there while someone picks several. A badge with `sign` has a [Sign](Sign.md) for an icon, like a pie that fills.
- `caption="inside"` stands the name in the foot of the picture, on every look and shape. Leave the corners there free: the badges go on top.

### Badges

A badge says something that is different for this person, or now: their rating, how much is left, who else saw it. What is always true, like the year, is no badge. Leave one out when there is nothing to say, instead of saying so.

```svelte
<Card {name} {art}
  badges={[{ id: 'left', label: '38 min left' }, { id: 'rating', label: '4.5', icon: 'star', on: true }, { id: 'friends', label: 'June and Sol', faces }]}
  corners={{ 'top-left': ['left'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] }} />
```

- `badges` is everything there is to say about this title. `corners` is what a person chose, one for all cards of a kind. A corner shows the first in its list that has something to say.
- `moved(corners, 'top-left', ids)` gives a corner its badges and takes them out of the others, for a page where someone sets this. One [Picker](Picker.md) for each corner does it.
- `bare: 'tight'` lets a badge drop its words when two beside each other do not fit, like on a small poster. Only for an icon that says enough without them.
- A badge with a `menu` answers like every button: it lifts under a pointer, gives when it is held down, and opens what is behind it, like the stars behind a rating. A finger has no pointing, so a tap opens the same. One with nothing behind it only says something, stays still, and what is under it is pressed.
- The badge at the top right makes room when the menu button comes up.
- Badges only exist on and near the screen, because glass costs for as long as it is there.
