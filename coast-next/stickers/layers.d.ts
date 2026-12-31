export type Layer = { what: string; detail: string; colours: string };
export const layerOf: (id: string) => Layer | undefined;
export const bareId: (id: string) => string;
export function layered(image: HTMLCanvasElement, layer: Layer | undefined, picked: string[]): HTMLCanvasElement;
