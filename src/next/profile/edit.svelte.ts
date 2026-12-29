import type { ProfileLook, ProfileTop } from '#lib/profile/top.js';
import { change } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { told } from '../notes/told';

type Open = Extract<ProfileTop, { closed: false }>;
type Choice = ProfileLook & { picture?: ShelfItem; story: string };

/** One owner, one edit at a time. Fast choices replace the pending save, never one already in flight. */
export class Editing {
  look = $state.raw<Choice>()!;
  #saved: Choice;
  #saving = false;
  constructor(readonly owner: Open, private current: () => boolean) {
    this.#saved = this.look = { ...owner.edit!, picture: owner.picture, story: owner.story };
  }

  set = (part: Partial<Choice>) => {
    const next = { ...this.look, ...part };
    if (part.story !== undefined) next.story = part.story.trim();
    if (Object.keys(part).every(key => next[key as keyof Choice] === this.look[key as keyof Choice])) return;
    this.look = next;
    void this.#save();
  };

  async #save() {
    if (this.#saving) return;
    this.#saving = true;
    try {
      while (this.#saved !== this.look && this.current()) {
        const next = this.look;
        const { picture, story, ...switches } = next;
        try {
          await change('profile', {
            action: 'top', ...switches, mediaId: picture?.id,
            ...story !== this.#saved.story && { bio: story },
          });
          this.#saved = next;
        } catch (cause) {
          if (this.look === next) {
            this.look = this.#saved;
            told.failed('The top of your page', cause, () => this.set(next));
          }
        }
      }
    } finally {
      this.#saving = false;
    }
  }
}
