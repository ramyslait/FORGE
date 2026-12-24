import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import Dexie from 'dexie';
import {schema,ForgeDB,saveProfile} from '../src/db';
import {equipmentLibrary,exerciseLibrary} from '../src/catalog';
import {generateProgram,nextTemplate,splits} from '../src/engine';
import {splitDays} from '../src/splits';
import {floorCrunch,floorCrunchBinding} from '../src/floor-crunch';
import {muscles,windowFor,type Profile,type WorkoutSession} from '../src/model';
import {variantOptions,variants} from '../src/seed';
import {seed} from './inventory-fixture';

const profile:Profile={id:'profile',username:'Test',birthday:'1995-01-01',heightCm:170,weightKg:70,experience:'beginner',goal:'maintain',availabilityMode:'variable',daysPerWeek:3,musclePriorities:Object.fromEntries(muscles.map(muscle=>[muscle,'normal'])) as Profile['musclePriorities'],createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z'};

test('creation and subsequent edit keep exactly one copy of every seed record',async()=>{
 const db=new ForgeDB('seed-test');
 await saveProfile(profile,db,seed);
 await saveProfile({...profile,username:'Updated'},db);
 assert.equal(await db.profiles.count(),1);
 assert.deepEqual(await Promise.all([db.equipment.count(),db.exercises.count(),db.bindings.count(),db.historicalNotes.count()]),[12,16,16,15]);
 for(const binding of ['B011','B013','B016'])assert.equal((await db.bindings.get(binding))?.configurationConfirmed,false);
 assert.equal((await db.bindings.get('B011'))?.equipmentId,'');
 assert.equal((await db.bindings.get('B016'))?.equipmentId,'');
 assert.equal(await db.equipment.filter(item=>/cable crunch/i.test(item.name)).count(),0);
 assert.equal((await db.bindings.get('B004'))?.equipmentId,(await db.bindings.get('B005'))?.equipmentId);
 assert.notEqual((await db.bindings.get('B004'))?.exerciseId,(await db.bindings.get('B005'))?.exerciseId);
 await db.delete();
});

test('catalog counts, unique keys, coefficients, and required variant families',()=>{
 assert.ok(exerciseLibrary.length>=250);
 assert.ok(equipmentLibrary.length>=40);
 assert.equal(new Set(exerciseLibrary.map(item=>item.id)).size,exerciseLibrary.length);
 for(const family of Object.keys(variants) as (keyof typeof variants)[]) assert.ok(exerciseLibrary.some(item=>JSON.stringify(item.variants)===JSON.stringify(variantOptions(family))),family);
 for(const exercise of exerciseLibrary){
  assert.ok(exercise.instructions&&exercise.limitations.length&&exercise.suggestedRestSec>0);
  assert.ok(exercise.secondaryMuscles.every(item=>item.coefficient>0&&item.coefficient<1));
 }
});

test('built-in splits generate eligible plans and mixed schedules pin selected weekdays',()=>{
 for(const split of splits){
  const daysPerWeek=Math.max(3,splitDays[split].length);
  const plan=generateProgram({...profile,daysPerWeek},split,seed.exercises,seed.bindings,[]);
  assert.equal(plan.approvalState,'draft');
  assert.equal(plan.sessions.length,daysPerWeek);
  assert.ok(plan.sessions.every(session=>session.exercises.length),split);
  assert.deepEqual(plan.sessions.map(session=>session.focus),Array.from({length:daysPerWeek},(_,i)=>splitDays[split][i%splitDays[split].length].name));
 }
 const mixed={...profile,availabilityMode:'mixed' as const,fixedWeekdays:[1,4]};
 const plan=generateProgram(mixed,'Full Body',seed.exercises,seed.bindings,[]);
 assert.deepEqual(plan.sessions.map(item=>item.weekday),[1,4,undefined]);
 assert.equal(nextTemplate(plan,[],new Date(2026,2,2))?.id,plan.sessions[0].id);
 assert.equal(nextTemplate(plan,[],new Date(2026,2,3))?.id,plan.sessions[2].id);
 assert.equal(windowFor(mixed),'calendar-week');
 assert.equal(windowFor(profile),'trailing-7d');
 const rolling=generateProgram(profile,'Full Body',seed.exercises,seed.bindings,[]);
 const last:WorkoutSession={id:'last',status:'completed',programId:rolling.id,templateId:rolling.sessions[0].id,startedAt:'2026-03-02T17:00:00Z',notes:''};
 assert.equal(nextTemplate(rolling,[last])?.id,rolling.sessions[1].id);
 const alternative={...last,templateId:rolling.sessions[1].id};
 assert.equal(nextTemplate(rolling,[alternative])?.id,rolling.sessions[0].id);
 const early={...last,programId:plan.id,templateId:plan.sessions[1].id,startedAt:new Date(2026,2,2,10).toISOString()};
 assert.equal(nextTemplate(plan,[early],new Date(2026,2,5))?.id,plan.sessions[2].id);
 assert.equal(nextTemplate(plan,[early],new Date(2026,2,12))?.id,plan.sessions[1].id);
});

test('strength and size days use distinct targets without overriding beginner prescriptions',()=>{
 for(const split of ['PHUL','PHAT'] as const){
  const daysPerWeek=splitDays[split].length;
  const plan=generateProgram({...profile,daysPerWeek,experience:'intermediate'},split,seed.exercises,seed.bindings,[]);
  assert.deepEqual(plan.sessions[0].exercises[0].repRange,[5,8]);
  assert.equal(plan.sessions[0].exercises[0].restSec,120);
  assert.deepEqual(plan.sessions[2].exercises[0].repRange,[8,12]);
  const beginner=generateProgram({...profile,daysPerWeek},split,seed.exercises,seed.bindings,[]);
  assert.deepEqual(beginner.sessions[0].exercises[0].repRange,[8,12]);
 }
});

test('high abs priority gets direct work on two days with each split and respects restrictions',()=>{
 const high={...profile,musclePriorities:{...profile.musclePriorities,abs:'high' as const}};
 const inventory=seed.exercises.map(exercise=>exercise.id==='EX016'?{...exercise,primaryMuscles:['obliques' as const],secondaryMuscles:[{muscle:'abs' as const,coefficient:0.5}]}:exercise);
 for(const split of splits){
  const plan=generateProgram(high,split,inventory,seed.bindings,[]);
  assert.equal(plan.sessions.filter(item=>item.exercises.some(exercise=>exercise.bindingId===floorCrunchBinding.id)).length,2,split);
  assert.ok(plan.sessions.every(item=>item.exercises.length<=5));
  assert.ok(plan.sessions.every(item=>item.exercises[0]?.exerciseId!==floorCrunch.id));
 }
 const direct=generateProgram(high,'PPL',seed.exercises,[...seed.bindings,{...seed.bindings[15],id:'abs-confirmed',configurationConfirmed:true}],[]);
 assert.equal(direct.sessions.filter(item=>item.exercises.some(exercise=>exercise.bindingId==='abs-confirmed')).length,2);
 const restricted=generateProgram(high,'Full Body',inventory,seed.bindings,[{id:'core',area:'Core',muscleOrJoint:'abs',date:profile.createdAt,status:'current',discomfortMovements:['Core'],avoidExercises:[],notes:''}]);
 assert.ok(!restricted.sessions.some(item=>item.exercises.some(exercise=>exercise.exerciseId===floorCrunch.id)));
 assert.match(restricted.notes,/No direct work could be scheduled for Abs/);
});

test('version 1 fixture preserves a working set and adds binding-time index',async()=>{
 const fixture=new Dexie('migration-test');
 fixture.version(1).stores({...schema,sets:'id,sessionId,exerciseId,bindingId,timestamp'});
 const record={id:'fixture-set',sessionId:'old',exerciseId:'EX001',bindingId:'B001',timestamp:'2026-01-01T00:00:00Z',weightMagnitude:35,unit:'kg',recordingMode:'total',reps:8,rir:2,setType:'working',completed:true,notes:''};
 await fixture.table('sets').add(record);
 fixture.close();
 const upgraded=new ForgeDB('migration-test');
 assert.deepEqual(await upgraded.sets.where('[bindingId+timestamp]').equals(['B001',record.timestamp]).first(),record);
 await upgraded.delete();
});
