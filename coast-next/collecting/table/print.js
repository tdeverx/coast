// A card as a thing: the collector card of `renderers/awards`, exactly as it is, printed with a picture of this demo.
import { achievementCard, milestones } from '../../../renderers/awards/achievement-card.js';
import { prepare } from '../../../renderers/awards/artwork.js';

const pictures = new Map();
export function picture(url) {
  if (!pictures.has(url)) pictures.set(url, (async () => { const image = new Image(); image.src = url; await image.decode(); return image; })());
  return pictures.get(url);
}
const arts = new Map();
/** As the renderer wants it, with how deep everything in it stands. That comes from the painting, so nothing has to guess it. */
async function artOf(url, deep) {
  if (!arts.has(url)) arts.set(url, (async () => {
    const one = prepare(await picture(url));
    if (deep) one.depthFrame = prepare(await picture(deep)).frame;
    return one;
  })());
  return arts.get(url);
}
/** One card in one finish. `show` is its deck, `finish` one of the renderer's. */
export async function printCard(card, show, finish, redraw) {
  const [front, scene, alternate] = await Promise.all([artOf(show.logo), artOf(card.tall, card.deep), card.other ? artOf(card.other, card.deep) : undefined]);
  milestones[card.id] = { name: card.name, criterion: card.line };
  return achievementCard({ front, scene, sceneItem: { id: `tv/${card.id}`, title: show.name, year: show.year }, alternate, cardFinish: finish, year: show.year, medium: 'Series', milestone: card.id, stats: { genre: show.genre }, redraw });
}
