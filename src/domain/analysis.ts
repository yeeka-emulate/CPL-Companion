import {absolute,dateFromAbsolute} from './calendar';
import type {AnalysisBlock,Assumptions} from './types';
export function validateAnalysis(blocks:AnalysisBlock[],mode:Assumptions['analysisQuotaMode']){
 const days=new Set<number>(),quota=new Map<string,number>(),errors:string[]=[];
 for(const b of blocks){
  if(!Number.isInteger(b.durationDays)||b.durationDays<1||b.durationDays>7){errors.push(b.id+': duration 1–7 days');continue}
  let first:number;
  try{first=absolute({season:b.startSeason,day:b.startDay})}catch{errors.push(b.id+': invalid date');continue}
  for(let offset=0;offset<b.durationDays;offset++){
   const n=first+offset;
   if(days.has(n))errors.push(b.id+': overlapping analysis on '+n);
   days.add(n);
   const season=mode==='start-season'?b.startSeason:dateFromAbsolute(n).season;
   const key=b.playerId+'|'+season;
   quota.set(key,(quota.get(key)??0)+1);
  }
 }
 for(const [key,count] of quota)if(count>14)errors.push(key+': exceeds 14 days');
 return errors;
}
