declare module 'virtual:media' {
  type Art = { id: string; name: string; art: string };
  const media: { books: (Art & { by: string; pages: number; page: number })[]; albums: (Art & { by: string })[]; games: { id: string; name: string; hours: number; left: number; tall: string; wide: string | null; logo: string | null; tint: string }[]; artists: { name: string; art: string }[] } | null;
  export default media;
}
