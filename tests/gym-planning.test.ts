import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {queueProposal,resolveProposal} from '../src/adaptation';
import {equipmentLibrary} from '../src/catalog';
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
