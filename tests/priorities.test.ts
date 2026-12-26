import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
import {ForgeDB,schema} from '../src/db';
import {exportBackup,parseBackup} from '../src/backup';
import {muscles,groups,muscleGroups,effectivePriority,priorityScore,priorities,migratePriorities,validatePriorities,priorityLabels,type Priority} from '../src/muscle-priorities';
import {generateProgram} from '../src/engine';
import {recommendSplit} from '../src/split-advice';
import {cycleVolume} from '../src/cycle';
import {volumeRows} from '../src/adaptation';
import {exerciseLibrary} from '../src/catalog';
import {seed} from './inventory-fixture';
import type {Profile,Program,SetRecord} from '../src/model';

const timestamp='2026-03-10T12:00:00Z';
const profile:Profile={id:'profile',username:'Fixture',birthday:'1990-01-01',heightCm:170,weightKg:70,goal:'maintain',experience:'beginner',availabilityMode:'variable',daysPerWeek:3,musclePriorities:{},createdAt:timestamp,updatedAt:timestamp};
const data={...seed,injuries:[],sessions:[],sets:[],targets:[],workoutStates:[]};
const plan=(profile:Profile)=>generateProgram(profile,'Full Body',seed.exercises,seed.bindings,[]);

test('every group and region accepts each level, with one parent per region and normal defaults',()=>{
 assert.equal(new Set(muscles).size,muscles.length);
 assert.deepEqual(groups,['Chest','Back','Shoulders','Arms','Legs','Core']);
 assert.ok(muscleGroups.Core.includes('spinalErectors'));
 assert.ok(muscles.every(muscle=>effectivePriority(profile,muscle)==='normal'));
 for(const group of groups){
  for(const level of Object.keys(priorityLabels) as Priority[]){
   const goals={musclePriorities:{[group]:level}};
   validatePriorities(goals.musclePriorities);
   for(const muscle of muscleGroups[group]){
    assert.equal(effectivePriority(goals,muscle),level);
    const override={musclePriorities:{[group]:'normal' as const,[muscle]:level}};
    validatePriorities(override.musclePriorities);
    assert.equal(effectivePriority(override,muscle),level);
   }
  }
 }
 assert.throws(()=>validatePriorities({Chest:'invalid' as Priority}));
});

test('explicit Normal survives parent changes, and equal priorities stay tied',()=>{
 const goals:Profile={...profile,musclePriorities:{Chest:'highest',upperChest:'normal',Arms:'high',forearms:'low'}};
 assert.equal(effectivePriority(goals,'upperChest'),'normal');
 assert.equal(effectivePriority(goals,'middleChest'),'highest');
 assert.equal(priorityScore(goals,'biceps'),priorityScore(goals,'triceps'));
 assert.deepEqual(priorities(goals),['middleChest','lowerChest','biceps','triceps','brachialis']);
 const reversed:Profile={...profile,musclePriorities:{Chest:'normal',upperChest:'highest'}};
 assert.equal(effectivePriority(reversed,'middleChest'),'normal');
 assert.equal(plan(reversed).sessions[0].exercises[0].exerciseId,'EX001');
 assert.notEqual(plan(goals).sessions[0].exercises[0].exerciseId,'EX001');
});

test('priority changes affect the same approved routine without mutating it or rewriting historical volume',()=>{
 const current=plan(profile);
 const saved=structuredClone(current);
 const focus:Profile={...profile,musclePriorities:{Chest:'normal',upperChest:'highest',Arms:'high',triceps:'none',Shoulders:'normal',lateralDelts:'high'}};
 const advice=recommendSplit(focus,data,current)!;
 assert.equal(advice.program.sessions[0].exercises[0].exerciseId,'EX001');
 assert.deepEqual(current,saved);
 assert.equal(advice.review.volume.rows.find(row=>row.name==='upperChest')?.priority,'Highest');
 assert.equal(advice.review.volume.rows.find(row=>row.name==='Chest')?.priority,'Mixed');
 assert.ok(advice.review.evidence.every(text=>!text.includes('undefined')));
 const excluded:Profile={...profile,musclePriorities:{Arms:'none',biceps:'high'}};
 const generated=plan(excluded);
 assert.ok(generated.sessions.every(session=>session.exercises.every(item=>!seed.exercises.find(move=>move.id===item.exerciseId)?.primaryMuscles.includes('triceps'))));
 const set:SetRecord={id:'set',sessionId:'old',exerciseId:'EX001',bindingId:'B001',weightMagnitude:30,unit:'kg',recordingMode:'total',reps:10,rir:2,setType:'working',completed:true,notes:'',timestamp};
 const date=new Date(Date.parse(timestamp)+1000);
 const rows=volumeRows(excluded,generated,seed.exercises,[set],[],[],[],date);
 assert.equal(rows.length,muscles.length);
 const triceps=rows.find(row=>row.muscle==='triceps')!;
 assert.equal(triceps.priority,'none');
 assert.equal(triceps.primary,0);
 assert.equal(triceps.secondary,.5);
 assert.deepEqual(rows.map(row=>row.completed),volumeRows(profile,generated,seed.exercises,[set],[],[],[],date).map(row=>row.completed));
});

