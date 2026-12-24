## Use

Usually through `Switcher`, which gives it a name, a status and a PIN.

```svelte
<Faces {people} value={me} {open} bind:front label="Profiles" onopen={show} onpick={pick} />
```

It never changes who is in use by itself, it says who was picked. Turning the dial only looks around: `front` is who is in the middle. Three faces show at a time. With more than four people the dial goes round, with fewer it has two ends.

The stack and the dial are the same faces, so opening it moves them there, on carry. All sizes come from one control: a face is one high in the stack, three in the middle of the dial and half of that beside it.
