// What a way leaves out that is not a line of the glass. Loaded before everything else on the page.
const way = new URLSearchParams(location.search).get('way');
if (way === 'half') Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 });
if (way === 'off') document.head.append(Object.assign(document.createElement('style'), { textContent: 'canvas { display: none !important }' }));