test('multiple heads receive a single parent credit, including indirect work and spinal erectors',()=>{
 const exercise={...seed.exercises[0],primaryMuscles:['upperChest','middleChest'] as const,secondaryMuscles:[{muscle:'biceps' as const,coefficient:.5},{muscle:'triceps' as const,coefficient:.25}]};
 const lumbar=exerciseLibrary.find(item=>item.name.startsWith('Lumbar extension'))!;
 const current=plan(profile);
 const item=current.sessions[0].exercises[0];
 const program:Program={...current,sessions:[{...current.sessions[0],exercises:[{...item,exerciseId:exercise.id,sets:3},{...item,exerciseId:lumbar.id,sets:2,order:1}]}]};
 const rows=cycleVolume(profile,program,[{...exercise,primaryMuscles:[...exercise.primaryMuscles]},lumbar]).rows;
 assert.equal(rows.length,groups.length+muscles.length);
 assert.equal(rows.find(row=>row.name==='Chest')?.cycle.direct,3);
 assert.equal(rows.find(row=>row.name==='Arms')?.cycle.indirect,1.5);
 assert.equal(rows.find(row=>row.name==='Core')?.cycle.direct,2);
 assert.equal(rows.find(row=>row.name==='spinalErectors')?.cycle.direct,2);
});

test('v4 upgrade and old backup use the same merge rule and leave workout records intact',async()=>{
 const old={...profile,preferredBindings:['B001'],musclePriorities:{...Object.fromEntries(muscles.filter(muscle=>muscle!=='spinalErectors').map(muscle=>[muscle,'normal'])),biceps:'high',upperChest:'high',quads:'low',lowerBack:'high'},priorityOrder:['biceps','quads','upperChest','abs']};
 const fixture=new Dexie('priority-migration');
 fixture.version(4).stores({...schema,workoutStates:'id',bodyweights:'id,date',trainingPreferences:'id'});
 const record={id:'old-set',sessionId:'old-session',exerciseId:'EX001',bindingId:'B001',timestamp,weightMagnitude:40,reps:12,rir:2,unit:'kg',recordingMode:'total',completed:true,setType:'working',notes:''};
 const current=plan(profile);
 await fixture.table('profiles').add(old);
 await fixture.table('programs').add(current);
 await fixture.table('sessions').add({id:'old-session',programId:current.id,templateId:current.sessions[0].id,startedAt:timestamp,status:'completed',notes:''});
 await fixture.table('exercises').bulkAdd(seed.exercises);
 await fixture.table('equipment').bulkAdd(seed.equipment);
 await fixture.table('bindings').bulkAdd(seed.bindings);
 await fixture.table('sets').add(record);
 fixture.close();
 const store=new ForgeDB('priority-migration');
 try{
  const saved=(await store.profiles.get('profile'))!;
  assert.ok(!('priorityOrder' in saved));
  assert.deepEqual(saved.preferredBindings,old.preferredBindings);
  assert.deepEqual(priorities(saved).slice(0,2),['biceps','upperChest']);
  assert.equal(effectivePriority(saved,'quads'),'low');
  assert.equal(effectivePriority(saved,'abs'),'normal');
  assert.equal(effectivePriority(saved,'lowerBack'),'high');
  assert.deepEqual(await store.sets.get(record.id),record);
  assert.deepEqual(await store.programs.get(current.id),current);
  const backup=await exportBackup(store,timestamp);
  backup.data.profiles[0]=old;
  assert.deepEqual(parseBackup(JSON.stringify(backup)).data.profiles[0],saved);
  assert.deepEqual(migratePriorities(saved),saved);
 }finally{await store.delete()}
});
