# Opens

<!-- options: written by `bun run docs`, from the piece itself -->

Something that opens over the page, like the page of a title. The page under it is never left: it stays as far down as it was, and closing this shows it again. How it opens is one option, from the whole screen to a small one that comes out of what was pressed. Put one over another to go further in.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `as` | `OpensAs` | required |  |
| `open` | `boolean` | required | While it goes back it is still drawn, until `ongone`. |
| `label` | `string` | required | What it is about, for a screen reader. |
| `id` | `string` | required | Which one it shows. Another one slides in over it, and one it came past goes back. How far down each was is kept. |
| `what` | `T` | required | What is handed to `children`, `list` and `foot`. |
| `covered` | `boolean` | `false` | Something further in lies over it. It waits, and steps back where the way it opens has that. |
| `above` | `boolean` | `false` | Leaves the strip along the foot free, for what stands there in another layer. |
| `half` | `boolean` | `false` | For `sheet`: it comes up to the middle of the screen, and goes on to the top once someone scrolls in it or presses its grip. |
| `reel` | `{ at: number; onreach: (at: number) => void }` |  | Each thing in it is one screen, like a `full` `Hero`, and it always comes to rest on one. It starts `at` this one, counted from 0, and `onreach` hears where it came to rest. |
| `from` | `() => HTMLElement \| null \| undefined` |  | For `grow` and `peek`: the picture that was pressed. It is asked again on the way back, since it may have moved. Without it this comes up where it is. |
| `art` | `string` |  | The picture on top of it, which the small one turns into on the way. |
| `list` | `Snippet<[what: T]>` |  | Stands down the left side and scrolls by itself, like the row it came out of. Not on a phone. |
| `foot` | `Snippet<[what: T]>` |  | Stays put along the foot, and the rest scrolls away under it. |
| `onclose` | `() => void` | required | Someone wants back to what is under it: a press beside it, a finger that pushes it away, or its button. |
| `onback` | `() => void` |  | It shows something further in: the way back in its corner. |
| `onstep` | `(by: number) => void` |  | For `window`: the one before and the one after, with a button on either side. |
| `ongone` | `() => void` |  | It is out of sight. The moment to take it off the stage. |
| `children` | `Snippet<[what: T, here: boolean]>` | required | Draws one, the hero first. Hears whether it is the one that counts. |

<!-- /options -->

# Opens

## Use

Goes in the stage layer, for something that opens over a page and is not a page of its own in the layer below, like a title someone picked in a row. The page under it is still there, as far down as it was, so going back never loads or moves anything.

```svelte
<Opens as="grow" open={open} label={film.name} id={film.id} what={film} art={film.wide} from={() => pressed} onclose={() => (open = false)} ongone={() => (film = undefined)}>
  {#snippet children(film, here)}<Hero titles={[film]} covered={!here} />{/snippet}
</Opens>
```

Put it in for as long as it is there or on its way, and take it out when `ongone` says it is out of sight. The first thing in it is a `Hero`, then `Section`s, as on a `Page`.

`from` is the picture that was pressed, for `grow` and `peek`. It turns into the picture on top, and goes back into the small one on the way out. When that is no longer there, it fades.

There are two ways further in. Another `id` in the same one slides over what was there, and an `id` it came past goes back to as far down as that was. Or put another `Opens` over it and say `covered` on the one below: a page steps to the side, a sheet steps up.

The large ones have no button of their own. The way back stands in the strip along the top, and a finger pushes them to the right. The others have a cross, a press beside them, and a finger that pulls down their top. Escape is for the page to answer, which knows what is open over what.

`half` is for a `sheet` that comes up to the middle first. Its hero is lower there, so its name and buttons are in sight at once.

`reel` is for going through one after the other: put a `full` `Hero` in it for each, and a swipe or a scroll goes to the next. Say with `onreach` which one it is now, and `covered` on the others.

`above` keeps what stands at its foot clear of something in another layer.

`list` stands down the left and `foot` along the foot, for what someone can go on to.
