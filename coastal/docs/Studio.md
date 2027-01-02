# Studio

<!-- options: written by `bun run docs`, from the piece itself -->

One thing to look at and set up: it stands in the middle of the room that is left, on a picture, a pattern or the dots of a canvas to every edge, and its options go to the side of the app. Where the side covers the page, the thing stands above its options there instead. With docs there is a segment on top of its options, and they take turns with the thing in the same place. It is what the docs are made with, and not in the kit's own index, so only an app that wants the same has it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string` | required | Which thing it is. |
| `title` | `string` | required | Names its options in the side. |
| `open` | `boolean` | required | The side is open, so the thing makes room for it. |
| `onbeside` | `(beside: Beside \| undefined) => void` | required | Hears what goes in the side, and `undefined` once there is nothing to set. |
| `onclose` | `() => void` |  | Someone is done with it. |
| `art` | `string` |  | A picture behind it. |
| `ground` | `Ground` | `startGround` | What it stands on: that picture, or a pattern, the dots of a canvas or nothing in its place. `Background` is how someone picks it. |
| `full` | `boolean` | `false` | As high as the screen, for when nothing comes under it. Without this the page goes on below, and it lets on that there is more. |
| `fill` | `boolean` | `false` | The thing takes all of it, from edge to edge and under the side too, like a canvas. It says itself what stands where, and the page scrolls when it is higher than the screen. |
| `page` | `boolean` | `false` | With `fill`: the thing is the top of a page, like a `Hero`, so it has all of it up to the top edge, and makes room for the bar and the side itself. |
| `low` | `boolean` | `false` | The thing stands at the foot, where it is when it is used, like subtitles. |
| `wide` | `boolean` | `false` | The thing is a line, and gets the width of one. |
| `width` | `number` |  | This many px wide instead, or as wide as there is room. |
| `options` | `Snippet<[id: string]>` |  | What it can be set to: `Cells`, in groups. Hears for which `id`, since those of the one before are in sight until they have gone. |
| `words` | `Snippet` |  | What there is to say about it, along the foot. |
| `docs` | `Snippet` |  | What is written about it, as long as it needs to be: one `Stack`. It gets a segment on top of the options, to swap between it and the thing. |
| `reading` | `boolean` | `$bindable(false)` | The docs are in the place of the thing. |
| `children` | `Snippet<[small: boolean, moves: (lies: Lies) => void]>` | required | The thing itself, and only one. Hears whether it stands above its options. A canvas that moves, like a `Flow`, says where it lies with `moves`, so what it stands on goes along, and draws its dots itself. |

<!-- /options -->

# Studio

## Use

For anything someone sets up while they look at it: a card and what stands on it, a canvas with blocks, or a piece of this kit in its own docs. It is optional, so it comes from `coastal/studio`.

```svelte
<script>import { Studio } from '../../coastal/studio';</script>

<Studio id={kind} title="Movies" full art={film.wide} open={hub.open} onbeside={(beside) => (hub.beside = beside)}>
  {#snippet options()}<Cells title="Badges">…</Cells>{/snippet}
  <Card art={film.tall} name={film.name} {badges} {corners} />
</Studio>
```

- It draws no side. It hands `{ id, title, content, preview, gone }` to the one the app has: `content` goes in a `page` of the [Side](Side.md), `preview` in its `preview`. So the options come in under the same header, with the same movement, as everything else in that side.
- Leave `onclose` off that side while there is room for both. Then the thing can be used too, and pressing it does not close its options.
- Where the side covers the page there is a `preview`, and the thing stands above its options. It is never in both places at once.
- Options are lines like everywhere else: `Cells` with a `title`, each a `Picker`, or a `Cell` with a `Switch`, a `Slider` or a `Field`. Hand each its `onreset` while it is set to something else. What brings back all of it comes last.
- It shows one thing, never several looks beside each other. What else it can look like is an option.
- `docs` puts a segment on top of the options, Preview or Docs, and what is written takes the place of the thing. Leave it out when there is nothing to read, and there is no segment. Where the side covers the page the docs stand in the side, under that segment.
- With other `options`, or none, only the side changes. `id` says when it is about something else.
- `full` for a page of its own. Without it, put it in the `hero` of a [Page](Page.md), with sections under it.
- `fill` hands the whole of it to the thing, also what is under the side. That is for a canvas, like a [Flow](Flow.md), which keeps what it is about in sight itself. Its second word, `moves`, is for the `onmove` of a `Flow`, so a pattern goes along with it. The `Flow` draws its own dots, so give it `dots={ground.on === 'dots'}`.
- `page`, with `fill`, is for the top of a page, like a [Hero](Hero.md) that is `full`. It has its own picture from edge to edge, and keeps its words clear of the bar and the side itself. Where the side covers the page it is drawn smaller above the options, so all of it is in sight.
- Something that is drawn by a renderer of its own, like a thing in 3D, stands in a [Stand](Stand.md) there. It makes room for the side, and can leave for the whole screen.
- What it stands on is its `ground`: its picture (`art`), a pattern, the dots of a canvas, or nothing. [Background](Background.md) is how people pick that, so put it with the options and nobody makes another. Glass shows little on black.
- The thing is alive, so give it what it answers with everywhere else, like the `action` and `menu` of a [Card](Card.md). What someone does with it there stays there.
