// Reproduce real historical JSON layouts without shipping the author's roster.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const files=['cpl_team_planner_v1_0_0_rc1.html','CPL_Companion_v1_1_RC13.html','CPL_Companion_v1_1_RC14_6_17_GearRecommendationSmartEngine.html','index.html'];
for(const [index,file] of files.entries()){
 const text=execFileSync('git',['show','origin/main:'+file],{encoding:'utf8',maxBuffer:10e6});
 const match=text.match(/(?:const defaultState|let state)\s*=\s*(\{"version")/);
 if(!match)throw Error('Historical JSON root not found: '+file);
 const start=match.index+match[0].length-match[1].length;let end=start,depth=0,quote=false,escape=false;
 for(;end<text.length;end++){const c=text[end];if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quote=false;}else if(c==='"')quote=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end++;break}}
 const w=JSON.parse(text.slice(start,end));
 const players=[...(w.players??[]),...(w.candidatePool??[])],ids=new Map(players.map((p,i)=>[p.id,'fixture-'+i]));
 for(const [i,p] of players.entries()){
  const oldName=p.name;p.id=ids.get(p.id);p.name='Fixture player '+i;delete p.realName;
  if(p.raw)p.raw=p.name+'\nFictional Person\n'+p.age+'yo (day '+p.day+')\nPrimary skills\n'+Object.entries(p.skills??{}).map(([k,v])=>({aim:'Aim',hand:'Handling',quick:'Quickness',det:'Determination',awa:'Awareness',tp:'Teamplay',gms:'Gamesense',mov:'Movement'})[k]+'\n'+v+'\n/'+(p.limits?.[k]??100)).join('\n');
  if(p.compareTo)p.compareTo=ids.get(p.compareTo)??'unresolved-reference';
  for(const g of w.gearInventory??[])if(g.equippedBy===oldName)g.equippedBy=p.name;
 }
 for(const b of w.analysisBlocks??[])b.playerId=ids.get(b.playerId)??'unresolved-reference';
 if(w.analysisPlan)for(const [season,plan] of Object.entries(w.analysisPlan))w.analysisPlan[season]=Object.fromEntries(Object.entries(plan).map(([id,v])=>[ids.get(id)??'historical-'+id,v]));
 for(const key of ['teamLogoUrl','teamLogoData','teamBannerUrl','teamBannerData'])w[key]='';w.teamName='Historical fixture '+index;w.communityName='Fixture community';
 // The fixture tests layouts, not unrelated cached UI recommendation prose.
 delete w.gearRecommendation;delete w.trainingSuggestion;delete w.trainingDraft;
 writeFileSync('tests/fixtures/v1-'+index+'.json',JSON.stringify(w,null,2)+'\n');
 console.log(file+' -> v1-'+index+'.json ('+players.length+' player layouts)');
}
