// What these ideas are made of: pieces of the kit, and how the kit moves and answers. What is approved moves in there with its docs.
export { Avatar, Blurred, Button, Card, Cutout, Heads, Icon, Look, Media, Plane, Shade, Strip, Swap, Text } from '../../coastal';
export { useMotion } from '../../coastal/materials/linked.svelte';
export { useAnswer } from '../../coastal/materials/answer.svelte';
export { useNearby } from '../../coastal/elements/nearby.svelte';
export { pointed } from '../../coastal/materials/pointed';
/** Numbers for the CSS of a piece. */
export const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
