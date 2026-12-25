import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {queueProposal,resolveProposal} from '../src/adaptation';
import {equipmentLibrary,exerciseLibrary} from '../src/catalog';
import {machineCatalog,machineOptions,equivalence} from '../src/machine-catalog';
import {addMachines,saveMachineSetup} from '../src/machine-store';
import {recommendation} from '../src/training';
import {ForgeDB} from '../src/db';
import {gymExerciseSetups,previewGymPlan,storeGymSetups} from '../src/gym-planning';
import {muscles,type Equipment,type Profile} from '../src/model';
import {seed} from './inventory-fixture';

const profile:Profile={id:'profile',username:'Fixture',birthday:'1995-02-01',heightCm:172,weightKg:71,goal:'maintain',experience:'beginner',availabilityMode:'variable',daysPerWeek:2,musclePriorities:Object.fromEntries(muscles.map(muscle=>[muscle,'normal'])) as Profile['musclePriorities'],createdAt:'2026-03-01T12:00:00Z',updatedAt:'2026-03-01T12:00:00Z'};
const family=(id:string,physicalId:string)=>({...equipmentLibrary.find(item=>item.id===id)!,id:physicalId,catalogFamilyId:id,isBuiltin:false} satisfies Equipment);
const incline={...family('FAMILY-selectorized-seated-incline-chest-press','gym-incline'),name:'My incline machine',unit:'lb' as const,weightIncrement:5};
const rope=family('FAMILY-cable-high-pulley-with-rope','gym-rope');
const unspecificCurl={...seed.equipment[8],name:'Leg Curl Machine',id:'unknown-curl'};
const importedIncline={...seed.equipment[0],name:'Incline Chest Press Machine',id:'imported-incline'};
const data={equipment:[incline,rope,unspecificCurl,importedIncline],exercises:[],bindings:[],injuries:[],sessions:[],sets:[]};

test('machine catalog merges installed families but keeps distinct physical machines and custom setups',()=>{
 const copy={...incline,id:'incline-b',name:'North gym'};
 const custom={...incline,id:'custom',catalogFamilyId:undefined,name:'Apex 7',manufacturer:'Apex'};
 const rows=machineCatalog([incline,copy,custom]);
 assert.equal(rows.filter(row=>row.available).length,3);
 assert.ok(!rows.some(row=>row.item.id===incline.catalogFamilyId));
 assert.ok(rows.some(row=>row.item.id==='FAMILY-plate-loaded-seated-incline-chest-press'));
 const current=gymExerciseSetups([incline],[])[0];
 const matches=machineOptions({...data,equipment:[incline,copy,custom]},current.exercise,current.binding);
 assert.equal(matches.find(item=>item.item.id===copy.id)?.match,'Direct');
 assert.equal(matches.find(item=>item.item.id===custom.id)?.match,'Compatible');
 assert.equal(matches.find(item=>item.item.id==='FAMILY-plate-loaded-seated-incline-chest-press')?.match,'Compatible');
 assert.equal(matches.find(item=>item.item.id==='FAMILY-selectorized-chest-press')?.match,'Different');
 const restricted=machineOptions({...data, equipment:[incline,copy],injuries:[{id:'injury',area:'Chest',muscleOrJoint:'upperChest',date:profile.createdAt,status:'current',discomfortMovements:[],avoidExercises:[],notes:''}]},current.exercise,current.binding);
 assert.ok(restricted.every(row=>row.match==='Different'));
});

test('substitutions match movement purpose, not just a pattern or an exercise name',()=>{
 const ex=(name:string)=>exerciseLibrary.find(item=>item.id==='LIB-'+name)!;
 const match=(a:string,b:string)=>equivalence(ex(a),ex(b)).match;
 assert.equal(match('t-bar-row-supported-machine','machine-row-chest-supported'),'Compatible');
 assert.equal(match('machine-pulldown-selectorized','lat-pulldown-neutral'),'Compatible');
 assert.equal(match('leg-press-horizontal','leg-press-vertical'),'Compatible');
 assert.equal(match('machine-chest-press-flat','seated-chest-press-horizontal-press-weight-stack'),'Compatible');
 assert.equal(match('machine-chest-press-flat','pec-deck-flat'),'Different');
 assert.equal(match('machine-chest-press-incline','machine-chest-press-flat'),'Different');
 assert.equal(match('leg-press-horizontal','leg-extension-seated'),'Different');
 assert.equal(match('machine-pulldown-selectorized','straight-arm-pulldown-rope'),'Different');
});

