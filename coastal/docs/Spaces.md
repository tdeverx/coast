# Spaces

## Use

While building, beside `Frame` and never in it. An app does not get it: `index.ts` leaves it out, so import the file itself.

```svelte
<script>import Spaces from '../../coastal/tools/Spaces.svelte';</script>
<Frame>…</Frame>
{#if measuring}<Spaces />{/if}
```

Text and icons should say 16, or 24 in a capsule one row high. Inside cells they say 12, because the plate adds 4. Pictures and buttons say what stands above and below them.
