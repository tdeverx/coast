const swatches = {
  warm: ['#F18675', '#F4AA64', '#F0CF87', '#D76784'],
  cool: ['#7DCBB9', '#77B2DF', '#A699E1', '#B9DCED'],
  gold: ['#AA773D', '#D7A854', '#F4DB98', '#FFF1C8'],
  pastel: ['#F2B5CB', '#EACF9A', '#B5CDA7', '#B2C7EB', '#D6BBEB'],
  rose: ['#EE8C9F', '#F5B7CF', '#D7729A', '#FFE0D8'],
  marigold: ['#E78020', '#FFBC33', '#EBA020', '#E45C19'],
  redgold: ['#CD3841', '#F35B4B', '#DBA941', '#FFE099'],
  rainbow: ['#EA6973', '#F3A063', '#F6D675', '#80C698', '#85B9ED', '#B39ADD'],
  trans: ['#7BCCE9', '#F2ABC1', '#FFF8F4', '#F2ABC1', '#7BCCE9'],
  bi: ['#DB5393', '#B474B7', '#5E88CD'],
  pan: ['#EF68A2', '#F6D264', '#62B9DA'],
};
export function paletteColors(key) { return Object.hasOwn(swatches,key) ? swatches[key] : null; }
