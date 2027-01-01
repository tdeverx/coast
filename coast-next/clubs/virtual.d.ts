declare module 'virtual:clubs' { const kept: { titles: Record<string, import('./club.svelte').Thing>; parts: Record<string, { name: string; art: string }[]> }; export default kept; }
