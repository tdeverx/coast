# Stage

<!-- options: written by `bun run docs`, from the piece itself -->

One thing, the whole screen. The page underneath is out of sight and out of reach. What an app draws itself, like a book in 3D, gets an element of its own there. It may start as something on the page, so the dark comes up behind it, and leaves before it is back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  | A picture that fills it. |
| `open` | `boolean` | `true` | Someone wants it there. Take it off the stage once whatever it draws has left. |
| `label` | `string` |  | What is drawn, for a screen reader. |
| `draw` | `Attachment<HTMLElement>` |  | Draws into an element as large as the screen, and gives back what clears it up. |
| `rests` | `unknown` |  | Another value every time what is drawn comes to rest, so glass over it looks at it again. In between it costs nothing. |
| `light` | `boolean` |  | What is drawn is as light as paper, so all glass keeps a shade in it. |
| `aside` | `boolean` | `false` | The side is open beside it. |
| `onaside` | `(share: number) => void` |  | Hears how much of the side is there, from 0 to 1, with every step, so what is drawn makes room along with it. |
| `onclose` | `() => void` |  | Back to the page. It puts the button for it in the corner. |
| `controls` | `boolean` | `true` | Lets that button step aside. |
| `over` | `Snippet` |  | A page of its own over all of it, which scrolls, like everything there is to jump to. It comes into focus over what is drawn, and out of it once this is gone. |
| `children` | `Snippet` |  |  |

<!-- /options -->

## Use

Goes in the stage layer, for a film or anything else that takes the whole screen.

```svelte
<Stage art={film} />
```

The bar and the hub sit over it, so hide the bar along with the film's controls.

What an app draws itself, like a book in 3D, starts as something on the page and goes back there. Keep it on the stage until it is back.

```svelte
<Stage open={reading} label="Moby-Dick" draw={book} rests={turns} light aside={hub.open} onaside={makeRoom} onclose={close} />
```

`light` is for paper: every piece of glass on the screen then keeps the same shade in it, so its words can still be read. Turn it off again for a dark page.
