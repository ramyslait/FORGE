import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import Dexie from 'dexie';
import {ForgeDB,schema} from '../src/db';
import {seed} from './inventory-fixture';
import {bindingHistory,recommendation,recoverSessions,saveSet,startWorkout,finishWorkout} from '../src/training';
import type {Program,SetRecord,WorkoutSession} from '../src/model';

const binding={...seed.bindings[0],weightIncrement:2.5};
const plan={exerciseId:binding.exerciseId,bindingId:binding.id,sets:3,repRange:[8,12] as [number,number],restSec:90,order:0};
const program:Program={id:'p',version:1,split:'Full Body',approvalState:'approved',createdAt:'2026-01-01T00:00:00Z',notes:'',sessions:[{id:'t',rotationSlot:0,exercises:[plan]}]};
const old:WorkoutSession={id:'old',programId:'p',templateId:'t',startedAt:'2026-01-01T00:00:00Z',status:'completed',notes:''};
function record(index:number,changes:Partial<SetRecord>={}):SetRecord{
 return {id:'set-'+index,sessionId:'old',exerciseId:binding.exerciseId,bindingId:binding.id,weightMagnitude:20,unit:'kg',recordingMode:'total',reps:12,rir:2,setType:'working',completed:true,notes:'',timestamp:new Date(1767225600000+index*1000).toISOString(),...changes};
}
test('progression uses the complete same-binding prescription and isolates history',()=>{
 const records=[record(1),record(2),record(3)];
 const suggest=(sets:SetRecord[])=>recommendation(binding,plan,'new',sets,[old],[program],false);
 assert.equal(suggest([]).code,'ESTABLISH_BASELINE');
 assert.equal(suggest([record(1)]).code,'ONE_REAL_SET');
 assert.equal(suggest(records.slice(0,2)).weight,20);
 assert.equal(suggest([...records.slice(0,2),record(3,{rir:1})]).weight,20);
 assert.equal(suggest([...records.slice(0,2),record(3,{setType:'warmup'})]).weight,20);
 assert.equal(suggest(records).weight,22.5);
 assert.equal(suggest([...records,record(9,{bindingId:'second-machine',weightMagnitude:999})]).weight,22.5);
 assert.equal(bindingHistory(binding,[record(9,{bindingId:'second-machine'}),record(10,{unit:'lb'})]).length,0);
 assert.equal(suggest([record(1,{discomfort:{area:'Shoulder',type:'Pinch',notes:''}})]).code,'DISCOMFORT');
 assert.equal(recommendation({...binding,configurationConfirmed:false},plan,'new',records,[old],[program],false).code,'UNCONFIRMED');
});
test('start is idempotent, working sets survive reload and abandonment, and finish classifies volume',async()=>{
 const db=new ForgeDB('workout-test');
 await db.bindings.add(binding);
 const first=await startWorkout(program,program.sessions[0],db);
 assert.equal(await startWorkout(program,program.sessions[0],db),first);
 await saveSet(record(1,{sessionId:first}),90,undefined,db);
 await assert.rejects(saveSet(record(2,{sessionId:first,bindingId:'other'}),90,undefined,db));
 assert.ok((await db.workoutStates.get(first))?.restUntil);
 db.close();
 await db.open();
 assert.equal(await startWorkout(program,program.sessions[0],db),first);
 await recoverSessions(Date.now()+86_400_001,db);
 assert.equal((await db.sessions.get(first))?.status,'abandoned');
 assert.equal(await db.sets.count(),1);
 const second=await startWorkout(program,program.sessions[0],db);
 assert.match(await finishWorkout(second,'easier','',db),/below plan/);
 assert.equal((await db.workoutStates.get(second))?.effort,'easier');
 await db.delete();
});
test('version 2 fixture keeps session records through the workout-state schema migration',async()=>{
 const fixture=new Dexie('workout-migration-test');
 fixture.version(2).stores(schema);
 await fixture.table('sessions').add(old);
 await fixture.table('programs').add(program);
 await fixture.table('sessions').add({...old,id:'active-fixture',status:'active'});
 fixture.close();
 const upgraded=new ForgeDB('workout-migration-test');
 assert.deepEqual(await upgraded.sessions.get(old.id),old);
 assert.deepEqual((await upgraded.workoutStates.get('active-fixture'))?.plan,[plan]);
 await upgraded.delete();
});
