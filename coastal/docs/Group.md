# Group

<!-- options: written by `bun run docs`, from the piece itself -->

Surfaces of the same glass that belong together. Close to each other they flow into one shape, like drops.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `material` | `'glass' \| 'clear'` | `'glass'` | The finish they share. |
| `gap` | `'tight' \| 'nest' \| 'gap'` | `'nest'` | At `tight` they touch and flow together, at `gap` they stay apart. |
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
