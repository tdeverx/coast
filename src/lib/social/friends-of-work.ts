/** A friend who has something to do with a title, with only what they share about it. */
export type WorkFriend = {
  id: string; username: string; avatar: string | null; rating: number | null; watched: boolean;
  /** Of a show or a season. */
  episodes: number;
  started: boolean;
  /** Kept for later. */
  saved: boolean;
};
