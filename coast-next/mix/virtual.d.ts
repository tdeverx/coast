declare module 'virtual:mix' {
  const real: { shows: { id: string; name?: string; tall?: string; wide?: string; at: number; waits?: number; seasons: { n: number; parts: { name: string; minutes: number; art?: string | null }[] }[] }[]; movies: string[]; more: string[] } | null;
  export default real;
}
