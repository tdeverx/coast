# Apart

<!-- options: written by `bun run docs`, from the piece itself -->

A place for one piece of the kit on a page that is not built with it, like a button on the site an app is replacing. The tokens count only in here, so nothing on that page looks different. What stands in it is drawn by the page itself, never by the renderer.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For the site an app is replacing: one button of the new one, as the way into it. Take it from `coastal/apart`, which leaves out `Frame`, since that gives the tokens and the start of every element to the whole page.

```svelte
<script lang="ts">
  import { Apart, Button } from 'coastal/apart';
</script>

<Apart><Button icon="sparkle" label="New Coast" onclick={go} /></Apart>
```

- It is in the ready finish that is no glass (`plain` in `tokens/materials.ts`), so that page loads no renderer. It answers a hand by its tint and its light, and does not lift.
- `coastal/apart` holds only what is in use there. A piece that needs a layer, like a menu or a dialog, cannot stand in it, because only `Frame` stacks things.
- A page that is built with the kit never needs it.
