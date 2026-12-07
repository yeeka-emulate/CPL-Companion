import type {Workspace} from '../domain/types';
import {blank,migrate} from './workspace';
const DB='cpl-companion-v2',STORE='workspace';
async function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function save(w:Workspace){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE),r=s.get('current');r.onsuccess=()=>{if(r.result&&JSON.stringify(r.result)===JSON.stringify(w))return;if(r.result)s.put(r.result,'previous');s.put(w,'current')};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
export async function load(key='current'):Promise<Workspace|null>{const db=await open();try{return await new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get(key);r.onsuccess=()=>{try{resolve(r.result?migrate(r.result):null)}catch(e){reject(e)}};r.onerror=()=>reject(r.error)})}finally{db.close()}}
export function legacyBackup():Workspace|null{for(const key of ['teamPlannerStable','teamPlannerV110RC13','teamPlannerV110RC1','teamPlannerV100RC13_9_2']){const raw=localStorage.getItem(key);if(raw)return migrate(JSON.parse(raw))}return null}
export async function initialize(){return await load()??blank()}
export function exportBackup(w:Workspace){const u=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='CPL-Companion-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
