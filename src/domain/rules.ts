import type {Ability,Assumptions,Skills,MatchType,Player} from './types';
export const RULESET = 'draft-2026-12-07';
export const DAYS_PER_SEASON=35, NATURAL_CAP=100, GAME_ENGINE_CAP=110, LEGACY_DOCUMENTED_DISPLAY_CAP=120;
export const ABILITIES: readonly Ability[]=['loyal','antisocial','long_lived','short_lived','leader','fast_learner','slow_learner','prodigy','cheap','greedy','entertaining','toxic','choker','fragger','tryhard'];
export const DEFAULT_WEIGHTS:Skills={aim:1.4,quick:1.4,det:1.3,awa:1.2,hand:1,mov:1,gms:.5,tp:.4};
// Legacy strategy assumptions; these are not official engine constants.
export const DEFAULT_ASSUMPTIONS:Assumptions={trainingPerDay:.8,analysisBonus:2.6,academyTrainingPerDay:1.75,weights:DEFAULT_WEIGHTS,analysisQuotaMode:'start-season',prodigyOnAnalysis:false};
export const has=(p:Player,a:Ability)=>p.specials.includes(a);
export function declineStart(p:Player){return has(p,'short_lived')?26:has(p,'long_lived')?30:28}
export function retirementAge(p:Player){return has(p,'short_lived')?38:has(p,'long_lived')?42:40}
export function decayPerDay(age:number,p:Player){return Math.max(0,age-declineStart(p)+1)*.2*(has(p,'tryhard')?1.25:1)}
export const trainingMultiplier=(p:Player)=>has(p,'prodigy')?1.25:1;
export const salaryMultiplier=(p:Player)=>(has(p,'cheap')?.8:1)*(has(p,'greedy')?1.2:1);
export const streamingMultiplier=(p:Player)=>(has(p,'entertaining')?1.2:1);
export const countsForCareer=(type:MatchType)=>type==='league'||type==='ladder'||type==='tournament';
export const consumesGear=(type:MatchType,enabled:boolean)=>enabled&&countsForCareer(type);
export function xpGain(age:number,type:MatchType,p:Player){
 if(!countsForCareer(type)||age<20||age>42)return 0;
 const bracket=age<=24?0:age<=29?1:age<=36?2:3;
 const rates=type==='league'?[30,26,22,12]:type==='ladder'?[10,8,6,4]:[15,14,12,10];
 return rates[bracket]!*(has(p,'fast_learner')?1.25:has(p,'slow_learner')?.75:1);
}
export function leadershipGain(type:MatchType,p:Player,isLeader:boolean){
 if(!isLeader||!countsForCareer(type))return 0;
 return (type==='league'?20:type==='ladder'?6:10)*(has(p,'leader')?1.25:1);
}
// Legacy V1 heart table only; not verified against Season 17. New tiers must not be inferred.
export function heart(p:Player,games:number|null=p.games){
 if(p.heartFixed==='Fire')return {name:'Fire',bonus:.04,next:null,verified:false};
 if(p.heartFixed)return {name:p.heartFixed,bonus:null,next:null,verified:false};
 if(games===null)return null;
 const multiplier=(has(p,'loyal')?.75:1)*(has(p,'antisocial')?1.25:1);
 const levels=[{name:'Small',base:50,bonus:.005},{name:'Medium',base:100,bonus:.01},{name:'Big',base:200,bonus:.03},{name:'Golden',base:400,bonus:.05},{name:'Platinum',base:800,bonus:.08}].map(x=>({...x,threshold:Math.ceil(x.base*multiplier)}));
 let name='None',bonus=0;
 for(const x of levels){if(games<x.threshold)return {name,bonus,next:x.threshold,verified:false};name=x.name;bonus=x.bonus}
 return {name,bonus,next:null,verified:false};
}
