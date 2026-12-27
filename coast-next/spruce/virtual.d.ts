declare module 'virtual:spruce' {
  const real: {
    /** Which titles stand where, by their ids. `at` is the minute someone stopped the movie. */
    movie: string; at: number; show: string; weekly: string; set: { name: string; story: string; ids: string[] };
    /** The scenes of the movie, by the minute they begin. `soft` is out of focus already, for what someone has not seen. */
    scenes: { name: string; at: number; art: string; small: string; soft: string }[];
    /** A picture without lettering for each title of the collection, by its id. */
    panels: Record<string, string>;
    seasons: { art: string; tall: string }[];
    /** Who is in the whole collection. */
    people: { name: string; as: string; art: string }[];
  } | null;
  export default real;
}
