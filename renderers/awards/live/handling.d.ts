type State={yaw:number;pitch:number;lean:number;yawSpeed:number;pitchSpeed:number;leanSpeed:number;curl:number;bow:number;twist:number;goal:number|null;landing:boolean};
export type Handling={
  readonly state:State;rest:{yaw:number;pitch:number};
  use(material:string):void;place(yaw:number,pitch?:number):void;
  grab(x:number,y:number):void;drag(yaw:number,pitch:number,now:number):void;release(now:number,throws?:boolean):void;
  push(x:number,y:number):void;nudge(yaw:number,pitch:number):void;turnTo(yaw:number):void;land(yaw:number,thrown?:boolean):void;
  step(dt:number,going:{idle?:number;swaying?:number}):boolean;
  awake(idle:number):boolean;readonly held:boolean;readonly pace:number;
};
export const materialOf:Record<string,string>;
export function createHandling():Handling;
