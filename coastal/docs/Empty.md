# Empty

<!-- options: written by `bun run docs`, from the piece itself -->

Says that there is nothing here, why, and what to do about it, in the room of what would stand there. On a `Sky`, or without one in the middle of what it stands in, with an icon.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required |  |
| `line` | `string` |  | What it means, or what someone can do. One sentence. |
| `sky` | `'dawn' \| 'clear' \| 'overcast' \| 'night' \| 'search' \| 'dark' \| 'fog' \| 'dusk'` |  | The weather it stands in. See `Sky` for which one says what. |
| `icon` | `IconName` |  | For where there is no sky, like an empty page of a side, or a dialog. |
| `caption` | `boolean` | `false` | In a row of cards with their name under them: as high as those are. |
| `children` | `Snippet` |  | The `Button` that helps, on clear glass over a sky. One, or two at most. |

<!-- /options -->

## Use

In the place of what is not there: a row of cards, a list in a side, what a search did not find. Say what is not there, then what someone can do, and hand it the one button that does it.

```svelte
<Empty sky="clear" title="No lists yet" line="Make one for a mood, a night or a person."><Button material="clear" icon="plus" label="New list" onclick={make} /></Empty>
```

- **On a sky** it is as high as a card, and grows when its words need more. In a [Section](Section.md) hand it over as `instead`, with `caption` when its cards have one, so nothing under the row moves. Which weather says what is in [Sky](Sky.md).
- **Without one** it stands in the middle with an icon, for a page of a side, a dialog or a menu that has nothing in it. A page of a side that did not load has a sky, like everything that did not load. There its button is glass.
- A whole page that is empty or did not load is a [Hero](Hero.md) with `sky`, not this.
- Nothing yet, nothing found and did not work are three things. Say which, and never blame the person.
- The button of one that is trying again is `busy`, and its weather is `search`.