test('selecting another machine leaves the previous binding, sets and suggested load intact',async()=>{
 const store=new ForgeDB('machine-switch-test');
 try{
  const family=equipmentLibrary.find(item=>item.id===incline.catalogFamilyId)!;
  const selected={item:family,available:false};
  const first=gymExerciseSetups([family],[])[0];
  const original=await saveMachineSetup(selected,first.exercise,{...first.binding,configurationConfirmed:true},store);
  await addMachines([selected],'kg',store);
  assert.equal(await store.equipment.count(),1);
  const other={...family,id:'machine-b',name:'Another incline',isBuiltin:false};
  await store.equipment.add(other);
  const set={id:'old',sessionId:'earlier',exerciseId:first.exercise.id,bindingId:original.id,weightMagnitude:60,unit:original.unit,recordingMode:original.recordingMode,reps:10,rir:2,completed:true,setType:'working' as const,notes:'',timestamp:profile.createdAt};
  await store.sets.add(set);
  const next=await saveMachineSetup({item:other,available:true},first.exercise,{...original,equipmentId:other.id,bindingName:other.name,configurationConfirmed:true},store);
  assert.notEqual(next.id,original.id);
  assert.deepEqual(await store.bindings.get(original.id),original);
  assert.deepEqual(await store.sets.toArray(),[set]);
  const plan={exerciseId:first.exercise.id,sets:2,order:0,repRange:[8,12] as [number,number],restSec:90};
  const load=(binding:typeof next)=>recommendation(binding,plan,'today',[set],[],[],false);
  assert.equal(load(next).code,'ESTABLISH_BASELINE');
  assert.equal(load(next).weight,undefined);
  assert.equal(load(original).weight,60);
  assert.equal((await saveMachineSetup({item:other,available:true},first.exercise,{...next,id:'repeat'},store)).id,next.id);
  assert.equal(await store.bindings.count(),2);
 }finally{await store.delete()}
});

test('matches known equipment without guessing an imported leg-curl orientation',()=>{
 const setups=gymExerciseSetups(data.equipment,[]);
 assert.ok(!setups.some(item=>item.binding.equipmentId===unspecificCurl.id));
 const imported=setups.find(item=>item.binding.equipmentId===importedIncline.id)!;
 assert.equal(imported.exercise.id,'LIB-machine-chest-press-incline');
 assert.equal(imported.binding.configurationConfirmed,false);
 const chest=setups.find(item=>item.binding.equipmentId===incline.id)!;
 assert.equal(chest.exercise.id,'LIB-seated-incline-chest-press-weight-stack');
 assert.equal(chest.binding.unit,'lb');
 assert.equal(chest.binding.weightIncrement,5);
 assert.equal(chest.binding.configurationConfirmed,true);
 assert.ok(setups.some(item=>item.exercise.id==='LIB-kneeling-cable-crunch-high-pulley-rope'));
 assert.ok(!setups.some(item=>item.exercise.primaryMuscles.includes('quads')));
});

test('an existing setup is reused, different machines stay separate, and selection narrows the plan',async()=>{
 const copy={...incline,id:'second-incline'};
 const previous={...gymExerciseSetups([incline],[])[0].binding,id:'history-bearing-incline'};
 const newPair=gymExerciseSetups([incline,copy],[previous]);
 assert.deepEqual(newPair.map(item=>item.binding.equipmentId),[copy.id]);
 assert.notEqual(newPair[0].binding.id,previous.id);
 const preview=previewGymPlan(profile,'Full Body',data,[incline.id]);
 assert.ok(preview.program.sessions.every(item=>item.exercises.length===1));
 assert.deepEqual(preview.setups.map(item=>item.binding.equipmentId),[incline.id]);
 const db=new ForgeDB('gym-equipment-test');
 try{
  await db.equipment.bulkAdd(data.equipment);
  assert.equal(await db.bindings.count(),0);
  const save=()=>db.transaction('rw',[db.equipment,db.exercises,db.bindings],()=>storeGymSetups(preview.program,preview.setups,db));
  await save();
  await save();
  assert.equal(await db.bindings.count(),1);
  assert.equal(await db.exercises.count(),1);
 }finally{await db.delete()}
});

test('equipment matches in a proposed plan become active only after acceptance',async()=>{
 const preview=previewGymPlan(profile,'Full Body',data,[incline.id]);
 const prior={...preview.program,id:'prior',approvalState:'approved' as const,sessions:[]};
 const db=new ForgeDB('gym-proposal-test');
 try{
  await db.equipment.add(incline);
  await db.programs.add(prior);
  await queueProposal({id:'gym-proposal',type:'Program reorganization',diff:{kind:'program',before:prior,after:preview.program},reason:'Fixture',evidence:[],state:'pending',createdAt:profile.createdAt},db,preview.setups);
  assert.equal((await db.programs.where('approvalState').equals('approved').first())?.id,prior.id);
  const setup=preview.setups[0];
  assert.equal((await db.bindings.get(setup.binding.id))?.equipmentId,incline.id);
  await resolveProposal('gym-proposal','accepted',undefined,db);
  const approved=await db.programs.where('approvalState').equals('approved').first();
  assert.ok(approved?.sessions.every(session=>session.exercises[0]?.bindingId===setup.binding.id));
  assert.equal(await db.sets.count(),0);
 }finally{await db.delete()}
});
