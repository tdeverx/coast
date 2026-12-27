declare module 'virtual:media' {
  const real: import('./data').Media | null;
  export default real;
}
