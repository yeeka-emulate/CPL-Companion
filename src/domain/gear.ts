import type {PartialSkills,Skills,Player,MatchType} from './types';
import {consumesGear} from './rules';
import {effectiveSkills,rating} from './projection';
export type GearItem={id:string;slot:'mouse'|'mousepad'|'headset'|'keyboard';boosts:PartialSkills;uses:number|null;equippedBy?:string;cost?:number};
export function remainingUses(item:GearItem,matches:{type:MatchType;enabled:boolean}[]){
 return item.uses===null?null:Math.max(0,item.uses-matches.filter(m=>consumesGear(m.type,m.enabled)).length);
}
export function loadoutRating(p:Player,base:Skills,items:GearItem[],weights:Skills){
 const slots=new Set<string>(),boosts:PartialSkills={};
 for(const item of items){if(slots.has(item.slot))throw new Error('Duplicate gear slot');slots.add(item.slot);if(item.uses===0)continue;for(const k of Object.keys(item.boosts) as (keyof Skills)[])boosts[k]=(boosts[k]??0)+(item.boosts[k]??0)}
 return rating(effectiveSkills(base,p,boosts),weights);
}
