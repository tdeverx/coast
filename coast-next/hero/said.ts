/** What the made-up titles are about, for the hero. The first ones are featured, and say why. */
const all: Record<string, { story: string; tint: string; why?: string }> = {
  saltglass: { why: 'New since Friday', tint: '#4a7f8f', story: 'A lighthouse keeper finds a bottle of sea glass that shows the last thing each piece saw. One of them saw her brother, eleven years after he drowned.' },
  'night-ferry': { why: 'Kept for later', tint: '#3f4f8a', story: 'Twelve strangers board the last crossing of the year. By midnight there are thirteen of them, and nobody can say who was not there before.' },
  'amber-route': { why: 'Your request is here', tint: '#a86a32', story: 'Two rival couriers have to share one truck across a desert that is slowly turning to resin.' },
  'first-snow': { tint: '#5f7389', story: 'A house that is only there while it snows.' },
  understory: { why: 'Handpicked', tint: '#4d7a4a', story: 'Beneath the oldest forest in the country a second one grows downwards, and it has begun to send up letters.' },
};
export const say = (id: string) => all[id] ?? {};
