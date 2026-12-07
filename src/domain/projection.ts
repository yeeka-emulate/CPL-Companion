import {SKILLS,type Skills,type Player,type PartialSkills,type GameDate,type AnalysisBlock,type Assumptions,type ScheduledMatch} from './types';
import {absolute,addDays,ageAt,birthdayAt} from './calendar';
import {NATURAL_CAP,GAME_ENGINE_CAP,decayPerDay,retirementAge,trainingMultiplier,heart,has,xpGain,leadershipGain,countsForCareer} from './rules';
const PRIORITIES=[['aim','hand'],['quick','det'],['awa','mov'],['gms','tp']] as const;
const complete=(s:PartialSkills):s is Skills=>SKILLS.every(k=>typeof s[k]==='number'&&Number.isFinite(s[k]));
export const total=(s:Skills)=>SKILLS.reduce((n,k)=>n+s[k],0);
export function rating(s:Skills,w:Skills){const sum=total(w);return sum>0?SKILLS.reduce((n,k)=>n+s[k]*w[k],0)/sum:null}
export function distribute(sk:Skills,lim:Skills,points:number){
 for(const group of PRIORITIES){
  while(points>1e-8){
   const open=group.filter(k=>sk[k]<lim[k]-1e-8);
   if(!open.length)break;
   const step=points/open.length;let used=0;
   for(const k of open){const gain=Math.min(step,lim[k]-sk[k]);sk[k]+=gain;used+=gain}
   if(used<1e-8)break;points-=used;
  }
 }
 return sk;
}
// Expected-value approximation of random decay, not a reconstruction of actual per-skill losses.
export function decay(sk:Skills,points:number){
 while(points>1e-8){
  const open=SKILLS.filter(k=>sk[k]>1e-8);if(!open.length)break;
  const step=points/open.length;let used=0;
  for(const k of open){const lost=Math.min(step,sk[k]);sk[k]-=lost;used+=lost}
  if(used<1e-8)break;points-=used;
 }
 return sk;
}
export function effectiveSkills(sk:Skills,p:Player,gear:PartialSkills={},morale=0,heartBonus=0):Skills{
 const result={...sk};
 for(const k of SKILLS){
  const fragger=has(p,'fragger')?(['mov','quick','det'].includes(k)?.02:['tp','gms','awa'].includes(k)?-.02:0):0;
  // GE cap 110 confirmed by maintainer for S17; boost composition remains an estimate.
  result[k]=Math.max(0,Math.min(GAME_ENGINE_CAP,(sk[k]+(gear[k]??0))*(1+heartBonus+Math.max(0,Math.min(.03,morale))+fragger)));
 }
 return result;
}
export function project(p:Player,snapshot:GameDate,target:GameDate,a:Assumptions,blocks:AnalysisBlock[]=[],matches:ScheduledMatch[]=[]){
 const start=absolute(snapshot),end=absolute(target);
 if(end<start||end-start>35*30)throw new RangeError('Projection outside supported horizon');
 if(p.age===null||p.day===null||!complete(p.skills)||!complete(p.limits))return {status:'incomplete' as const};
 const sk:Skills={...p.skills},lim:Skills={...p.limits};
 for(const k of SKILLS){if(sk[k]<0||lim[k]<sk[k]||lim[k]>NATURAL_CAP) return {status:'incomplete' as const};}
 let games=p.games,xpPoints=0,leadershipPoints=0,age=p.age;
 const academy=p.source==='academy'||p.source==='tryout';
 const series:{date:GameDate;total:number;age:number}[]=[{date:snapshot,total:total(sk),age}];
 const graduation=academy&&age<20?birthdayAt(age,p.day,snapshot,20):null;
 let status:'active'|'retired'|'awaiting-graduation'|'academy' = academy?(age<20?'academy':'awaiting-graduation'):'active';
 if(!academy&&age>=retirementAge(p))status='retired';
 for(let i=1;i<=end-start;i++){
  const date=addDays(snapshot,i);const n=start+i;
  const previousAge=age;age=ageAt(p.age,p.day,snapshot,date);
  if(!academy&&age>=retirementAge(p)){status='retired';break}
  if(academy&&age>previousAge&&age<=20){
   const chosen=p.limitPlan?.[String(age)];
   if(chosen)lim[chosen]=Math.min(NATURAL_CAP,lim[chosen]+1);
  }
  if(academy&&age>=20){status='awaiting-graduation';series.push({date,total:total(sk),age});continue}
  const underAnalysis=blocks.some(b=>b.playerId===p.id&&n>=absolute({season:b.startSeason,day:b.startDay})&&n<absolute({season:b.startSeason,day:b.startDay})+b.durationDays);
  const training=(academy?a.academyTrainingPerDay:a.trainingPerDay)*trainingMultiplier(p);
  const bonus=!academy&&underAnalysis?a.analysisBonus*(a.prodigyOnAnalysis?trainingMultiplier(p):1):0;
  if(!academy)decay(sk,decayPerDay(age,p));
  distribute(sk,lim,training+bonus);
  for(const m of matches.filter(m=>absolute(m.date)===n&&m.playerIds.includes(p.id))){
   if(games!==null&&countsForCareer(m.type)&&!academy)games++;
   if(!academy){xpPoints+=xpGain(age,m.type,p);leadershipPoints+=leadershipGain(m.type,p,m.leaderId===p.id)}
  }
  series.push({date,total:total(sk),age});
 }
 return {status,skills:sk,limits:lim,total:total(sk),rating:rating(sk,a.weights),age,games,heart:heart(p,games),xpPoints,leadershipPoints,graduation,series};
}
