# Coastal

A UI kit for the web, working name. Svelte 5. It knows nothing about Coast or about any app, it only gets used by them.

| Folder | What it holds |
| --- | --- |
| `tokens/` | Every value: `tokens.css` for the sizes, colours, text and motion, `motion.ts` for the springs, `layers.ts` for what sits on what, `parts.css` for what several pieces draw in the same way, `hands.ts` for how long something waits and how far a hand goes, `screen.ts` for where a phone begins, `materials.ts` for the glass and the blur |
| `materials/` | Liquid glass and progressive blur, what fades, darkens and veils on their curve, and `Swap`, the one way what stands in glass changes. Any surface can be made of either |
| `effects/` | What is drawn over or into the page and is no material: `Shimmer`, `Weather`, `Sky`, `Rise` |
| `layout/` | The bones. They own every distance |
| `elements/` | What stands in them. They take options, never styling |
| `graphs/` | What a `Graph` can be drawn as, one drawing for each. They belong to `Graph` and are no pieces of their own |
| `docs/` | How to use each piece |
| `reference/` | All of it on one page: every piece in every size and state, alive, with its docs. See Reference |
| `studio/` | Optional, and not in `index.ts`: `Studio`, one thing in the middle with its options beside it, `Background`, what it stands on, and `Stand`, for a thing an app draws itself. The reference is made with it, so an app that brings it in has the very same |
| `tools/` | For building. An app gets `FrameRate` only as a setting someone turns on for themselves, the rest never. `FrameRate` shows the frame rate and the longest recent pause, or every number coloured by how bad it is, `Spaces` how far everything stands from its side. `Plate`, `Screen` and `Token` are for the reference |
| `check/` | The strict check |

## The rules

1. A value comes from `tokens/`. If it is not there, it does not exist. That goes for a size that is a token times a number and for every wait, distance and share in a script too. What is only worked out in one place, like half of a star or the steps of a curve, says so in a comment above it, `by hand:` and why. `bun run why` reads all of those out. A page counts and measures what it likes, but how long it waits comes from `tokens/hands.ts` too, or says `by hand:`, and `--waits` checks that for an app.
2. Values can move. A new token needs a good reason and Taylor's yes, then its name goes in `tokens/approved.json`. Until that yes it waits in `tokens/proposed.json`, and every check says so.
3. Apps and pages take the kit from `coastal`, `coastal/studio`, `coastal/tools`, `coastal/plain` (only code, for scripts and tests without Svelte), `coastal/apart` (a piece or two on a page that is not built with the kit, see [Apart](docs/Apart.md)) and `coastal/tokens.css`. Nothing else is a door.
4. Only `Frame` stacks things, in the order of `tokens/layers.ts`.
5. Everything is reusable. A page only arranges pieces and has no styling of its own.
6. A piece that changes takes its docs along.
7. What is not on or near the screen does not exist, and what is closed or still costs nothing. See Speed.

A drawing in `graphs/` is made of numbers someone has. So only there a part may say in its markup where it lies, how large it is, when it comes and how much of it there is, a shape may be a path, and words may be as large as what they stand for. Everything else about it still comes from `tokens/`: colours, text, corners of pictures, how things move.

`bun run check` fails when one of these is broken. `bun run docs` rewrites the option tables from the pieces. `bun run test` tests the check itself.

## Not approved yet

What an app already uses, but Taylor has not approved for the system. It may still change or go, so nothing new is built on it, and an entry leaves this list only with Taylor's yes.

- **Reading, since 26 December 2026.** A `book` as what a `Player`, a `Scrubber` and the pill of a `Chat` show, with its lines of pages and its upright picture. `Stage` with `draw`, `light`, `aside` and `over`, and the shade all glass keeps over something light. The paper colours and typefaces of a book belong to the app and are not approved either.

## Reference

`reference/` is the documentation of the kit as a page, and the place to see drift. It is a page like For You. Every piece is there once, as it looks by itself, and the search in the corner finds any of them. Pick one and it stands alone in the middle, with its options in the sidebar. How else it can look is one of those options. A segment on top of them swaps it for its docs. The button beside the pill changes what it stands on (`Background`, the same lines an app gets), how wide it is and which ready look it has. The middle and its sidebar are `Studio`, which is part of the kit but not of its core: anything you make can be set up in the same way, with `import { Studio } from 'coastal/studio'`.

    bun run --bun vite --config coastal/reference/vite.config.mjs          # try it, port 4380
    bun run --bun vite build --config coastal/reference/vite.config.mjs    # static copy in coastal/reference/.preview

