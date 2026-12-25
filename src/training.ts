import {db} from './db';
import {workUnit} from './catalog';
import {floorCrunchBinding} from './floor-crunch';
import {id,now,type ExerciseMachineBinding,type SetRecord,type WorkoutSession,type SessionTemplate,type Program,type Exercise,type InjuryRecord,type Reason} from './model';

export const targetRir=2;
export type Prescription=SessionTemplate['exercises'][number];
export type Effort='easier'|'as expected'|'harder';
export interface WorkoutState {
 id:string; plan:Prescription[]; index:number; warmupDone:boolean; restUntil?:number;
 effort?:Effort; observation?:string; changes:{at:string;code:string;reason:string}[];
}
export const completedWork=(set:SetRecord)=>set.completed&&set.setType==='working';
export function bindingHistory(binding:ExerciseMachineBinding,records:SetRecord[]){
 return records.filter(set=>set.bindingId===binding.id&&set.exerciseId===binding.exerciseId&&set.unit===binding.unit&&set.recordingMode===binding.recordingMode).sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
}
export function recommendation(binding:ExerciseMachineBinding,plan:Prescription,workoutId:string,records:SetRecord[],sessions:WorkoutSession[],programs:Program[],restricted:boolean,max?:number,exercise?:Exercise):Reason&{weight?:number}{
 const history=bindingHistory(binding,records);
 const current=history.filter(set=>set.sessionId===workoutId&&completedWork(set));
 const previous=history.filter(set=>set.sessionId!==workoutId&&completedWork(set));
 const baseline=current[0]??previous[0];
 if(restricted||history.some(set=>set.discomfort))return {code:'DISCOMFORT',reason:'Progression is paused because this movement has a restriction or reported discomfort.'};
 if(!binding.configurationConfirmed)return {code:'UNCONFIRMED',reason:'Configuration not yet confirmed. Choose a load manually.'};
 const unweighted=exercise?.equipmentType==='Bodyweight'&&!/weighted|assisted/i.test(exercise.name);
 if(!baseline&&(binding.id===floorCrunchBinding.id||unweighted))return {code:'ESTABLISH_BASELINE',weight:0,reason:'Start with bodyweight. Load records any added resistance.'};
 if(!baseline){
  const warmup=history.find(set=>set.sessionId===workoutId&&set.completed&&set.setType==='warmup'&&set.rir>=targetRir);
  if(warmup)return {code:'FIRST_SET_WARMUP',weight:warmup.weightMagnitude,reason:'Try your latest comfortable warm-up load for the first working set. Adjust it if needed.'};
  return {code:'ESTABLISH_BASELINE',reason:'First session on this machine — establishing baseline. Start with a light warm-up load and log your first working set.'};
 }
 if(workUnit(exercise)==='seconds')return {code:'TIMED_HOLD',weight:baseline.weightMagnitude,reason:'Reuse your recorded load and aim for the planned hold duration.'};
 if(current.length)return {code:'NEXT_SET',weight:baseline.weightMagnitude,reason:'Reuse your last working load in this session. Adjust it if needed.'};
 if(previous.length<2)return {code:'ONE_REAL_SET',weight:baseline.weightMagnitude,reason:'This binding has one working set. Repeat the recorded load to build a baseline.'};
 const lastSession=sessions.find(session=>session.id===baseline.sessionId);
 const previousPlan=programs.find(program=>program.id===lastSession?.programId)?.sessions.find(template=>template.id===lastSession?.templateId)?.exercises.find(item=>item.bindingId===binding.id);
 const plannedSets=previousPlan?.sets??plan.sets;
 const top=previousPlan?.repRange[1]??plan.repRange[1];
 const lastWork=previous.filter(set=>set.sessionId===baseline.sessionId);
 const allAtTop=lastSession?.status==='completed'&&lastWork.length>=Math.max(2,plannedSets)&&lastWork.every(set=>set.reps>=top&&set.rir>=targetRir&&set.weightMagnitude===baseline.weightMagnitude);
 const twoRecent=[...new Set(previous.map(set=>set.sessionId))].slice(0,2);
 const repeatedFailure=twoRecent.length===2&&twoRecent.every(sessionId=>{
  const work=previous.filter(set=>set.sessionId===sessionId);
  return work.length>=2&&work.filter(set=>set.reps<plan.repRange[0]&&set.rir===0).length>=2;
 });
 const step=binding.weightIncrement>0?binding.weightIncrement:Math.max(0.25,Math.round(baseline.weightMagnitude*0.025/0.25)*0.25);
 if(allAtTop&&baseline.weightMagnitude>0&&(!max||baseline.weightMagnitude+step<=max))return {code:'DOUBLE_PROGRESSION',weight:Number((baseline.weightMagnitude+step).toFixed(3)),reason:`Top of range hit on all ${lastWork.length} working sets at ${targetRir}+ RIR last session. Try +${step} ${binding.unit}.`+(binding.weightIncrement?'':' Increment estimated from 2.5%, rounded to 0.25.')};
 if(repeatedFailure&&baseline.weightMagnitude>=step)return {code:'ONE_STEP_DELOAD',weight:Number((baseline.weightMagnitude-step).toFixed(3)),reason:`Two sessions had repeated sub-target sets at 0 RIR. Reduce one ${step} ${binding.unit} increment.`+(binding.weightIncrement?'':' Increment estimated.')};
 return {code:'HOLD_WEIGHT',weight:baseline.weightMagnitude,reason:'Repeat the latest working load. Progression needs every prescribed set at the top of the range with at least 2 RIR.'};
}
export async function recoverSessions(at=Date.now(),store=db){
 await store.sessions.where('status').equals('active').filter(session=>at-Date.parse(session.startedAt)>86_400_000).modify({status:'abandoned',endedAt:new Date(at).toISOString()});
}
export async function startWorkout(program:Program,template:SessionTemplate,store=db){
 if(!template.exercises.length)throw Error('Choose a session with exercises.');
 await recoverSessions(Date.now(),store);
 return store.transaction('rw',[store.sessions,store.workoutStates],async()=>{
  const active=await store.sessions.where('status').equals('active').first();
  if(active)return active.id;
  const workoutId=id();
  await store.sessions.add({id:workoutId,programId:program.id,templateId:template.id,startedAt:now(),status:'active',notes:''});
  await store.workoutStates.add({id:workoutId,plan:[...template.exercises].sort((a,b)=>a.order-b.order),index:0,warmupDone:false,changes:[]});
  return workoutId;
 });
}
export async function saveSet(set:SetRecord,restSeconds:number,reason?:Reason,store=db){
 if(!Number.isFinite(set.weightMagnitude)||set.weightMagnitude<0||!Number.isInteger(set.reps)||set.reps<0||
 set.completed&&set.reps===0||!Number.isInteger(set.rir)||set.rir<0||set.rir>20)throw Error('Enter a valid weight, repetitions and RIR between 0 and 20.');
 await store.transaction('rw',[store.sets,store.sessions,store.bindings,store.workoutStates,store.injuries],async()=>{
  const [workout,binding,state,previous]=await Promise.all([store.sessions.get(set.sessionId),store.bindings.get(set.bindingId),store.workoutStates.get(set.sessionId),store.sets.get(set.id)]);
  if(workout?.status!=='active'||!state)throw Error('This workout is no longer active.');
  if(!binding||binding.exerciseId!==set.exerciseId||binding.unit!==set.unit||binding.recordingMode!==set.recordingMode)throw Error('Choose a matching physical machine binding.');
  await store.sets.put(set);
  if(set.discomfort){
   const reportId='discomfort:'+set.id;
   const existing=await store.injuries.get(reportId);
   if(!existing||JSON.stringify(previous?.discomfort)!==JSON.stringify(set.discomfort))await store.injuries.put({id:reportId,area:set.discomfort.area,muscleOrJoint:set.discomfort.area,date:set.timestamp,status:'current',discomfortMovements:[],avoidExercises:[set.exerciseId],notes:set.discomfort.type+(set.discomfort.notes?' · '+set.discomfort.notes:'')});
  }
  if(!previous&&completedWork(set)){
   await store.workoutStates.update(state.id,{restUntil:Date.now()+restSeconds*1000,changes:reason?[...state.changes,{...reason,at:set.timestamp}]:state.changes});
  }
 });
}
export async function finishWorkout(workoutId:string,effort:Effort,notes:string,store=db){
 return store.transaction('rw',[store.sets,store.sessions,store.workoutStates],async()=>{
  const [workout,state,records]=await Promise.all([store.sessions.get(workoutId),store.workoutStates.get(workoutId),store.sets.where('sessionId').equals(workoutId).toArray()]);
  if(workout?.status!=='active'||!state)throw Error('This workout is no longer active.');
  const planned=state.plan.reduce((sum,item)=>sum+item.sets,0);
  const performed=records.filter(completedWork).length;
  const completion=performed>planned?'above plan':performed<planned?'below plan':'on target';
  const reductions=[...records].filter(completedWork).sort((a,b)=>a.timestamp.localeCompare(b.timestamp)).some((set,index,work)=>work.slice(0,index).some(earlier=>earlier.bindingId===set.bindingId&&earlier.weightMagnitude>set.weightMagnitude));
  const observation=`${completion} · ${performed} completed working sets out of ${planned} planned.`+(reductions?' A lighter working load was logged during the session. Completion is based on sets.':'');
  await store.sessions.update(workoutId,{status:'completed',endedAt:now(),notes});
  await store.workoutStates.update(workoutId,{effort,observation,restUntil:undefined});
  return observation;
 });
}
export const isRestricted=(exercise:Exercise,injuries:InjuryRecord[])=>injuries.some(injury=>injury.status!=='historical'&&(
 injury.avoidExercises.includes(exercise.id)||injury.discomfortMovements.includes(exercise.movementPattern)||exercise.primaryMuscles.includes(injury.muscleOrJoint as Exercise['primaryMuscles'][number])
));
export function alternatives(exercise:Exercise,exercises:Exercise[],bindings:ExerciseMachineBinding[],injuries:InjuryRecord[]){
 return exercises.filter(candidate=>candidate.id!==exercise.id&&candidate.movementPattern===exercise.movementPattern&&!isRestricted(candidate,injuries))
 .flatMap(candidate=>bindings.filter(binding=>binding.exerciseId===candidate.id&&binding.configurationConfirmed).map(binding=>({
  exercise:candidate,binding,score:candidate.primaryMuscles.filter(muscle=>exercise.primaryMuscles.includes(muscle)).length,
  reason:'Same movement pattern on a confirmed binding.'
 }))).sort((a,b)=>b.score-a.score||a.exercise.name.localeCompare(b.exercise.name)||a.binding.id.localeCompare(b.binding.id));
}

