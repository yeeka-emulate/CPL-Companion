import type {Workspace,GameDate,Player,AnalysisBlock} from './types';
import {absolute,addDays} from './calendar';
import {complete,chooseFocus,project} from './projection';
import {boostsFor,equipped} from './gear';
import {validateAnalysis} from './analysis';
import {retirementAge,countsForCareer} from './rules';
export function trainingRoster(w:Workspace){return new Set([...w.lineup,...w.players.map(p=>p.id)].filter((id,i,a)=>a.indexOf(id)===i&&w.players.find(p=>p.id===id)?.training!==false).slice(0,w.assumptions.staff.slots))}
export function projectTeam(w:Workspace,target:GameDate){
 const slots=trainingRoster(w),shares:Record<string,Record<number,number>>={};
 // Equal expected share among known eligible players; capped to a single team review pool.
 for(const m of w.matches){if(!countsForCareer(m.type))continue;const n=absolute(m.date)+1;const eligible=[...new Set(w.matches.filter(x=>absolute(x.date)===n-1&&countsForCareer(x.type)).flatMap(x=>x.playerIds))].filter(id=>w.players.some(p=>p.id===id&&complete(p.skills)&&complete(p.limits)&&chooseFocus(p.skills,p.limits,p)));
 for(const id of eligible){(shares[id]??={})[n]=1/eligible.length}}
 return w.players.map(p=>({p,result:project({...p,training:slots.has(p.id)},w.snapshot,target,{...w.assumptions,leaderBoost:p.id===w.leaderId?0:w.assumptions.leaderBoost},w.analysisBlocks,w.matches,shares[p.id],boostsFor(equipped(p,w.inventory)))}));
}
export function suggestAnalysis(w:Workspace,horizon=35){
 const start=absolute(w.snapshot),blocks=[...w.analysisBlocks],newBlocks:AnalysisBlock[]=[];
 const slots=trainingRoster(w);
 for(let offset=1;offset+6<=horizon;offset++){
 const date=addDays(w.snapshot,offset);
 const baseline=projectTeam({...w,analysisBlocks:blocks},addDays(date,6));
 let best:{block:AnalysisBlock;gain:number}|undefined;
 for(const p of w.players.filter(p=>slots.has(p.id))){
 const block={id:crypto.randomUUID(),playerId:p.id,startSeason:date.season,startDay:date.day,durationDays:7};
 if(validateAnalysis([...blocks,block],w.assumptions.analysisQuotaMode).length)continue;
 const old=baseline.find(r=>r.p.id===p.id)?.result;
 const next=projectTeam({...w,analysisBlocks:[...blocks,block]},addDays(date,6)).find(r=>r.p.id===p.id)?.result;
 if(old?.status!=='active'||next?.status!=='active')continue;
 const gain=next.impact-old.impact;if(gain>0&&(!best||gain>best.gain))best={block,gain}
 }
 if(best){blocks.push(best.block);newBlocks.push(best.block);offset+=6}
 }
 return newBlocks;
}