It reads itself from the kit (`reference/read.ts`): the pieces and their options from the pieces, the words from `docs/` and this file, the values from `tokens/`. So nothing is written twice, and an option that is new is there by itself. What a piece needs is one example, `reference/examples/<Name>.svelte`: what to show it with, and as `more` what its options alone do not show. The check fails without one. It is a page like any other, so it only arranges pieces. Everything on it is made up.

## Motion

There is one way to move something: `materials/linked.svelte.ts`. It takes each step of a movement right before the glass reads the page and draws, so the two always show the same moment. A CSS transition is run by the browser on its own and leaves the glass behind, so the check refuses one on anything but `background` and `color`, and it refuses Svelte's transitions and loose animation frames too.

```svelte
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  const { slide, focus } = useMotion();
</script>

<!-- Its CSS says how it is when away: `visibility: hidden`, and for a slide its place, `translate: 100%`. -->
<div {@attach slide(() => open, 'push')}>…</div>
<div {@attach focus(() => shown)}>…</div>
```

| From `linked.svelte.ts` | For |
| --- | --- |
| `useMotion()` → `slide` | Something that comes from a place and goes back there. With `rows`, what is in it and says `data-arrives` follows one after the other |
| `useMotion()` → `focus` | Something that comes into focus where it is, on refocus unless you say another. Glass in it only comes and goes, it never blurs. `Swap` is built on it |
| `useMotion()` → `fade` | Only for a picture or a shade, which has nothing to focus on. It names its movement |
| `useMotion()` → `page` | A page that lies over another. The deeper one comes from the right, the one under it steps left and dims. `Swap by="push"` is built on it |
| `useMotion()` → `follow` | A length, an angle or a plain number in its CSS that something else decides, like how wide the words in a pill are |
| `useMotion()` → `share` | A shape worked out from several lengths, like the player that opens out: its CSS gets a share from 0 to 1 |
| `useMotion()` → `arrive` | One more thing in a list that is already there, like a result while someone types: it comes into focus where it is |
| `useMotion()` → `pull` | A finger pulls it down and away |
| `useMotion()` → `swipe` | A finger pushes a side back to where it came from. What it hears is how far, so everything that goes along can follow |
| `useMotion()` → `size` | Its own size, for glass that grows and shrinks round what is in it. Bounces like glass that splits and joins |
| `useMotion()` → `deepen` | A strip of blur that gets stronger where it is, on refocus, for words that come into focus on it |
| `useMotion()` → `scroll` | A row goes sideways to a place, by so many px |
| `useAfloat()`, from `layout/afloat.svelte.ts` | Something taken away from what it stands with by a hand, to a side of the screen, and back. It bounces like glass that splits and joins |
| `useLink()` → `run(step)` | Any other movement, like a page change or a physics: `step(seconds)` moves it on and says whether it goes on |
| `useLink()` → `moved([scroller])` | Scrolling, right after it: the glass is drawn there at once |

To know when something changes size, use `resized(hear, element)` from `materials/resized.ts`. One watcher answers for the whole page, so the glass is drawn once for everything that changed. The check refuses a `ResizeObserver` of its own. What has to know its size before it is first shown reads it with `together(node, read)` from `materials/together.ts`: all that came at once is read in one go, where reading one by one made the browser lay out the page again for each.

All of it can turn round halfway without a jump, and jumps straight to the end for someone who asked for less motion (`still` tells a `run` of your own).

`--motion` is only the answer in place: the tint of something a pointer is over, glass that takes another finish, and the glide of a mouse wheel. Whatever comes, goes or changes place uses one of the three springs in `tokens/motion.ts`:

| Movement | For | Like |
| --- | --- | --- |
| Push | Something opens, or goes one level deeper, and back | The side and its blur, what a line in it leads to, what changes inside glass, the player |
| Refocus | Everything in view becomes something else, or a piece steps aside | Another page, Activity, Settings and the account switcher in the side, the bar and the pill when they make room |
| Carry | Something small comes out of what was pressed | A menu, the faces that fly to the dial |

The check refuses a `fade` that does not name one.

What stands in glass changes in one way: `Swap`. That goes for something that is only there now and then too, like a `Cell` or a message: in `Cells` and in a `Dialog` the glass grows for it and shrinks again. The old goes out of focus, the new comes into it, and the glass only takes the next shape. It never blurs or fades itself. What connects or pulls away does the same by itself, and the check refuses any other way.

## Speed

