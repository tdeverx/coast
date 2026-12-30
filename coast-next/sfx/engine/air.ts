import { clamp, noise } from './noise';

/** The wind, one for everything an effect does: what falls, what lies and what is blown off that all ask the same air. In px a second. */
export class Air {
  now = 0;
  /** How fast it goes, -100 to 100, to the left below 0. */
  speed = 0;
  /** How hard it blows, 0 to 100: how rough its gusts are, and how much of what lies it takes along. */
  strength = 0;
  /** Which way it has been leaning on everything, -1 to 1. It takes a while to turn, as drifts do. */
  lean = 0;
  step(dt: number) {
    this.now += dt;
    this.lean += (clamp((this.speed / 100) * (0.35 + this.strength / 70), -1, 1) - this.lean) * Math.min(1, dt * 0.8);
  }
  /** Here and now. Gusts travel along with it, so they are seen to come past. */
  at(x: number, y: number) {
    const speed = this.speed * 4.4, rough = this.strength / 100, way = Math.sign(speed) || 1, t = this.now;
    const far = (x - way * t * (120 + Math.abs(speed))) / 520, gust = noise(far, t * 0.22) ** 2 * 1.9 + noise(far * 3.1, y / 260 + t * 0.4) * 0.5 - 0.62;
    // With no speed of its own, hard air only pushes to and fro.
    return { x: speed * (1 + 1.15 * rough * gust) + 210 * rough * (noise(x / 330, y / 330 + t * 0.35) - 0.5), y: 170 * rough * (0.3 + Math.abs(this.speed) / 100) * (noise(x / 210 - way * t * 0.6, y / 210 + 40) - 0.5) };
  }
  /** How much of what lies it moves, from 0. Under a breeze nothing. From there on it goes up fast, as real drifting snow does. */
  force(wind: number) { const hard = this.strength / 100; return clamp((Math.abs(wind) * (0.25 + 1.1 * hard) - 60) / 420, 0, 1.1) * hard ** 0.7; }
  /** How much fine dust it lifts, 0 to 1. That is light, so a breeze has some of it up in its gusts, long before anything drifts. */
  lifts(wind: number) { const hard = this.strength / 100; return clamp((Math.abs(wind) * (0.5 + hard) - 25) / 330) ** 0.6 * hard ** 0.5; }
}
