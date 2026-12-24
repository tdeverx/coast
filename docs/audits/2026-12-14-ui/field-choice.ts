export type FieldChoice = {
  selected:boolean; inactive?:boolean; detail?:string;
  scale?:'small'|'regular'|'large';
  image?:{src:string;kind:'logo'|'thumbnail'};
  alignVisuals?:boolean;
  menu?:{keepOpen:boolean;kind?:'radio'|'checkbox'|'action'};
  onselect:(event:MouseEvent)=>void;
  onkeydown?:(event:KeyboardEvent)=>void;
};
