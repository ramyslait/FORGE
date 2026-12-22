import {id,now,type Exercise,type ExerciseMachineBinding,type InjuryRecord,type Profile,type Program,type Split,type WorkoutSession,type SetRecord} from './model';

export const splits=['Full Body','Upper/Lower','PPL','Body Part'] as const;
export const weekdayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const push=['Horizontal push','Vertical push','Triceps'];
const pull=['Horizontal pull','Vertical pull','Biceps','Grip'];
const legs=['Knee dominant','Hip dominant','Calf'];
const partGroups=[['Horizontal push'],['Horizontal pull','Vertical pull'],legs,['Triceps','Biceps','Grip'],['Vertical push','Core']];
const experienceRank={beginner:0,intermediate:1,advanced:2};

export function generateProgram(profile:Profile,split:Exclude<Split,'Custom'>,exercises:Exercise[],bindings:ExerciseMachineBinding[],injuries:InjuryRecord[],sessions:WorkoutSession[]=[],records:SetRecord[]=[]):Program {
 const allowed=exercises.filter(exercise=>bindings.some(binding=>binding.exerciseId===exercise.id)
  && experienceRank[exercise.difficulty]<=experienceRank[profile.experience]
  && exercise.movementPattern!=='Conditioning'
  && !injuries.some(injury=>injury.status!=='historical'&&(injury.avoidExercises.includes(exercise.id)||injury.discomfortMovements.includes(exercise.movementPattern)||exercise.primaryMuscles.some(muscle=>muscle===injury.muscleOrJoint))));
 const groups=split==='PPL'?[push,pull,legs]:split==='Upper/Lower'?[[...push,...pull],legs]:split==='Body Part'?partGroups:[['Knee dominant','Horizontal push','Horizontal pull','Hip dominant','Vertical pull','Core','Calf','Biceps','Triceps','Vertical push','Grip']];
 const weekdays=profile.availabilityMode==='variable'?[]:[...profile.fixedWeekdays??[]].sort((a,b)=>(a+6)%7-(b+6)%7);
 const recent=sessions.filter(session=>session.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,2);
 const recentIds=new Set(recent.map(session=>session.id));
 const hardSessions=new Set(records.filter(set=>recentIds.has(set.sessionId)&&set.completed&&set.setType==='working'&&set.rir===0).map(set=>set.sessionId));
 const sets=profile.experience==='beginner'||profile.goal==='cut'||hardSessions.size>=2?2:3;
 const priority={low:-1,normal:0,high:1};
 const score=(exercise:Exercise)=>exercise.primaryMuscles.reduce((sum,muscle)=>sum+priority[profile.musclePriorities[muscle]],0);
 const templates=Array.from({length:profile.daysPerWeek},(_,slot)=>{
  const patterns=groups[slot%groups.length];
  const ranked=allowed.filter(exercise=>!patterns.length||patterns.includes(exercise.movementPattern)).sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
  const distinct=patterns.flatMap(pattern=>{const options=ranked.filter(item=>item.movementPattern===pattern);return options.length?[options[slot%options.length]]:[]});
  const selected=[...distinct,...ranked.filter(exercise=>!distinct.includes(exercise))].slice(0,5);
  return {id:id(),weekday:weekdays[slot],rotationSlot:weekdays[slot]===undefined?slot-weekdays.length:undefined,
   exercises:selected.map((exercise,order)=>({exerciseId:exercise.id,bindingId:bindings.find(binding=>binding.exerciseId===exercise.id&&binding.configurationConfirmed)?.id??bindings.find(binding=>binding.exerciseId===exercise.id)?.id,sets,repRange:exercise.suggestedRepRange,restSec:exercise.suggestedRestSec,order}))};
 });
 return {id:id(),version:1,split,sessions:templates,approvalState:'draft',createdAt:now(),notes:'PLAN_GENERATED · '+split+' across '+profile.daysPerWeek+' days using available bindings, your experience, goal, muscle priorities and movement restrictions. '+(hardSessions.size>=2?'Two recent sessions included working sets at 0 RIR. ':'')+sets+' working sets per movement.'};
}
export function nextTemplate(program:Program,sessions:WorkoutSession[],date=new Date()){
 const completed=sessions.filter(session=>session.programId===program.id&&session.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
 const available=program.sessions.filter(template=>template.exercises.length);
 const pinned=available.find(template=>template.weekday===date.getDay());
 if(pinned&&!completed.some(session=>session.templateId===pinned.id&&new Date(session.startedAt).toDateString()===date.toDateString()))return pinned;
 const rotation=available.filter(template=>template.rotationSlot!==undefined).sort((a,b)=>a.rotationSlot!-b.rotationSlot!);
 if(rotation.length){
  const last=completed.find(session=>rotation.some(template=>template.id===session.templateId));
  return rotation[(rotation.findIndex(template=>template.id===last?.templateId)+1)%rotation.length];
 }
 return [...available].sort((a,b)=>((a.weekday!-date.getDay()+6)%7)-((b.weekday!-date.getDay()+6)%7))[0];
}
