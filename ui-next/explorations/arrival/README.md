# The way into Coast

First run, invites, sign up, sign in, the profile picker and claiming a managed profile, as one connected demo that ends inside the home page. Everything is made up; the live app is untouched.

    EXPLORATION=arrival bun run --bun vite --config ui-next/explorations/vite.config.mjs
    EXPLORATION=arrival bun run --bun vite build --config ui-next/explorations/vite.config.mjs --assetsInlineLimit 10000000

Open a take and a way directly with `#take-way`, for example `#face-invite`. `?bare` hides the demo's own bar. Empty boxes are filled in by Continue; every PIN is 1234.

- Takes: **Focus** (closest to main: one column, the picture gets clearer with every step), **Hub** (clear picture and one big line, the questions sit in the hub and fold into the pill), **Face** (your face in the middle, one question at a time, services clip on, history gathers round it, and it turns into the dial for picking a profile).
- Ways: `new`, `invite`, `join`, `back`, `claim`. State and steps are in `arrival.svelte.ts`; username and password rules come from the app's own `registration.js`.
- `parts/` is shared by all takes, `takes/` only arranges it. `App.svelte` does the landing: the background picture settles into home's hero and your face flies to the pill. `Shell.svelte` is the everyday demo's home with search top left and no left sidebar.

Different from main: imports carry on in the background instead of holding you, you pick a picture while setting up, a new server stays dark until TMDB is connected, and the last step for a new server offers an invite.
