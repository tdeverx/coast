declare module 'virtual:media' {
  const real: import('./media').Media | null;
  export default real;
}
