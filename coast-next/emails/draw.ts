// Paints the pictures the emails carry, with the kit's own sea and wall. `draw.mjs` saves them. Only for that, nobody opens it.
import '../../coastal/tokens/tokens.css';
import { cornered, LEAN, spotsOf } from '../../coastal/elements/leaning';
import { flat, painter } from '../../coastal/effects/sky';
import { skies, type SkyName } from '../../coastal/tokens/sky';
import { from } from '../for-you/media';
import { CARD, rgb } from './ideas';

const canvas = () => document.createElement('canvas');
/** Down to what the words stand on, the way the hero ends: black, or white in a light mail app. */
function ended(source: CanvasImageSource, width: number, height: number, begins: number, ends = 1, ground = '0,0,0') {
  const to = Object.assign(canvas(), { width, height }), pen = to.getContext('2d')!;
  pen.drawImage(source, 0, 0, width, height);
  const down = pen.createLinearGradient(0, height * begins, 0, height * ends);
  // by hand: the steps of a smooth curve
  for (let i = 0; i <= 12; i++) { const at = i / 12; down.addColorStop(at, `rgba(${ground},${at * at * (3 - 2 * at)})`); }
  pen.fillStyle = down; pen.fillRect(0, 0, width, height);
  return to.toDataURL('image/png');
}
/** The paper of a ticket: the picture once more, blurred, with as much of the ground over it as the kit's `Stub` has. */
function paper(source: CanvasImageSource, over: string) {
  const to = Object.assign(canvas(), { width: 600, height: 260 }), pen = to.getContext('2d')!;
  pen.filter = 'blur(36px)'; pen.drawImage(source, -90, -90, 780, 440);
  pen.filter = 'none'; pen.fillStyle = over; pen.fillRect(0, 0, 600, 260);
  return to.toDataURL('image/png');
}
const WHITE = '255,255,255', PAPER = 'rgba(38,38,38,0.6)', DAY = 'rgba(255,255,255,0.62)'; // by hand: words can be read on it
async function draw() {
  const made: Record<string, string> = {}, easel = canvas(), brush = painter(easel)!;
  const sea = (name: SkyName, width: number, height: number) => { Object.assign(easel, { width, height }); brush.paint(flat(skies[name]), 8, 2.75); return easel; };
  for (const name of ['dawn', 'dusk', 'night', 'clear', 'overcast'] as const) {
    made[name] = ended(sea(name, 1200, 720), 1200, 720, 0.6);
    made[`${name} tall`] = ended(sea(name, 1000, 1500), 1000, 1500, 0.42, 0.72);
    made[`${name} day`] = ended(sea(name, 1200, 720), 1200, 720, 0.55, 1, WHITE);
    made[`${name} tall day`] = ended(sea(name, 1000, 1500), 1000, 1500, 0.36, 0.6, WHITE);
    made[`${name} ticket`] = paper(sea(name, 1200, 600), PAPER); made[`${name} ticket day`] = paper(sea(name, 1200, 600), DAY);
    // Into a card: the same picture for all, with the end in the colour of the card.
    for (const [way, card] of [['', CARD.dark], [' day', CARD.day]] as const) made[`${name} fading${way}`] = ended(sea(name, 1200, 720), 1200, 720, 0.52, 0.97, rgb(card).join(','));
    made[`${name} card`] = sea(name, 1200, 600).toDataURL('image/png');
  }
  const wall = Object.assign(canvas(), { width: 1200, height: 760 }), pen = wall.getContext('2d')!;
  const arts = await Promise.all(from(0).map(async ({ tall }) => { const image = new Image(); image.src = tall!; await image.decode(); return image; }));
  pen.fillRect(0, 0, 1200, 760); pen.translate(600, 380); pen.rotate(LEAN * 2 * Math.PI);
  // by hand: more columns than the kit's wall has, since this one is wide: three of them beside each other
  for (const side of [-1, 0, 1]) for (const spot of spotsOf(660, 900, 24, arts.length)) {
    const x = spot.x + side * (3 * (spot.width + 24));
    pen.save(); cornered(pen, { ...spot, x }, 40); pen.clip(); pen.drawImage(arts[(spot.of + (side + 1) * 5) % arts.length]!, x, spot.y, spot.width, spot.height); pen.restore();
  }
  made.wall = ended(wall, 1200, 760, 0.35);
  made['wall day'] = ended(wall, 1200, 760, 0.35, 1, WHITE);
  made['ticket wall'] = paper(wall, PAPER); made['ticket wall day'] = paper(wall, DAY);
  return made;
}
Object.assign(window, { drawn: draw() });
