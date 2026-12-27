# Switcher

<!-- options: written by `bun run docs`, from the piece itself -->

Who you are, along the top of a side, and changing that. Closed it is one line: the stack of faces, your name and one word about you. Opened it takes the whole side: the dial of faces, your status, a PIN when one is asked for, and what you put under it. It has no background of its own: it takes the place of the content, on what the side stands on.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `people` | `Person[]` | required | In an order that never changes, so everyone is always in the same place. |
| `value` | `string` | required | The id of the one in use. |
| `as` | `ComponentProps<typeof Faces>['as']` | `'dial'` | Where the stack of faces opens to, see `Faces`. A press on a `fan` or on `drift` changes at once. |
| `open` | `boolean` | `$bindable(false)` |  |
| `statuses` | `{ value: string; label: string; tone?: ComponentProps<typeof Dot>['tone'] }[]` |  | What the one in use can say about themselves. Someone with `line` and no status leaves it out. |
| `status` | `string` | `$bindable()` |  |
| `leave` | `number` | `0` | Room on the right of the closed line, in px, for what stands there in another layer. |
| `unlock` | `(id: string, digits: string) => Promise<boolean>` | required | Checks a PIN. |
| `children` | `Snippet` |  | Under the status, when it is open. |

<!-- /options -->

## Use

Goes in the `header` of a `Side`. Tell the side it is `covered` while this is open.

```svelte
<Side label="Your hub" open={hub} onclose={close} covered={who}>
  {#snippet header()}
    <Switcher {people} bind:value={me} bind:open={who} {statuses} bind:status {unlock} leave={room}>…</Switcher>
  {/snippet}
  …
</Side>
```

- Pressing a face, or Switch, changes who is in use. Turning the dial does not. Someone with `lock` is asked for a PIN first, and only `unlock` saying yes lets them in.
- Only people are in it. A place, like the one for running the server, is a row in the side.
- What is in it comes into focus while the content goes out of it, like a `page` of the [Side](Side.md). It has no background of its own: the blur and the shade behind the side stay as they are.
- Close it when the side closes. Escape goes back one step at a time: the PIN, then the dial, then the side.
- The face on top is the one from the [Pill](Pill.md): it comes from there when the side opens and goes back when it closes, from wherever it is, also from the dial.
- `leave` is the room the buttons of the pill take in the layer above. Bind it from their `Dock`.

`as` is where the faces open to, the same four as in `Faces`. On a `dial` and a `wheel` people first turn to someone and then switch. On a `fan` and on `drift` one press on a face switches at once, or asks for the PIN.
