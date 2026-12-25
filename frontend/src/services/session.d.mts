export interface Snapshot {quote:unknown; map:unknown}
export function sample(s:string):Promise<Snapshot|null>;
export function sessionAt(t:number):{key:string;name:string;off:boolean;regular:boolean;day:string};
export function context(s:string, record:Snapshot|null|undefined, mark:number, t:number):{
 q:{price:number; t:number; old:boolean; source:string}|null;
 g:{old:boolean;partial:boolean;t:number}|null;
 pressure:number|null;move:number|null;
};
export function rankScore(points:number, pressure:number|null, move:number|null):number|null;
export function stamp(t:number):string;
