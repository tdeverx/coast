## Use

Goes in the `header` of a `Side`. Tell the side it is `covered` while this is open.

```svelte
<Side label="Your hub" open={hub} covered={who}>
  {#snippet header()}
    <Switcher {people} bind:value={me} bind:open={who} {statuses} bind:status {unlock} leave={room}>…</Switcher>
  {/snippet}
  …
</Side>
```

- Pressing a face, or Switch, changes who is in use. Turning the dial does not. Someone with `lock` is asked for a PIN first, and only `unlock` saying yes lets them in.
- Something that is not a person, like the server, is one more face. Leave `statuses` out while it is in use and its `line` stands under the name.
- Close it when the side closes. Escape goes back one step at a time: the PIN, then the dial, then the side.
- `leave` is the room the pill and its buttons take in the layer above. Bind it from their `Bar`.
