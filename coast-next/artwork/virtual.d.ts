declare module 'virtual:artwork' {
  const real: import('./picking.svelte').Found[] | null;
  export default real;
}
