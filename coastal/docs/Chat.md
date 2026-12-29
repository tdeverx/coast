# Chat

<!-- options: written by `bun run docs`, from the piece itself -->

A chat over whatever is on the screen. At rest it is a small pill in a corner. Pressed, the same glass opens into a line to write in, and what you send splits off from it and goes up. What others say comes out of it too, open or not, and after a while it goes on up and out. One more button of glass stands in it, open or not: it turns the line into reactions, and with something written it sends that. What goes up goes out of focus at the top, and only that: what is behind it stays as it is. Open, it scrolls back to what was said before, and what goes down flows into the pill it came from. Over a film the same pill holds its controls, small or in one wide row, and on a page that goes along something its bar, always all of it, and one more button swaps those for the chat and back. The time and the picture someone goes to on the line come out over it, and so does what its buttons open.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `lines` | `ChatLine[]` | required | Everything said, the newest last. What someone is still writing stands after that, with `writing`. |
| `player` | `Held` |  | What has the whole screen, so the pill holds its controls too. Its `hands` go to the `FullPlayer` as well. Leave it out and it is only a chat. |
| `alone` | `boolean` | `false` | There is nobody to talk to, so only the controls are left. |
| `you` | `Who` |  | You, for the picture beside what you say. |
| `felt` | `Felt[]` | `[]` | Reactions to what is on the screen, from everyone. A new one rises. |
| `open` | `boolean` | `$bindable(false)` | There is a line to write in. |
| `shown` | `boolean` | `true` | Lets the pill step aside, like when a film hides its controls. What someone says still comes, without the pill. |
| `at` | `'right' \| 'left' \| 'middle'` | `'right'` | The corner it lives in, or the middle. A person may want another one. |
| `aside` | `boolean` | `false` | The side is open, or a page of it beside its strip. On the right it moves over for it, and where that leaves no room it waits. For the strip itself it does so by itself. |
| `above` | `number` | `0` | Leaves this much free under it, in px, like what the controls of a `FullPlayer` take. |
| `keys` | `boolean` | `false` | Enter opens it and C too, and R the reactions, from wherever the keyboard is. For over a film, where nothing else needs those. |
| `hint` | `string` | `'Say something'` | Stands in the empty line. |
| `reactions` | `Reaction[]` | `usual` | What can be felt in one press. Six fit on a phone. |
| `onsend` | `(text: string) => void` | required |  |
| `onreact` | `(sign: string, line?: ChatLine) => void` | required | Someone presses a reaction, to what is on the screen or to something said. |
| `onremove` | `(line: ChatLine) => void` |  | Someone wants a line gone for good. It is offered on a line that `removes`, left of the reactions to it. The app asks whether they are sure, and takes it out of `lines`. |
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
- What is done goes up and out through the falloff at the top, the oldest first, and what is left keeps its place. Only a line nobody finished flows back into the pill.
- `shown` takes the pill away along with the controls of a film. What someone says still comes, down where the pill stood, and the pill comes out of it when it is back.
- At rest up to five are in sight, for six seconds each, or for as long as a pointer is on them. Open, it is the last ten, since a `Group` draws twelve pieces of glass at most.
- A line with `writing` is a friend who is still at it: three dots with their head, where the message will come. Give the message the same `id` and it takes their place in the same glass. Leave the line out and it flows back. It counts as nothing said, and stays for as long as it is there, so take it out when someone stops.
- The head of whoever feels something stands behind the emoji that rises, yours too.
- What is said can go as high as a panel and a half, or as high as there is room. The upper two thirds of that are the way out: it gets less and less there, on the same curve as everything else that runs out. Only the messages do, so what is behind them stays as it is. `blurs.away` brings the progressive blur back, here as in the side.
- Heads stand at the edge the chat stands at, one under the other, and so does the button in the pill. Hand it `you` for yours.
- Over a film, hand `open` to the `FullPlayer` as `quiet`, so its controls stay away while someone writes.
- On a phone it stands on the keyboard.
- Pressing something said swaps its words for the reactions to it, as the line does, in the same glass and beside the same head. Pick one, press it again, or press anywhere else, and the words are back.
- Meanwhile nothing moves, from the moment a finger is on it. The one you answer keeps its place and its height, what is still on its way in stops where it is, and what is said waits below. Only one that was not clear of the pill yet comes up for that much. After that the chat glides back to the newest if that is where you were, and otherwise stays where it is.
- Open, it scrolls back to what was said before, with the same scroll as everything else. What goes down flows into the pill, and what goes up runs out as always. Whoever has scrolled back stays where they are when something new is said.
- A press outside, or beside what is said, or Escape closes it. What was said before goes then, and what is new stays for the rest of its six seconds, counted from when it came.
- `aside` moves it over for the side, on the same movement, and it leaves the strip of a `Rail` free by itself. With `at="left"` it has no need to.
- With a `player` the same pill holds the [Controls](Controls.md) of what has the whole screen. Pressing it grows it, pointing at it never does. A press anywhere else makes it small again, and so do the controls when they leave. One button beside the reactions swaps all of the controls for the line to write in and back, as the reactions do with that line: one piece of glass, and what is in it changes. The line and the reactions are one panel wide, all of the controls two at most. From the reactions the way back is through the line. Without anyone to talk to, `alone` leaves only the controls. Off the whole screen, leave `player` out and it is a chat again, or hand it what the page goes along: a `playing` with `kind: 'page'` is a bar that is always all there, also beside an open side, and a press anywhere else leaves it. Nothing new comes for it. The glass that holds the page's bar is the glass that holds the film's controls once that plays.
- The place someone points at or drags to on the line splits off from the top of the pill: what is there, where that is, and a picture where there is one: `playing.still` for what plays, `art` in what `what` answers for a page. What a button of the controls opens comes out the same way. It stands right over that place and goes along with the hand, up to the ends of the pill. What is said goes up for it.
- With `segments` in what is `playing`, the pill has a way past them while one is on: Skip intro, recap, preview, ads or credits, after the types a Jellyfin server hands out. Credits that go on to the very end have one only with `onskip`, which then goes on to the next film or episode. The controls have it among them, small and grown, see [Controls](Controls.md). With the chat in it, a button splits off from it and joins it again when that goes. That stands at the side that has room: to the left of a pill at the right, to the right of one at the left or in the middle, where the pill moves over so the two are in the middle together, and over it where there is none. For its first six seconds a new part brings the pill along, after that it comes and goes with the controls. Credits that run to the end are left to what offers the next one, and with a `host` there is nothing to skip.
- `at="middle"` stands in the middle of the screen, with what is said over it.
- While the pill opens or closes, the buttons follow its width on every frame. The same applies when there is a party and the controls share the pill with the chat.
