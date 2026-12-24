# Chat

<!-- options: written by `bun run docs`, from the piece itself -->

A chat over whatever is on the screen. At rest it is a small pill in a corner. Pressed, the same glass opens into a line to write in, and what you send splits off from it and goes up. What others say comes out of it too, open or not, and after a while it goes on up and out. One more button of glass stands in it, open or not: it turns the line into reactions, and with something written it sends that. What goes up goes out of focus at the top, and only that: what is behind it stays as it is. Open, it scrolls back to what was said before, and what goes down flows into the pill it came from.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `lines` | `ChatLine[]` | required | Everything said, the newest last. What someone is still writing stands after that, with `writing`. |
| `you` | `Who` |  | You, for the picture beside what you say. |
| `felt` | `Felt[]` | `[]` | Reactions to what is on the screen, from everyone. A new one rises. |
| `open` | `boolean` | `$bindable(false)` | There is a line to write in. |
| `shown` | `boolean` | `true` | Lets the pill step aside, like when a film hides its controls. What someone says still comes, without the pill. |
| `at` | `'right' \| 'left'` | `'right'` | The corner it lives in. A person may want the other one. |
| `aside` | `boolean` | `false` | The side is open, or a page of it beside its strip. On the right it moves over for it, and where that leaves no room it waits. For the strip itself it does so by itself. |
| `above` | `number` | `0` | Leaves this much free under it, in px, like what the controls of a `FullPlayer` take. |
| `keys` | `boolean` | `false` | Enter opens it and C too, and R the reactions, from wherever the keyboard is. For over a film, where nothing else needs those. |
| `hint` | `string` | `'Say something'` | Stands in the empty line. |
| `reactions` | `Reaction[]` | `usual` | What can be felt in one press. Six fit on a phone. |
| `onsend` | `(text: string) => void` | required |  |
| `onreact` | `(sign: string, line?: ChatLine) => void` | required | Someone presses a reaction, to what is on the screen or to something said. |
| `ongone` | `(felt: Felt) => void` | required | This one has risen out of sight. Take it out of `felt`. |

<!-- /options -->

# Chat

## Use

People who watch something together. It goes in the `player` layer, and follows the same rules as the `Pill` in the other corner: one piece of glass that grows and shrinks, and whatever belongs to it splits off from it.

```svelte
<Chat {lines} {you} {felt} bind:open aside={hub.open} above={stands} shown={controls} onsend={send} onreact={react} ongone={gone} />
```

- At rest it is a chat icon, filled and with how many you missed in it when there are any, and the button for a reaction nested at its end. That one stays there when it opens.
- All that is said stands `--space-gap` apart, whoever said it.
- With something written that button sends, in tinted glass. Enter does too, and Shift with Enter starts a new line. Sending closes the line, and so does Enter with nothing in it. What was in sight stays, with what you said under it, and leaves after its usual time.
- With `keys`, Enter and `C` open it from anywhere and `R` opens the reactions. Turn it on over a film, while nothing lies over that. The keyboard goes back to where it was.
- What is done goes up and out through the blur at the top, the oldest first, and what is left keeps its place. Only a line nobody finished flows back into the pill.
- `shown` takes the pill away along with the controls of a film. What someone says still comes, down where the pill stood, and the pill comes out of it when it is back.
- At rest up to three are in sight, for six seconds each, or for as long as a pointer is on them. Open, it is the last six, since a `Group` draws eight pieces of glass at most.
- A line with `writing` is a friend who is still at it: three dots with their head, where the message will come. Give the message the same `id` and it takes their place in the same glass. Leave the line out and it flows back. It counts as nothing said, and stays for as long as it is there, so take it out when someone stops.
- The head of whoever feels something stands behind the emoji that rises, yours too.
- What is said can go as high as a panel. In the last stretch, one control longer than a blur reaches, it goes through the progressive blur and runs out: a message halfway in is less sharp at its top than at its foot. Only the messages do, so what is behind them stays sharp.
- Heads stand at the edge the chat stands at, one under the other, and so does the button in the pill. Hand it `you` for yours.
- Over a film, hand `open` to the `FullPlayer` as `quiet`, so its controls stay away while someone writes.
- On a phone it stands on the keyboard.
- Pressing something said makes that message grow for the reactions to it. Pick one, press it again, or press anywhere else, and it is as it was.
- Open, it scrolls back to what was said before, with the same scroll as everything else. What goes down flows into the pill, and what goes up runs out as always. Whoever has scrolled back stays where they are when something new is said.
- A press outside or Escape closes it.
- `aside` moves it over for the side, on the same movement, and it leaves the strip of a `Rail` free by itself. With `at="left"` it has no need to.
