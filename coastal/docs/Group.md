# Group

<!-- options: written by `bun run docs`, from the piece itself -->

Surfaces of the same glass that belong together. Close to each other they flow into one shape, like drops.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `material` | `'glass' \| 'clear'` | `'glass'` | The finish they share. |
| `gap` | `'tight' \| 'nest' \| 'gap'` | `'nest'` | At `tight` they touch and flow together, at `gap` they stay apart. |
| `at` | `'middle' \| 'top'` | `'middle'` | How they line up when they are not all as high. |
| `down` | `boolean` | `false` | Under each other, as wide as there is room, instead of side by side. |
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
- Connected, it cannot be pressed or tabbed to. Its place stays free, so nothing jumps when it comes back.
- `onjoin` tells when it has flowed in and is out of sight. That is when to change what is in it, before it pulls away again.
- It can be turned round halfway. With reduced motion it is simply there or not.

Glass that stands inside a surface of the group, like a button in a pill, lies on it as glass of its own. It does not flow into the group and nothing connects with it.

`at="top"` lines them up along the top, when one of them grows down.

What pulls away rebounds as its thread snaps, and pulls its neighbour along that far. What it flows back into is knocked on the way it was going. So everything bounces in the direction of travel, and springs back. That is the touch of the glass itself (`nudge` in `vendor/motion/press.ts`), on the spring of a released press and never further than a press goes, so every connection moves the same. The same bounce comes at the end when glass changes size, and glass beside it that has to make room goes along. Whatever takes part in one movement bounces on one spring, that of the piece that sets it off, so a small circle and a wide pill move as one. It all goes through `bounce` in `materials/liquid-glass/press-surface.ts`, and nothing calls the touch of a single piece. Glass that does not answer a hand (`interactive`) stands still.

Each surface in the group answers with a tint of its own. Where two flow together the one runs out into the other.

`down` puts them under each other, as wide as there is room, like the rows in a side.
