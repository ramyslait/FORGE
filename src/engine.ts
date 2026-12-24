import {floorCrunch,floorCrunchBinding} from './floor-crunch';
import {id,muscles,muscleLabel,now,type Exercise,type ExerciseMachineBinding,type InjuryRecord,type Profile,type Program,type Split,type WorkoutSession,type SetRecord} from './model';

import {splitDays} from './splits';
export {splits,weekdayNames} from './splits';
const experienceRank={beginner:0,intermediate:1,advanced:2};

export function generateProgram(profile:Profile,split:Exclude<Split,'Custom'>,exercises:Exercise[],bindings:ExerciseMachineBinding[],injuries:InjuryRecord[],sessions:WorkoutSession[]=[],records:SetRecord[]=[]):Program {
 const eligible=(exercise:Exercise)=>experienceRank[exercise.difficulty]<=experienceRank[profile.experience]
  && exercise.movementPattern!=='Conditioning'
  && !injuries.some(injury=>injury.status!=='historical'&&(injury.avoidExercises.includes(exercise.id)||injury.discomfortMovements.includes(exercise.movementPattern)||exercise.primaryMuscles.some(muscle=>muscle===injury.muscleOrJoint)));
 const allowed=exercises.filter(exercise=>eligible(exercise)&&bindings.some(binding=>binding.exerciseId===exercise.id));
 const confirmed=(exercise:Exercise)=>exercise===floorCrunch||bindings.some(binding=>binding.exerciseId===exercise.id&&binding.configurationConfirmed);
 const useFloorCrunch=profile.musclePriorities.abs==='high'&&eligible(floorCrunch)&&!allowed.some(exercise=>exercise.primaryMuscles.includes('abs')&&confirmed(exercise));
 const priorityChoices=useFloorCrunch?[...allowed,floorCrunch]:allowed;
 const days=splitDays[split];
 const weekdays=profile.availabilityMode==='variable'?[]:[...profile.fixedWeekdays??[]].sort((a,b)=>(a+6)%7-(b+6)%7);
 const recent=sessions.filter(session=>session.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,2);
 const recentIds=new Set(recent.map(session=>session.id));
 const hardSessions=new Set(records.filter(set=>recentIds.has(set.sessionId)&&set.completed&&set.setType==='working'&&set.rir===0).map(set=>set.sessionId));
 const sets=profile.experience==='beginner'||profile.goal==='cut'||hardSessions.size>=2?2:3;
 const priority={low:-1,normal:0,high:1};
 const score=(exercise:Exercise)=>exercise.primaryMuscles.reduce((sum,muscle)=>sum+priority[profile.musclePriorities[muscle]],0);
 const byExercise=new Map<string,ExerciseMachineBinding>();
 const logCounts=new Map<string,number>();
 for(const set of records)if(set.completed&&set.setType==='working')logCounts.set(set.bindingId,(logCounts.get(set.bindingId)??0)+1);
 const bindingRank=(binding:ExerciseMachineBinding)=>Number(binding.configurationConfirmed)*2+Number((logCounts.get(binding.id)??0)>0);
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
 const rank=(a:Exercise,b:Exercise)=>score(b)-score(a)||Number(hasHistory(b))-Number(hasHistory(a))||Number(isGymMatch(b))-Number(isGymMatch(a))||a.id.localeCompare(b.id);
 const selections=Array.from({length:profile.daysPerWeek},(_,slot)=>{
  const patterns=days[slot%days.length].patterns;
  const ranked=allowed.filter(exercise=>!patterns.length||patterns.includes(exercise.movementPattern)).sort(rank);
  const distinct=patterns.flatMap(pattern=>{const options=ranked.filter(item=>item.movementPattern===pattern);return options.length?[options[slot%options.length]]:[]});
  const used=new Set(distinct.map(equipmentSlot));
  const accessories=ranked.filter(exercise=>{
   const slot=equipmentSlot(exercise);
   if(used.has(slot))return false;
   used.add(slot);
   return true;
  });
  return [...distinct,...accessories].slice(0,5);
 });
 const priorities=muscles.filter(muscle=>profile.musclePriorities[muscle]==='high');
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
   while(replace>0&&selected[replace].primaryMuscles.some(region=>priorities.includes(region)&&direct(region).length===1
    &&!selected.some((other,position)=>position!==replace&&other.primaryMuscles.includes(region))))replace--;
   if(replace===0)continue;
   selected.splice(replace,1,candidate);
   return true;
  }
  return false;
 };
 for(const muscle of priorities)if(!direct(muscle).length)reserveSlot(muscle);
 if(priorities.includes('abs')&&direct('abs').length===1&&selections.length>1)reserveSlot('abs');
 const missed=priorities.filter(muscle=>!direct(muscle).length);
 const priorityNote=missed.length?' No direct work could be scheduled for '+missed.map(muscleLabel).join(', ')+'.':'';
 const floorNote=useFloorCrunch&&selections.some(selected=>selected.includes(floorCrunch))?' Floor crunch provides direct abs work with no equipment.':'';
 const templates=selections.map((selected,slot)=>{
  const day=days[slot%days.length];
  return {id:id(),focus:day.name,weekday:weekdays[slot],rotationSlot:weekdays[slot]===undefined?slot-weekdays.length:undefined,
   exercises:selected.map((exercise,order)=>{
    const strength=day.strength&&profile.experience!=='beginner'&&order<2&&['Horizontal push','Horizontal pull','Knee dominant','Hip dominant'].includes(exercise.movementPattern)&&exercise.measure!=='seconds';
    return {exerciseId:exercise.id,bindingId:exercise===floorCrunch?floorCrunchBinding.id:byExercise.get(exercise.id)?.id,sets,repRange:strength?[5,8] as [number,number]:exercise.suggestedRepRange,restSec:strength?Math.max(120,exercise.suggestedRestSec):exercise.suggestedRestSec,order};
   })};
 });
 return {id:id(),version:1,split,sessions:templates,approvalState:'draft',createdAt:now(),notes:'PLAN_GENERATED · '+split+' across '+profile.daysPerWeek+' days using available bindings, your experience, goal, muscle priorities and movement restrictions. '+(hardSessions.size>=2?'Two recent sessions included working sets at 0 RIR. ':'')+sets+' working sets per movement.'+floorNote+priorityNote};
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
