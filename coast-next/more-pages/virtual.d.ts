declare module 'virtual:pages' {
  type Someone = { name: string; as: string; art: string | null };
  const real: {
    faces: Record<string, string>; cast: Record<string, Someone[]>; cast_order: string[];
    /** Which titles stand where, by list. */
    picks: Record<string, string[]>;
    person: { name: string; born: string; from: string; story: string };
    roles: { id: string; as: string; note?: string }[]; with: { name: string; ids: string[] }[]; castOf: { name: string; as: string }[];
    houses: { id: string; kind: 'network' | 'studio'; name: string; since: number; story: string }[]; worlds: { name: string; list: string }[];
    /** Who is in the title that others are like, and where else they are, with who they are there. Who made it. */
    shared: { name: string; titles: [id: string, as: string][] }[]; maker: string;
  } | null;
  export default real;
}
