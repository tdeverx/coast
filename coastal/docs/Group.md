# Group

<!-- options: written by `bun run docs`, from the piece itself -->

Surfaces of the same glass that belong together. Close to each other they flow into one shape, like drops. One inside another is part of it, so what stands in either can flow together.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `material` | `'glass' \| 'clear'` | `'glass'` | The finish they share. |
| `gap` | `'tight' \| 'nest' \| 'gap'` | `'nest'` | At `tight` they touch and flow together, at `gap` they stay apart. |
| `at` | `'middle' \| 'top' \| 'bottom'` | `'middle'` | How they line up when they are not all as high. |
| `down` | `boolean` | `false` | Under each other, as wide as there is room, instead of side by side. |
| `end` | `boolean` | `false` | Those under each other stand at the far end, each as wide as what it says. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Buttons that belong together, like the ones on a player. Each one is a surface of its own, made of the same glass as the group.

```svelte
<Group gap="tight">
  <Surface material="glass" shape="circle" label="Back" onclick={back}><Icon name="left" /></Surface>
  <Surface material="glass" shape="circle" label="Close" onclick={close}><Icon name="close" /></Surface>
</Group>
```

### Connect and pull away

Give a surface in the group `connected`. On, it is one with the nearest surface that has none of its own, or has it off. Off, it pulls away to its own place, with a thread of glass that thins until it snaps. The movement and its timing are built in, so whatever uses it moves the same.

```svelte
<Group gap="gap">
  <Surface material="glass" shape="circle" label="Settings" connected={!hub} onclick={settings}><Icon name="layers" /></Surface>
  <Surface material="glass" shape="round" nest label="Your hub" onclick={toggle}>…</Surface>
</Group>
```

- What connects has to be in the same group, so also in the same layer: glass in two layers is drawn apart and cannot flow together.
- It is small while it touches what it leaves or flows into, so that never bulges: a third of its size at half the way. What is in it has blurred and faded away before it runs into the other, and comes only once it stands clear.
- Something longer than what it belongs to, like the list under a [Search](Search.md), leaves and comes back by the end that faces it. So it hangs from that until the thread snaps, however long it is.
- A group draws twelve pieces at most, with what is on its way out among them.
- Connected, it cannot be pressed or tabbed to. Its place stays free, so nothing jumps when it comes back.
- `onjoin` tells when it has flowed in and is out of sight. That is when to change what is in it, before it pulls away again.
- It can be turned round halfway. With reduced motion it is simply there or not.

A group inside a group is part of it, so a [Button](Button.md) before a [Search](Search.md) can flow into it. Only the outer one counts for the finish.

Glass that stands inside a surface of the group, like a button in a pill, lies on it as glass of its own. It does not flow into the group and nothing connects with it.

`at="top"` lines them up along the top, when one of them grows down.

### How it bounces

Every split, join and change of size bounces by the same calculation as a drag that is let go. What it does depends only on how the way ends (`rebound` in `materials/liquid-glass/press-surface.ts`):

| Ends | When | What it does |
| --- | --- | --- |
| It leaves | A piece splits off | While the thread holds, both are pulled towards each other, harder the longer it gets, like a drag. It snaps and both let go: what is left springs back, away from the break, and the piece goes on at the speed it had. |
| It hits | A piece flows back, or glass shrinks | What it runs into is squashed, gets all its speed and goes the way it was going. |
| It stops | Glass has grown, or was moved along by what made room or left | It goes on a little at the speed it had, stretched, and comes back. |

- The force is the speed it really had, that way. Turned round halfway only the way back counts, and a thread that did not snap just lets go. A finger that holds it halfway pulls the thread too, and what it lets go of goes on at the speed of the finger.
- Whatever takes part in one movement bounces on one spring, that of the piece that is left, hit or grown, so a small circle and a wide pill move as one. Never further than a press goes.
- **The one approved exception:** the bar of a `FullPlayer`, the pill of its `Chat` with the controls in it, is `anchored` (on `Surface`). What splits off it or flows back into it bounces as described here, and the bar itself is never pulled, knocked or carried on by that, also not when it grows or shrinks. It still answers a pointer and stretches under a drag. The owner asked for this on 26 December 2026, so a consistency pass leaves it as it is. Nothing else is anchored.
- Glass that comes apart as a whole, like the button of a [Pin](Pin.md), has nothing left behind: every piece is pulled towards the middle, and goes on its own way when the threads snap. Back, they run into it from both sides at once, so it is squashed and stays where it is (`parts` of `share`).
- A drag that is let go goes back harder the further it went, up to twice as fast as its spring alone would take it (`snaps`). A short one is as it was. A thread that snaps lets go the same way.
- What can split or join always bounces, also when it cannot be pressed. Other glass that does not answer a hand (`interactive`) stands still.
- What stands in glass is held at its corner and stretches with it, while it bounces and while it goes to another size, never more than under a hand. No piece does that itself.

The numbers are in `materials/liquid-glass/vendor/motion/physics.ts`: two presets, `touch` for glass that stays in its place and `jelly` for clear glass that travels over something. A preset is only springs and distances for small and for large glass, and `grown` in it is the one place that says what size does.

Each surface in the group answers with a tint of its own. Where two flow together the one runs out into the other.

`down` puts them under each other, as wide as there is room, like the rows in a side. With `end` each is only as wide as what it says and stands at the far end.

When the material is no glass (`theme`, see the README) they stand and move in the same way, but touch instead of flowing together, and there is no thread between them. With `flows` on they do flow together, and the glass draws them for only as long as they touch.

Glass that stands in a bar of glass, like the button at the end of a [Search](Search.md), is never part of its shape. While that bar gets lower, as when it merges, what stands in it gets smaller with it and keeps the same gap on every side, so it never reaches over the edge (`materials/fitted.ts`). Every nested glass does this by itself. In a pill that is low on purpose, like the small controls of a [Chat](Chat.md), it stands closer than that. `data-near` round it says so, and then it only gets smaller once `--space-tight` no longer fits.
