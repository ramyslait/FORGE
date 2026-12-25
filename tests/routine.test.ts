import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {seed} from './inventory-fixture';
import {cycleVolume,cycleTiming,total} from '../src/cycle';
import {generateProgram,restRemaining} from '../src/engine';
import {recommendSplit} from '../src/split-advice';
import {volumeRows} from '../src/adaptation';
import {muscles,type Profile,type Program,type WorkoutSession,type SetRecord} from '../src/model';
import {trainingHistory} from '../src/planning-history';
import {exerciseOrder} from '../src/exercise-order';
import {exerciseLibrary} from '../src/catalog';

const date=new Date('2026-04-21T12:00:00Z');
const profile:Profile={id:'p',username:'Fixture',birthday:'1990-01-01',heightCm:175,weightKg:72,goal:'maintain',experience:'intermediate',availabilityMode:'variable',daysPerWeek:3,cycleRest:[1,1,1],musclePriorities:Object.fromEntries(muscles.map(muscle=>[muscle,'normal'])) as Profile['musclePriorities'],createdAt:date.toISOString(),updatedAt:date.toISOString()};
const data={...seed,injuries:[],targets:[],sessions:[] as WorkoutSession[],sets:[] as SetRecord[],workoutStates:[]};
const move=(n:number,sets=3,order=0)=>({exerciseId:seed.exercises[n].id,bindingId:seed.bindings[n].id,sets,order,repRange:[8,12] as [number,number],restSec:90});
const plan:Program={id:'plan',split:'Torso/Limbs',approvalState:'approved',version:1,notes:'',createdAt:profile.createdAt,sessions:[
 {id:'a',rotationSlot:0,restAfter:1,focus:'Torso',exercises:[move(0)]},
 {id:'b',rotationSlot:1,restAfter:1,focus:'Limbs',exercises:[move(3),move(11,3,1)]},
 {id:'c',rotationSlot:2,restAfter:1,focus:'Torso',exercises:[move(0)]}
]};
const session=(slot:number,day:number):WorkoutSession=>({id:'s'+day,startedAt:new Date(Date.UTC(2026,3,day,12)).toISOString(),templateId:plan.sessions[slot].id,programId:plan.id,notes:'',status:'completed'});
const logged=(session:WorkoutSession,n:number,weight=20):SetRecord=>({id:session.id+'-'+n,sessionId:session.id,exerciseId:seed.exercises[n].id,bindingId:seed.bindings[n].id,unit:'kg',recordingMode:'total',weightMagnitude:weight,reps:10,rir:2,completed:true,setType:'working',notes:'',timestamp:session.startedAt});

test('order protects compound presses and pulls, even when arm isolation has a high priority',()=>{
 const ranked:Profile={...profile,priorityOrder:['triceps','biceps','upperChest'],musclePriorities:{...profile.musclePriorities,upperChest:'high',triceps:'high',biceps:'high'}};
 const exercises=new Map([...seed.exercises,...exerciseLibrary].map(item=>[item.id,item]));
 const order=(ids:string[])=>exerciseOrder(ranked,ids.map((exerciseId,index)=>({...move(0,3,index),exerciseId})),exercises).map(item=>item.exerciseId);
 const incline='LIB-seated-incline-chest-press-weight-stack';
 const flat='LIB-machine-chest-press-flat';
 const fly='LIB-pec-deck-flat';
 assert.deepEqual(order(['EX004',fly,flat,incline]),[incline,flat,fly,'EX004']);
 const row='LIB-t-bar-row-supported-machine',pulldown='LIB-lat-pulldown-neutral';
 assert.deepEqual(order(['EX009',row,pulldown]),[row,pulldown,'EX009']);
 const leg='LIB-leg-press-horizontal',extension='LIB-leg-extension-seated',curl='LIB-leg-curl-seated';
 assert.deepEqual(order(['EX016','EX015',extension,curl,leg]),[leg,curl,extension,'EX015','EX016']);
 const natural=order([flat,incline,row]);
 assert.deepEqual(natural,[incline,row,flat]);
 const generated=generateProgram(ranked,'PPL',seed.exercises,seed.bindings,[]);
 assert.equal(generated.sessions[0].exercises[0].exerciseId,'EX001');
 const pull=generated.sessions[1].exercises.map(item=>exercises.get(item.exerciseId)!.movementPattern);
 assert.ok(pull.indexOf('Biceps')>pull.indexOf('Horizontal pull')&&pull.indexOf('Biceps')>pull.indexOf('Vertical pull'));
});

test('a manually ordered session stays in the chosen order when recommendations refresh',()=>{
 const current={...plan,sessions:plan.sessions.map((item,index)=>index===1?{...item,manualOrder:true}:item)};
 const advice=recommendSplit(profile,data,current,undefined,date)!;
 assert.deepEqual(advice.program.sessions,current.sessions);
 assert.ok(advice.review.issues.some(item=>item.text.includes('Your chosen order is preserved')));
});

