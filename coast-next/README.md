# The new front end

Built on [Coastal](../coastal/README.md) and nothing else. Not connected to the live app. All titles are made up.

- `for-you/`: the core structure of For You. Bones only.
- `for-you/review/`: a panel for trying it, which switches layers on and off and lists every value. Not part of the page.

    bun run --bun vite --config coast-next/vite.config.mjs          # try it, port 4370
    bun run --bun vite build --config coast-next/vite.config.mjs    # static copy in coast-next/.preview

Pages only arrange pieces. `cd coastal && bun run check` fails on any styling here.
