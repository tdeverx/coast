# Chart kit

Charts that know nothing about Coast. They take plain numbers, labels and image
addresses, and take their motion from the page (`shared/feel.ts`) and their colours
from `chart.css`. Everything Coast-specific (media types, words, made-up data) is in
`../coast`.

One behaviour, everywhere:

- The number at the top says **how much**. It rolls to whatever you touch.
- The glass lens says **where**. It rides the axis on a spring.
- Everything you are not touching steps back. Nothing ever covers the data.
- Point to look, press to keep, Escape or press again to let go. Drag on touch.
  Arrow keys, Home and End do the same from the keyboard.
- Every chart has a table behind the list button.