test('Torso/rest/Limbs/rest/Torso/rest scales direct and indirect work over a six-day cycle',()=>{
 const report=cycleVolume(profile,plan,seed.exercises);
 assert.equal(report.timing.days,6);
 assert.deepEqual(report.timing.offsets,[0,2,4]);
 const chest=report.rows.find(row=>row.name==='Chest')!;
 assert.deepEqual(chest.workouts.map(total),[3,0,3]);
 assert.equal(chest.cycle.direct,6);
 assert.equal(chest.weekly.direct,7);
 const arms=report.rows.find(row=>row.name==='Triceps')!;
 assert.deepEqual(arms.cycle,{direct:3,indirect:3});
 assert.deepEqual(arms.weekly,{direct:3.5,indirect:3.5});
 assert.equal(cycleVolume({...profile,indirectWeight:.25},plan,seed.exercises).rows.find(row=>row.name==='Triceps')!.weekly.indirect,1.75);
 assert.equal(volumeRows(profile,plan,seed.exercises,[],[],[],[]).find(row=>row.muscle==='upperChest')!.target,7);
 const first=session(0,3);
 assert.equal(restRemaining(plan,[first],new Date('2026-04-04T12:00:00Z')),1);
 assert.equal(restRemaining(plan,[first],new Date('2026-04-05T12:00:00Z')),0);
});

test('different rotations and measured repeat boundaries use elapsed days, excluding partial cycles',()=>{
 const custom={...profile,cycleRest:[0,2,1,0]};
 const generated=generateProgram(custom,'Upper/Lower',seed.exercises,seed.bindings,[]);
 assert.equal(generated.sessions.length,4);
 assert.equal(cycleTiming(custom,generated).days,7);
 const implicit={...plan,sessions:plan.sessions.map(item=>({...item,restAfter:undefined}))};
 const sessions=[session(0,1),session(1,3),session(2,5),session(0,7),session(1,10),session(2,13),session(0,15)];
 const sets=sessions.map(item=>logged(item,0));
 const measured=cycleVolume({...profile,cycleRest:undefined},implicit,seed.exercises,sessions,sets,date);
 assert.deepEqual(measured.timing.durations,[6,8]);
 assert.equal(measured.timing.days,7);
 assert.equal(measured.rows.find(row=>row.name==='Chest')!.actualWeekly!.direct,3);
 const fewer=generateProgram({...profile,cycleRest:[2,2]},'Upper/Lower',seed.exercises,seed.bindings,[]);
 assert.equal(cycleTiming(profile,fewer).days,6);
});

test('priorities place upper chest before arms and reduce low priority sets within time limits',()=>{
 const ranked:Profile={...profile,experience:'beginner',priorityOrder:['upperChest','biceps','triceps'],maxMinutes:30,
  musclePriorities:{...profile.musclePriorities,upperChest:'high',triceps:'high',biceps:'high',quads:'low'}};
 const program=generateProgram(ranked,'Torso/Limbs',seed.exercises,seed.bindings,[]);
 assert.equal(program.sessions[0].exercises[0].exerciseId,'EX001');
 assert.equal(program.sessions[0].exercises[0].sets,3);
 const advice=recommendSplit(ranked,data)!;
 assert.ok(advice.review.minutes.every(minutes=>minutes<=30));
 assert.ok(advice.review.volume.rows.find(row=>row.name==='upperChest')!.cycle.direct>0);
});

test('recovery and indirect overlap flag a crowded schedule without escalating sets',()=>{
 const crowded={...plan,sessions:plan.sessions.map((item,i)=>({...item,restAfter:i===2?2:0}))};
 const tired:Profile={...profile,cycleRest:[0,0,2],recovery:{date:date.toISOString(),fatigue:true,sore:['triceps']}};
 const advice=recommendSplit(tired,data,crowded,undefined,date)!;
 assert.ok(advice.review.contacts.has('Triceps'));
 assert.ok(advice.review.issues.some(item=>item.essential&&item.text.includes('fatigue')));
 assert.ok(advice.review.missing.has('Horizontal pull'));
 assert.equal(advice.program.split,crowded.split);
 assert.deepEqual(advice.program.sessions.map(item=>item.exercises.reduce((sum,move)=>sum+move.sets,0)),[3,6,3]);
 assert.equal(advice.program.sessions[1].exercises[0].exerciseId,'EX012');
});

test('a productive machine is protected and a different machine does not influence its trend',()=>{
 const two=[session(0,1),session(0,7)];
 const other={...seed.bindings[0],id:'other'};
 const sets=[logged(two[0],0,20),logged(two[1],0,22),{...logged(two[1],0,90),id:'other-set',bindingId:'other'}];
 const bindings=[...seed.bindings,other];
 const history=trainingHistory(profile,seed.exercises,bindings,two,sets);
 assert.equal(history.get('B001')!.improving,true);
 assert.equal(history.get('other')!.improving,false);
 const current={...plan,sessions:plan.sessions.map((item,i)=>i?item:{...item,exercises:[move(0),move(0,2,1)]})};
 const ranked:Profile={...profile,musclePriorities:{...profile.musclePriorities,biceps:'high'}};
 const advice=recommendSplit(ranked,{...data,sessions:two,sets,bindings},current,undefined,date)!;
 assert.equal(advice.program.sessions[0].exercises[0].bindingId,'B001');
 assert.equal(advice.program.sessions[0].exercises[0].sets,3);
 assert.equal(advice.program.split,'Torso/Limbs');
 assert.ok(advice.review.evidence.some(text=>text.includes('22 kg')));
});
