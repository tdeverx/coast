declare module 'virtual:shared' {
  type One = { name: string; of?: string; by?: string; place?: string; year?: number | null; minutes?: number | null; pages?: number; certificate?: string | null; story?: string; tall: string; large?: string | null; soft: string };
  const real: { movie: { id: string; soft: string }; episode: One; comic: One; song: One; /** Who is in the movie. */ people: { name: string; as: string; art?: string | null }[]; /** Pictures to pick from, and what they are from. */ faces: { name: string; of: string; art: string }[] } | null;
  export default real;
}