export function performance(binding:ExerciseMachineBinding,sets:SetRecord[],sessions:WorkoutSession[],exercise?:Exercise){
 const timed=workUnit(exercise)==='seconds';
 const same=bindingHistory(binding,sets);
 const ids=new Set(sessions.filter(session=>session.status==='completed').map(session=>session.id));
 const grouped=new Map<string,SetRecord[]>();
 for(const set of same.filter(set=>completedWork(set)&&ids.has(set.sessionId))){
  const existing=grouped.get(set.sessionId)??[];existing.push(set);grouped.set(set.sessionId,existing);
 }
 const result=(set:SetRecord)=>timed?set.reps:set.weightMagnitude*(1+set.reps/30);
 const samples=[...grouped].map(([sessionId,work])=>{
  const best=[...work].sort((a,b)=>result(b)-result(a))[0];
  return {sessionId,best,estimate:result(best),count:work.length};
 });
 if(samples.length<2)return {state:'Insufficient data',reason:'Complete two workouts with working sets on this binding.',samples,delta:undefined};
 const [latest,previous]=samples;
 if(timed&&latest.best.weightMagnitude!==previous.best.weightMagnitude)return {state:'Insufficient data',reason:'Complete two holds using the same added load to compare durations.',samples,delta:undefined};
 const delta=previous.estimate>0?(latest.estimate/previous.estimate-1)*100:undefined;
 const state=delta===undefined?'Insufficient data':delta>1?'Improving':delta< -1?'Declining':'Stagnating';
 return {state,reason:delta===undefined?'Two sessions with positive resistance are required.':timed?'Compares the longest working holds in the last two sessions.':'Compares the best rep-adjusted working set in the last two sessions on this machine.',samples,delta};
}