Anything that can grow is a `Lazy`: a history, requests, search results, a queue. It makes only what is on and near the screen, however long the list is. Every piece of glass is measured and drawn for as long as it exists, and every element is read again whenever something round it changes. 300 things in Activity were 8,200 elements and 331 pieces of glass, and opening it held the page for half a second on a Mac mini. The check refuses a list of glass that is not a `Lazy`. In a `Group` glass flows together, so there all of it exists: keep that to a few.

What closes is taken away, not only hidden, once it is out of sight. What stands still draws nothing: a clock on the screen changes only when what it says does, not with every tick.

Glass that stands side by side on the same `Plane` shares one backdrop. Glass on top of other glass takes one more, as big as the screen, so do not stack more of it than has to be seen through.

What scrolls past under a pointer that lies still is not pointed at. Otherwise every row would lift, tint and shine on its way, and the glass is drawn for all of it. It hears of the pointer when the scroll ends. `pointed()` in `materials/pointed.ts` is the one way to know, and the check refuses `pointerenter` and `:hover` anywhere else.

`coast-next/speed` times a page in a real browser, with a history of any length (`SPEED_ITEMS=300`), and scrolls it with a mouse lying on the rows too, and fails when a longer one makes the page bigger or when the glass draws without a reason.

## Notes

Everything the app tells someone is one `NoteContent` (`elements/note.ts`). `Note` draws it as a row, `Caption` says it at the foot of the screen, and `Pill` says it at the top right. Which one is said, and for how long, is the same for both (`elements/saying.svelte.ts`). A kind that needs more brings its own content in `own`. See `docs/Note.md`.

## Said once

What several pieces draw in the same way is written once, in `tokens/parts.css`, and a piece asks for it with an attribute. The check refuses the same by hand.

| Attribute | What it is |
| --- | --- |
| `data-tone` | The colour of what is said, as `var(--tone)`. A tinted `Surface` has it too |
| `data-grey` | What draws a picture that is in black and white while `grey` is on, for whatever is no `<img>`. An `<img>` needs nothing: its address says so, see [Media](docs/Media.md) |
| `data-greys` | Whether such pictures in it are in black and white. `off` gives them their colours back. The nearest one counts. For a part of the screen there is [Greys](docs/Greys.md) |
| `data-cover` | A picture that fills its box and is cut off where that ends. `data-cover="out"` takes it out of the flow |
| `data-hit` | What a whole piece is pressed by: it lies over all of it and shows nothing by itself |
| `data-beside` | Words over or under glass, which start where the words in it do |
| `data-record` | The disc of a record. In it `data-grooves` for the grooves with the light on them, and `data-label` for the round label in the middle, which holds the cover. See [Vinyl](docs/Vinyl.md) |
| `data-wall` | The size of a wall of posters, three times as wide as it is high (`--shape-wall`) and lower than a card. `World` and `Waiting` have it, so what is on its way is as large as what comes |
| `data-line` | The `textarea` of a chat: it grows with what is written, up to a few lines, and then scrolls. When Enter sends it is `sent` in `elements/chat.ts` |

A name with a line under it is a [Named](docs/Named.md). Shapes come from `--shape-poster`, `--shape-wide`, `--shape-square` and `--shape-wall`, in a sum too. What fits inside a control is `--size-control-small`, and the screen without its edges is `--width-page`. A line that leads from one thing to the next is `--size-thread` thick, `--ink` as far as someone has come and `--fill-ahead` after that. What steps back does so by `--opacity-shade`.

## Corners

Every corner is worked out, never picked. `--radius` is the outside one. Whatever stands inside a surface has that surface's corner minus the gap between them, so the two curves run side by side.

Every corner is continuous unless the thing is round by name (a capsule, a circle). Glass draws that curve itself. Every other box takes it from `tokens/corners.css`: put `data-corner` on it, with its `--corner` and the length of its shorter side as `--side`. It is the same curve, to within half a pixel, and the glass draws it the same way when it shows that box. A browser that cannot draw it (`corner-shape`) shows a plain round corner of the same size.

What is as long as what it says, a button, a badge, a choice, is never narrower than it is high, and what it says stands in the middle. Where the two are the same it is a true circle: the corner has no room left to ease into a side, so its smoothing is gone, and it comes back bit by bit with the length. `Surface` and `Segmented` see to it, and the check refuses a round piece of its own without it.

## Space

| Token | Stands between |
| --- | --- |
| `tight` 4 | A line and the line under it. Cells, their plate and each other |
| `nest` 8 | An icon or a picture and its words. A container and what has a body inside it |
| `gap` 16 | The side of the glass and text or an icon. One thing with a body and the next: buttons, cards, plates |
| `edge` 24, 16 on a phone | Anything and the edge of the screen |
| `section` 48, 32 on a phone | One part of a page and the next |

