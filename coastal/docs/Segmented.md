# Segmented

<!-- options: written by `bun run docs`, from the piece itself -->

One of a few, side by side, on one piece of glass. A press sends clear glass over to it, a hand on the chosen one takes it along, and it colours what it passes over. When there are more than fit the clear glass stands still in the middle and they flow under it, round without an end. The one that lands there is chosen.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `options` | `Choice[]` | required | With `href` they are links, and the whole is a way to get round the app. With a `tone` it is in that colour while it is chosen. |
| `value` | `string` | required |  |
| `arrows` | `boolean` | `false` | A button at either end, for the one before and the one after. |
| `large` | `boolean` | `false` | Two controls high, for the one thing a screen is about. Made for pictures: with `item` each choice hugs the round picture in it. |
| `item` | `Snippet<[option: Choice]>` |  | Draws a choice in its own way. Words, icons and small pictures, nothing that can be pressed. |
| `onchange` | `(value: string, direction: -1 \| 1) => void` |  | Hears which, and whether that was back (-1) or on (1). |

<!-- /options -->

## Use

```svelte
<Segmented label="Your status" options={statuses} bind:value={status} />
```

```svelte
<Segmented label="Library" arrows options={places.map(({ name, path }) => ({ value: path, label: name, href: path }))} value={here} />
```

Short words, an icon beside them if it helps. Every choice is as wide as what it says, but never narrower than it is high, so a single digit stands in a circle. And the whole is as wide as they are together, never stretched. The clear glass changes its width on the way. With `href` they are links.

A choice with a `tone` is in that colour while it is chosen, its words and its tint, like a status. Its words are only ever in its own colour, with a sharp edge where the glass ends. The glass is tinted too, and turns gradually from the one colour into the next on its way. Without one it is `--highlight`, white unless someone picks their own.

It is one piece of glass. Under a pointer it lifts, and the choice pointed at takes a step of tint. Let go of another choice and clear glass comes up over the one it leaves, travels, stretches and settles, and what it passes over gets its whole ink, in `--highlight`. Arrow keys, Home, End and a change from outside look the same. A hand on the chosen one takes the glass along, and pulled past the end it takes the glass below with it.

With more than fit, the clear glass stays in the middle and the choices flow under it, round without an end. That happens by itself. Drag them, flick them or press one: the glass comes up clear, takes the width of what passes and stretches with how fast it goes, and the one that lands under it is chosen. With `href` landing is a press, so it opens.

The switch has the timing of the reference's segmented control, the slower of its two: it leaves when the finger lifts, and stays clear for the whole way. The lift, and the pull at an end, are those of its tab bar. The clear glass has no size of its own: it stands as far out of the bar as there, in proportion to the height of the bar.

That movement is the second of the two physics, jelly, in `materials/jelly.svelte.ts`. The words seen in the clear glass stretch with it. Whatever else gets clear glass that travels, like a row of tabs, uses it from there. `Switch` and `Slider` have the reference's own, for a thumb.

The bar is the secondary material and what travels in it is the one for controls (`theme`, see the README). Either can be plain: it moves and gives in the same way. On a plain bar the chosen words take their colour as a whole, and a plain one that travels lies under the words.

`large` is two controls high, for a screen that is about this one choice. It is made for round pictures: draw an `Avatar` in `item`, and the clear glass is a circle that goes from one to the next.
