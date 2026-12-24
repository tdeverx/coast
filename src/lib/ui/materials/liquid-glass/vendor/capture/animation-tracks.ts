/** CSS event keys or Web Animations API objects. Several can run on one element. */
export type AnimationKey = string | Animation;

/** Keep independent tracks alive until their own end, including overlapping reversals. */
export class AnimationTracks<T> {
  private readonly entries = new Map<T, Map<AnimationKey, number>>();

  begin(target: T, key: AnimationKey): void {
    let tracks = this.entries.get(target);
    if (!tracks) this.entries.set(target, (tracks = new Map()));
    tracks.set(key, (tracks.get(key) ?? 0) + 1);
  }

  end(target: T, key: AnimationKey): boolean {
    const tracks = this.entries.get(target);
    const count = tracks?.get(key);
    if (!tracks || count === undefined) return false;
    if (count > 1) tracks.set(key, count - 1);
    else tracks.delete(key);
    if (!tracks.size) this.entries.delete(target);
    return true;
  }

  keys(): IterableIterator<T> { return this.entries.keys(); }
  delete(target: T): void { this.entries.delete(target); }
  clear(): void { this.entries.clear(); }
}
