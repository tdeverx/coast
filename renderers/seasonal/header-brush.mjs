import {brushInfluence} from './deposit-physics.mjs';
import {clamp} from './surfaces.mjs';

// Socket coordinates follow the local trim canvas. The pointer stroke is in viewport pixels.
export function brushTrim(sockets, stroke, originX, originY) {
  const speed = Math.min(1, Math.hypot(stroke.vx, stroke.vy) / 800);
  const horizontal = stroke.dx / stroke.length;
  let hit = false;
  for (const socket of sockets) {
    const x = originX + socket.x;
    const y = originY + socket.y;
    const weight = brushInfluence(x, y, stroke);
    if (!weight) continue;
    // A vertical pass nudges ornaments on opposite sides of its path apart.
    const side = Math.sign(x - (stroke.x + stroke.dx / 2)) || Math.sign(stroke.dy);
    const direction = Math.abs(horizontal) >= .25 ? horizontal : side * .55;
    const travel = Math.min(1, stroke.length / (14 * socket.scale));
    const impulse = weight * travel * (.2 + .65 * speed) * direction;
    socket.kick = clamp((socket.kick || 0) + impulse, -1, 1);
    hit = true;
  }
  return hit;
}
