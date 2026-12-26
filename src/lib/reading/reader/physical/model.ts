import type * as THREE from 'three';
export type BindingKind = 'comic' | 'book';
export type PageGrab = {
  u?: number;
  v?: number;
  pullY?: number;
  height?: number;
};
export type Dimensions = {
  width: number;
  height: number;
};
export type Point = {
  x: number;
  y: number;
  z: number;
};
export type Rotation = [
  number,
  number,
  number
];
export type CameraPose = {
  position: Point;
  zoom: number;
  rotation: Rotation;
};
export type FocusAnchor = {
  pose: CameraPose;
  blend?: number;
  progress?: number;
};
export type FocusSession = {
  from: CameraPose;
  side: number;
  opened: boolean;
  zoomingOut: boolean;
  progress: number;
  anchor?: FocusAnchor;
};
export type PageOptions = Dimensions & {
  side?: number;
  curl?: number;
  restCurl?: number;
  corner?: number;
  bendScale?: number;
  stiffness?: number;
  grab?: PageGrab;
};
export type PhysicalState = {
  opened: boolean;
  index: number;
  busy: boolean;
  cascadeDirection: number;
  canCascade: boolean;
  curlingPages: number;
  backCover: boolean;
  focused: boolean;
  focusedPage: number | null;
  readingCover: boolean;
};
/** What stands round the book, in px of its host, so it takes the room that is left in the middle of it. */
export type Room = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};
/** What the paper looks like where nothing is printed: the sheets themselves, and the edges of all of them. */
export type PaperTone = {
  paper: string;
  edge: string;
  /** The faces of the block between the sheets. */
  block: string;
  lines: [string, string];
};
export type PhysicalOptions = {
  count: number;
  getPage(index: number): Promise<HTMLCanvasElement>;
  modelKind?: BindingKind;
  /** Of a hardback, in percent of its height, or by how many pages it has, as a comic always is. */
  thickness?: number | 'pages';
  entrance?: boolean;
  title?: string;
  controlled?: () => boolean;
  onDismiss?: () => void;
  room?: Room;
  tone?: PaperTone;
  /** One page fills the room and turns like a whole leaf: only right pages are printed. For a screen that is higher than wide. */
  single?: boolean;
  /** Opens close up to one of the two pages, where both are too small to read. */
  close?: boolean;
  /** A tap on an open book, in shares of the host. Answers whether it was for something else than turning. */
  onTap?: (tap: { x: number; y: number; page: number; u: number; v: number }) => boolean;
  onState?: (state: PhysicalState) => void;
  onError?: (error: unknown) => void;
};
export type PageMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
export type CascadeTurn = {
  from: number;
  target: number;
  direction: number;
  grab?: PageGrab;
  ready: boolean;
  start: number | null;
  progress: number;
  mesh?: PageMesh;
  maps?: THREE.Texture[];
};
export type BookMaterials = Record<'edges' | 'ivory' | 'boardEdge' | 'frontInside' | 'backInside' | 'frontOutside' | 'backOutside' | 'left' | 'right' | 'staple', THREE.Material> & {
  underLeft?: THREE.Material[];
  underRight?: THREE.Material[];
};
export type BookPose = {
  index?: number;
  stackIndex?: number;
  leftPage?: number;
  rightPage?: number;
  kind?: BindingKind;
  thickness?: number;
  frontFold?: number;
  backFold?: number;
  opening?: boolean;
  curl?: number;
  corner?: number;
  layerCurls?: readonly number[];
  coverCurl?: number;
  coverStiffness?: number;
  grab?: PageGrab;
  weightMultipliers?: readonly number[];
};
