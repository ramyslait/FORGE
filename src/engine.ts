import {floorCrunch,floorCrunchBinding} from './floor-crunch';
import {id,muscles,muscleLabel,now,type Exercise,type ExerciseMachineBinding,type InjuryRecord,type Profile,type Program,type Split,type WorkoutSession,type SetRecord} from './model';

import {splitDays} from './splits';
import {cycleDays,dayIndex,duration,sessionCount} from './cycle';
import {trainingHistory,type HistoryByMachine} from './planning-history';
import {allowsDirect,effectivePriority,importance,isFocus,priorities} from './muscle-priorities';
import {exerciseOrder} from './exercise-order';
import {isCompound,movement} from './movement';
export {splits,weekdayNames} from './splits';
const experienceRank={beginner:0,intermediate:1,advanced:2};

export function generateProgram(profile:Profile,split:Exclude<Split,'Custom'>,exercises:Exercise[],bindings:ExerciseMachineBinding[],injuries:InjuryRecord[],sessions:WorkoutSession[]=[],records:SetRecord[]=[],history:HistoryByMachine=trainingHistory(profile,exercises,bindings,sessions,records),recoveryLimited=false):Program {
 const eligible=(exercise:Exercise)=>allowsDirect(profile,exercise)&&experienceRank[exercise.difficulty]<=experienceRank[profile.experience]
  && exercise.movementPattern!=='Conditioning'
  && !injuries.some(injury=>injury.status!=='historical'&&(injury.avoidExercises.includes(exercise.id)||injury.discomfortMovements.includes(exercise.movementPattern)||exercise.primaryMuscles.some(muscle=>muscle===injury.muscleOrJoint)));
 const bound=new Set(bindings.map(binding=>binding.exerciseId));
 const allowed=exercises.filter(exercise=>eligible(exercise)&&bound.has(exercise.id));
 const confirmedIds=new Set(bindings.filter(binding=>binding.configurationConfirmed).map(binding=>binding.exerciseId));
 const confirmed=(exercise:Exercise)=>exercise===floorCrunch||confirmedIds.has(exercise.id);
 const useFloorCrunch=isFocus(profile,'abs')&&eligible(floorCrunch)&&!allowed.some(exercise=>exercise.primaryMuscles.includes('abs')&&confirmed(exercise));
 const priorityChoices=useFloorCrunch?[...allowed,floorCrunch]:allowed;
 const days=splitDays[split];
 const weekdays=profile.availabilityMode==='variable'?[]:[...profile.fixedWeekdays??[]].sort((a,b)=>(a+6)%7-(b+6)%7);
 const recent=sessions.filter(session=>session.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,2);
 const recentIds=new Set(recent.map(session=>session.id));
 const hardSessions=new Set(records.filter(set=>recentIds.has(set.sessionId)&&set.completed&&set.setType==='working'&&set.rir===0).map(set=>set.sessionId));
 const check=profile.recovery;
 const age=Date.now()-Date.parse(check?.date??'');
 const caution=recoveryLimited||hardSessions.size>=2||profile.goal==='cut'||age>=0&&age<172800000&&!!(check?.fatigue||check?.sore.length);
 const sets=profile.experience==='beginner'||caution?2:3;
 const order=priorities(profile);
 const score=(exercise:Exercise)=>importance(profile,exercise);
 const byExercise=new Map<string,ExerciseMachineBinding>();
 const logCounts=new Map<string,number>();
 for(const set of records)if(set.completed&&set.setType==='working')logCounts.set(set.bindingId,(logCounts.get(set.bindingId)??0)+1);
 const bindingRank=(binding:ExerciseMachineBinding)=>{
  const prior=history.get(binding.id);
  return Number(binding.configurationConfirmed)*8+Number(prior?.preferred)*3+Number(prior?.improving)*2+Number(prior?.successful)+Number((logCounts.get(binding.id)??0)>0);
 };
 for(const binding of bindings){
  const current=byExercise.get(binding.exerciseId);
  if(!current||bindingRank(binding)>bindingRank(current))byExercise.set(binding.exerciseId,binding);
 }
 const isGymMatch=(exercise:Exercise)=>byExercise.get(exercise.id)?.id.startsWith('gym:')??false;
 const hasHistory=(exercise:Exercise)=>(logCounts.get(byExercise.get(exercise.id)?.id??'')??0)>0;
 const equipmentSlot=(exercise:Exercise)=>{
  const equipment=byExercise.get(exercise.id)?.equipmentId;
  return equipment?equipment+':'+exercise.movementPattern+':'+[...exercise.primaryMuscles].sort().join(','):exercise.id;
 };
 const preference=(exercise:Exercise)=>{
  const prior=history.get(byExercise.get(exercise.id)?.id??'');
  return Number(prior?.preferred)*4+Number(prior?.improving)*2+Number(prior?.successful);
 };
 const rank=(a:Exercise,b:Exercise)=>score(b)-score(a)||preference(b)-preference(a)||Number(hasHistory(b))-Number(hasHistory(a))||Number(isCompound(b))-Number(isCompound(a))||Number(isGymMatch(b))-Number(isGymMatch(a))||a.id.localeCompare(b.id);
 const selections=Array.from({length:sessionCount(profile)},(_,slot)=>{
  const patterns=days[slot%days.length].patterns;
  const ranked=allowed.filter(exercise=>!patterns.length||patterns.includes(exercise.movementPattern)).sort(rank);
  const distinct=patterns.flatMap(pattern=>{
   const options=ranked.filter(item=>item.movementPattern===pattern);
   if(!options.length)return [];
   const best=options[0];
   const compounds=options.filter(isCompound);
   return [score(best)>0||preference(best)?best:compounds.length?compounds[slot%compounds.length]:options[slot%options.length]];
  });
  const used=new Set(distinct.map(equipmentSlot));
  const accessories=ranked.filter(exercise=>{
   const slot=equipmentSlot(exercise);
   if(used.has(slot))return false;
   used.add(slot);
   return true;
  });
  const selectionScore=(exercise:Exercise)=>exercise.primaryMuscles.some(muscle=>effectivePriority(profile,muscle)==='highest')?3:Math.min(0,score(exercise));
  const choices=[...distinct,...accessories].sort((a,b)=>selectionScore(b)-selectionScore(a));
  const unique=new Set<string>();
  return choices.filter(item=>{
   const key=movement(item)+':'+[...item.primaryMuscles].sort().join(',');
   if(unique.has(key))return false;
   unique.add(key);return true;
  }).slice(0,5);
 });

 const direct=(muscle:typeof muscles[number])=>selections.filter(selected=>selected.some(exercise=>exercise.primaryMuscles.includes(muscle)));
 const reserveSlot=(muscle:typeof muscles[number])=>{
  const candidate=priorityChoices.filter(exercise=>exercise.primaryMuscles.includes(muscle))
   .sort((a,b)=>Number(confirmed(b))-Number(confirmed(a))||rank(a,b))[0];
  if(!candidate)return false;
  const existingSlots=selections.flatMap((selected,index)=>selected.some(exercise=>exercise.primaryMuscles.includes(muscle))?[index]:[]);
  const spacing=(slot:number)=>existingSlots.length?Math.min(...existingSlots.map(index=>Math.abs(slot-index))):0;
  const available=selections.map((selected,slot)=>({selected,slot})).filter(({selected,slot})=>
   (selected.length||split==='Full Body')&&!selected.some(exercise=>exercise.primaryMuscles.includes(muscle)));
  available.sort((a,b)=>spacing(b.slot)-spacing(a.slot)||a.selected.length-b.selected.length||a.slot-b.slot);
  for(const {selected} of available){
   if(selected.length<5){selected.push(candidate);return true}
   let replace=selected.length-1;
   while(replace>0&&selected[replace].primaryMuscles.some(region=>order.includes(region)&&direct(region).length===1
    &&!selected.some((other,position)=>position!==replace&&other.primaryMuscles.includes(region))))replace--;
   if(replace===0)continue;
   selected.splice(replace,1,candidate);
   return true;
  }
  return false;
 };
 for(const muscle of order)if(!direct(muscle).length)reserveSlot(muscle);
 for(const muscle of order){
  const targetDays=effectivePriority(profile,muscle)==='highest'||muscle==='abs'?2:1;
  if(!caution&&direct(muscle).length<targetDays&&selections.length>1)reserveSlot(muscle);
 }
 const byId=new Map([...priorityChoices].map(item=>[item.id,item]));
 const templates=selections.map((selected,slot)=>{
  const day=days[slot%days.length];
  const template:import('./model').SessionTemplate={id:id(),focus:day.name,restAfter:profile.cycleRest?.[slot],weekday:weekdays[slot],rotationSlot:weekdays[slot]===undefined?slot-weekdays.length:undefined,
   exercises:selected.map((exercise,order)=>{
    const bindingId=exercise===floorCrunch?floorCrunchBinding.id:byExercise.get(exercise.id)?.id;
    const prior=history.get(bindingId??'');
    const keep=prior?.successful?prior.plan:undefined;
    const stalled=prior?.trend.state==='Declining'||prior?.trend.state==='Stagnating';
    const count=score(exercise)<0?Math.max(1,sets-1):score(exercise)>0&&!caution&&!stalled?Math.max(3,sets):sets;
    const workingSets=stalled&&prior?.plan?Math.min(count,prior.plan.sets):keep?.sets??count;
    return {exerciseId:exercise.id,bindingId,sets:workingSets,repRange:keep?.repRange??exercise.suggestedRepRange,restSec:keep?.restSec??exercise.suggestedRestSec,order};
   })};
  template.exercises=exerciseOrder(profile,template.exercises,byId,history).map((item,order)=>{
   const exercise=byId.get(item.exerciseId)!;
   const prior=history.get(item.bindingId??'');
   const strength=day.strength&&profile.experience!=='beginner'&&order<2&&isCompound(exercise)&&exercise.measure!=='seconds'&&!(prior?.successful&&prior.plan);
   return {...item,order,...(strength?{repRange:[5,8] as [number,number],restSec:Math.max(120,item.restSec)}:{})};
  });
  if(profile.maxMinutes)while(template.exercises.length>1&&duration(template,byId)>profile.maxMinutes)template.exercises.pop();
  if(profile.maxMinutes&&duration(template,byId)>profile.maxMinutes)template.exercises=[];
  return template;
 });
 const missed=order.filter(muscle=>!templates.some(template=>template.exercises.some(item=>byId.get(item.exerciseId)?.primaryMuscles.includes(muscle))));
 const priorityNote=missed.length?' No direct work could be scheduled for '+missed.map(muscleLabel).join(', ')+'.':'';
 const floorNote=useFloorCrunch&&templates.some(template=>template.exercises.some(item=>item.exerciseId===floorCrunch.id))?' Floor crunch provides direct abs work with no equipment.':'';
 const schedule=profile.cycleRest?templates.length+' workouts in '+cycleDays(profile.cycleRest)+' days':profile.daysPerWeek+' days per week';
 return {id:id(),version:1,split,sessions:templates,approvalState:'draft',createdAt:now(),notes:'PLAN_GENERATED · '+split+' across '+schedule+' using available bindings, your experience, goal, muscle priorities and movement restrictions. '+(hardSessions.size>=2?'Two recent sessions included working sets at 0 RIR. ':'')+floorNote+priorityNote};
}
export function restRemaining(program:Program,sessions:WorkoutSession[],date=new Date()){
 const latest=sessions.filter(item=>item.programId===program.id&&item.status==='completed'&&Date.parse(item.startedAt)<=date.getTime()).sort((a,b)=>b.startedAt.localeCompare(a.startedAt))[0];
 const rest=program.sessions.find(item=>item.id===latest?.templateId)?.restAfter;
 return latest&&rest?Math.max(0,rest+1-(dayIndex(date)-dayIndex(new Date(latest.startedAt)))):0;
}
export function nextTemplate(program:Program,sessions:WorkoutSession[],date=new Date()){
 const completed=sessions.filter(session=>session.programId===program.id&&session.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
 const available=program.sessions.filter(template=>template.exercises.length);
 const weekStart=new Date(date);
 weekStart.setHours(0,0,0,0);
 weekStart.setDate(weekStart.getDate()-(date.getDay()+6)%7);
 const doneThisWeek=new Set(completed.filter(session=>new Date(session.startedAt)>=weekStart&&new Date(session.startedAt)<=date).map(session=>session.templateId));
 const pinned=available.find(template=>template.weekday===date.getDay()&&!doneThisWeek.has(template.id));
 if(pinned)return pinned;
 const rotation=available.filter(template=>template.rotationSlot!==undefined).sort((a,b)=>a.rotationSlot!-b.rotationSlot!);
 if(rotation.length){
  // Keep skipped days in the queue when a different session is chosen.
  const lastDone=(id:string)=>completed.find(session=>session.templateId===id)?.startedAt??'';
  return rotation.sort((a,b)=>lastDone(a.id).localeCompare(lastDone(b.id)))[0];
 }
 const upcoming=available.filter(template=>!doneThisWeek.has(template.id));
 const candidates=upcoming.length?upcoming:available;
 return [...candidates].sort((a,b)=>((a.weekday!-date.getDay()+6)%7)-((b.weekday!-date.getDay()+6)%7))[0];
}
