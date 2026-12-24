# Chat

<!-- options: written by `bun run docs`, from the piece itself -->

A chat over whatever is on the screen. At rest it is a small pill in a corner. Pressed, the same glass opens into a line to write in, and what you send splits off from it and goes up. What others say comes out of it too, open or not, and flows back in after a while. In the line stands one more button of glass: with nothing written it turns the line into reactions, and with something it sends it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `lines` | `ChatLine[]` | required | Everything said, the newest last. |
| `felt` | `Felt[]` | `[]` | Reactions to what is on the screen, from everyone. A new one rises. |
| `open` | `boolean` | `$bindable(false)` | There is a line to write in. |
| `shown` | `boolean` | `true` | Lets the pill step aside, like when a film hides its controls. What someone says still comes out. |
| `at` | `'right' \| 'left'` | `'right'` | The corner it lives in. A person may want the other one. |
| `aside` | `boolean` | `false` | The side is open. On the right it moves over for it, and where that leaves no room it waits. |
| `above` | `number` | `0` | Leaves this much free under it, in px, like what the controls of a `FullPlayer` take. |
| `hint` | `string` | `'Say something'` | Stands in the empty line. |
| `reactions` | `Reaction[]` | `usual` | What can be felt in one press. Six fit on a phone. |
| `onsend` | `(text: string) => void` | required |  |
| `onreact` | `(sign: string, line?: ChatLine) => void` | required | Someone presses a reaction, to what is on the screen or to something said. |
| `ongone` | `(felt: Felt) => void` | required | This one has risen out of sight. Take it out of `felt`. |

<!-- /options -->

# Chat

## Use

People who watch something together. It goes in the `player` layer, and follows the same rules as the `Pill` in the other corner: one piece of glass that grows and shrinks, and whatever belongs to it splits off and flows back in.

```svelte
<Chat {lines} {felt} bind:open aside={hub.open} above={stands} shown={controls} onsend={send} onreact={react} ongone={gone} />
```

- At rest it is a chat icon with how many you missed, and a button for a reaction beside it. That one flows into the line when it opens, where it is the button at the end.
- With something written that button sends. Enter does too, and Shift with Enter starts a new line.
- `shown` takes the pill away along with the controls of a film. When someone says something it comes back for as long as that is there.
- At rest up to three are in sight, for six seconds each, or for as long as a pointer is on them. Open, it is the last five, since a `Group` draws eight pieces of glass at most. Older ones flow into the one below.
- On a phone it stands on the keyboard.
- Pressing something said turns the line into reactions to that.
- A press outside or Escape closes it.
- `aside` moves it over for the side, on the same movement. With `at="left"` it has no need to.
