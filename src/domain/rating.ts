import {SKILLS,type Skills,type Skill,type Role} from './types';
// Each curve is a documented proxy, normalized by its best documented value.
// Interpolation and role weights are Companion estimates, never official win probability.
export const CURVES:Record<Skill,readonly (readonly [number,number])[]>={
 aim:[[0,0],[90,8],[100,20],[110,32]],hand:[[0,0],[50,3],[70,7],[90,10],[100,39],[110,60]],
 det:[[0,0],[60,0],[90,5],[100,45],[110,85]],mov:[[0,0],[61,1.4],[90,2],[100,6],[110,10]],
 quick:[[0,0],[61,7.4],[90,9],[100,12.5],[110,16]],awa:[[0,0],[90,2],[95,3.5],[100,5],[105,6.5],[110,8]],
 gms:[[0,0],[61,0],[90,20],[100,48],[110,95]],tp:[[0,0],[61,5],[90,10],[100,18],[110,30]]
};
export const ROLE_WEIGHTS:Record<Role,Skills>={
 rifler:{aim:1.6,hand:1.4,quick:1.2,det:1.3,awa:1.3,mov:1,gms:.9,tp:.7},
 entry:{aim:1.6,hand:1.2,quick:1.5,det:1.4,awa:1.5,mov:1.1,gms:.7,tp:.6},
 awp:{aim:1.6,hand:1.5,quick:1.6,det:1.2,awa:1.3,mov:.8,gms:1.1,tp:.5},
 anchor:{aim:1.5,hand:1.5,quick:1,det:1.5,awa:1.4,mov:1.1,gms:.9,tp:.7},
 support:{aim:1.3,hand:1.2,quick:1,det:1.2,awa:1.2,mov:.8,gms:1.3,tp:1.5}
};
export function utility(k:Skill,value:number){
 const points=CURVES[k],v=Math.min(110,Math.max(0,value));
 for(let i=1;i<points.length;i++){const [x0,y0]=points[i-1]!,[x1,y1]=points[i]!;if(v<=x1)return (y0+(y1-y0)*(v-x0)/(x1-x0))/points.at(-1)![1]*100;}
 return 100;
}
export function impactRating(sk:Skills,role:Role='rifler'){
 const w=ROLE_WEIGHTS[role]??ROLE_WEIGHTS.rifler;
 return SKILLS.reduce((n,k)=>n+utility(k,sk[k])*w[k],0)/SKILLS.reduce((n,k)=>n+w[k],0);
}
export function marginal(sk:Skills,k:Skill,role:Role='rifler',points=1){return impactRating({...sk,[k]:Math.min(110,sk[k]+points)},role)-impactRating(sk,role)}