The start and the end of a line are worked out by `Surface` and `tokens/ends.css`, so a piece never picks them. What has a body stands as far from the side as from the top and bottom. Text and icons stand `gap` from the glass however deep they are nested, and half of what is extra further in a capsule higher than one control. `tools/Spaces.svelte` draws every one of these on the page, in px.

## Shimmer

`Shimmer` is the one light that passes through ink, for a pointer over a control, for something that is on, and for loading. It is the only thing that runs outside `materials/linked.svelte.ts`: it is marked `data-lg-ignore`, so the glass never sees it and never redraws for it. It lights a copy of what is inside, so it always has the corners of what it runs over.

## Liquid glass

`tokens/materials.ts` is the one place the glass is set, with every setting of the material lab. It holds the two finishes, `glass` (the lab's Regular) and `clear`, and the progressive blur. A change there reaches everything made of them. The check fails when a piece sets the glass itself. Glass that is given another finish eases into it with `--motion`, from the look it has at that moment.

One `curve`, in the same file, decides how anything goes from nothing to full: the blur, the black that comes with it, and the opacity a strip of blur loses where it ends in the middle of the screen (`falloff` on `Edge`).

### Three materials, and what someone makes them of

A piece only ever says `clear` or `glass`. Those are the primary and the secondary material. The third, `controls`, is what comes up under a hand in a `Segmented`, a `Switch` or a `Slider` (`lifted` in `materials/materials.ts`). `theme` says what each is made of, for everything at once: `theme.primary`, `theme.secondary` and `theme.controls` take a `Finish`. Give it a whole new object, as in `theme.secondary = { ...theme.secondary, kind: 'plain' }`. The app keeps what someone chose, as with `blurs`. Untouched, all are the glass above and nothing differs.

| `kind` | What it is | What it costs |
| --- | --- | --- |
| `glass` | The liquid glass, with `amount` percent of its colour in it | A canvas for each piece, drawn again with everything that moves behind it |
| `plain` | Its colour let through, `opacity` in percent, with what is behind it blurred by the browser, `blur` in px. At 0 px there is no blur, at 0% no body | No canvas |

- `Themed` with `pictured` is for what stands on a picture with no `Shade` under it, like the badges of a `Card`: by day what is plain has the dark body and light words it has at night. Glass stays as it is.
- `Themed` gives what is in it another `Theme` than the rest of the page, for a small picture of one. `Themes` is the grid to pick from, made of such pictures.
- The colour is `tint`, one of those in `tokens/tints.ts`. `swatchOf` draws a small picture of one for a list.
- `border`, `gradient` and `shadow` are the line of light round the edge with the thin dark one outside it, the light that runs in from there, and the shadow. Each is in percent of what the glass has by itself, and a plain body has the same ones, drawn by the page (`drawnLight` in `tokens/materials.ts`).
- Shapes, corners, spaces, tints, presses, splits and joins are the same in both. By itself what is plain doesn't bend anything, so two of them touch without flowing into one and there is no thread between them. What is plain and travels in a `Segmented` lies under the words, where glass lies over them.
- `theme.does` turns what glass does on or off by itself, whatever the materials are: `cards` (the sheet over a card bends, and more while it is held), `bends` (everything else bends), `flows` (pieces in a `Group` flow together), `words` (words turn dark over something light, on a dark page only) and `colours` (the secondary material makes what is behind it richer). What is left out is as the material has it: on for `glass`, off for `plain`. `doing` says what that comes to. What comes up under a hand always does all of it.
- A plain body with `bends` or `words` on is drawn by the glass in its own blur, colour, light and shadow, so it costs what glass costs. With `flows` a group is drawn that way only while two of it are close enough to change each other's shape: apart, each looks the same drawn by the page, and a scroll costs what plain costs. Those that touch at rest, as at `gap="tight"`, stay with the glass (`apart` in `materials/liquid-glass/GlassGroup.svelte`). `cards` costs only the sheet over a card in use, and `colours` is the browser's own filter. Turning one off on glass saves next to nothing: its canvas stays.
- The sliders start and end at the numbers of `plainFinish`, `tinting` and `extras`. Words on a colour take the ink that can be read there, light or dark (`inkFor` in `materials/readable.ts`), and so does what stands on it. A button with a `tone` on a light plain body turns that round: it is in the colour, with dark words. A plain body that lets a lot through asks for more of the ink (`--least`), so what is quiet gets less quiet on it. Where neither ink is sure to be read, what is behind decides.
- `onGlassStop` says each time glass stops why it did, how long it had been there, and how much the page held on the graphics card. It comes back by itself. For a log.
- The engine rests a second after the last thing it drew has gone. A progressive blur is drawn by it too, so it only rests where there is none in sight.
- The browser does not blur through something that is masked, filtered or see-through itself. So what fades as a whole lets each part in it fade by itself while a plain body in it blurs: `partly` in `materials/liquid-glass/plain.ts` for what comes and goes, `runOut` in `materials/run-out.ts` for what scrolls away in a `Fade`. A new piece that holds others never puts a mask, a filter or an opacity on all of them for longer than a movement.

### Dark and light

`scheme.now` is `'dark'`, how the kit starts, or `'light'`. The app keeps what someone chose and says when their device goes from one to the other. It swaps the values of the colours in `tokens.css`, not their names, and the glass and what is plain take the light that goes with it, so no piece asks which it is.

- What has the whole screen, a `FullPlayer` or a `Stage`, is dark for as long as it is open, with all that stands over it. A new one calls `scheme.film()` while it is open.
- By day the words on glass stay dark, whatever is behind them, and a plain body has a thin line all the way round, since on a white page its shadow alone doesn't show where it ends.
- A dark picture shows through white more than a light one through black. So by day a shade is thicker, and `words` on a `Shade` says that words stand on it over a picture.

`Surface` is one piece of glass. `Group` lets neighbours flow together, `connected` on a surface makes it one with its neighbour or lets it pull away, `interactive` turns the touch on or off.

Scrolling moves the page and draws the glass in one go (`linked-scroll.ts`, set up once in `Frame`, through the same link as every other movement), so the glass does not trail. It works for the page and for anything that scrolls in it, with a trackpad, a mouse wheel and the keyboard. The last two glide on `--motion`. A row of a `Section` settles on a card: under a finger the browser does that, and what is moved from here goes to its card on push (`materials/rests.ts`). A finger on a screen, dragging a scrollbar and zooming stay the browser's, so there the glass can be a picture behind.

`materials/liquid-glass` is the glass from Coast's UI refactor and its material lab, made faster but looking the same. Left out are the menus and toolbars built on it, and what joined it to the old UI. It has two physics: touch, for things that stay put (`press-surface.ts`), and jelly, for clear glass that travels over something, like in `Segmented`, `Switch` and `Slider` (`jelly.svelte.ts`). They are two presets of one calculation, `vendor/motion/physics.ts`, which a drag, a split and a join use too. It is a Svelte port of [unzoid/liquid-glass](https://github.com/unzoid/liquid-glass) (MIT). The licence is in `vendor/LICENSE`, the pinned version and the local changes in `vendor/UPSTREAM.md`.

The page is drawn past the edges of the screen, as far as the strongest blur on it reaches, so what leaves the screen fades out of a blur instead of dropping out of it. The pieces that cover the screen go past it too, by `--space-section`. Where the page itself ends, its last line goes on.

A button's tint for pointing, being on and being held is one rule (`materials/answer.svelte.ts`), and it belongs to glass and to the lines of a list. A button without glass never has a background, whatever its state: its text and icons say it. What is not a surface takes it with `data-tint`.

A device that cannot keep up is noticed once, for everything: `watchDevice()` in the app's root counts slow pictures, and `device.struggles` goes from 0 to 2 when three stretches of two seconds in a row spent more than three tenths of their time on pictures slower than thirty a second. The app takes one thing away with each step, the costliest first, and only where the choice was left to it: at 1 what scrolls away fades (`blurs.away`), at 2 the weather is half as strong. A step is taken while nothing moves. It is kept on the device, never goes back by itself, and 0 starts it over.

`ahead.on` is an experiment and off: a finger moves the page before any script hears of it, so glass that stands still over the page shows it a picture late. On, the page is drawn for that glass where its speed says it will be one picture on. Not for an app until it has been judged on a phone.

Two things to know about it. It sees the page by reading it, so it cannot see CSS blurs or filters, and only simple pseudo-elements, which is why the progressive blur is one of its materials. A plain body is the exception: the renderer is told what it is made of (`seenAs` in `materials/liquid-glass/seen.ts`) and draws its blur, colour, border, gradient and shadow into what the glass over it sees, and nowhere else. And it needs WebGL 2; without it, surfaces fall back to a plain fill. A browser can take that away from a page at any moment, and then the plain fill stands in for it too: the glass starts over by itself and fades back in as soon as it may. Never keep a canvas with WebGL that nothing is drawn on any more, since the browser takes the oldest one of a page away once there are more than sixteen.

Inter is in `fonts/`, under the SIL Open Font License.
