import {muscles,type Exercise,type MuscleRegion,type Profile,type Program,type SessionTemplate,type SetRecord,type WorkoutSession} from './model';
import {completedWork} from './training';

export const sessionCount=(profile:Profile)=>profile.cycleRest?.length??profile.daysPerWeek;
export const cycleDays=(rest:number[])=>rest.reduce((sum,days)=>sum+1+days,0);
export const dayIndex=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;

export function coefficients(exercise:Exercise|undefined,muscle:MuscleRegion,override?:number){
 if(!exercise||exercise.movementPattern==='Conditioning')return {primary:0,secondary:0};
 if(exercise.primaryMuscles.includes(muscle))return {primary:1,secondary:0};
 const secondary=exercise.secondaryMuscles.find(item=>item.muscle===muscle);
 return {primary:0,secondary:secondary?override??secondary.coefficient:0};
}

export function cycleTiming(profile:Profile,program:Program,sessions:WorkoutSession[]=[],date=new Date()){
 const templates=program.sessions;
 const fixed=templates.some(item=>item.weekday!==undefined);
 const explicit=!fixed&&templates.length>0&&templates.every(item=>item.restAfter!==undefined);
 const rest=explicit?templates.map(item=>item.restAfter!):[];
 const planned=explicit?cycleDays(rest):fixed?7:templates.length*7/profile.daysPerWeek;
 const ids=new Set(templates.map(item=>item.id));
 const history=sessions.filter(item=>item.status==='completed'&&item.programId===program.id&&ids.has(item.templateId!)&&Date.parse(item.startedAt)<=date.getTime())
  .sort((a,b)=>a.startedAt.localeCompare(b.startedAt));
 // A repeat starts when every slot has been completed once. An extra session stays in its round.
 const rounds:WorkoutSession[][]=[];
 let round:WorkoutSession[]=[];
 const seen=new Set<string>();
 for(const session of history){
  round.push(session);
  seen.add(session.templateId!);
  if(seen.size===ids.size){rounds.push(round);round=[];seen.clear()}
 }
 const starts=[...rounds,...(round.length?[round]:[])].map(items=>dayIndex(new Date(items[0].startedAt)));
 const durations=starts.slice(1).map((start,i)=>start-starts[i]);
 const observed=durations.length&&durations.every(n=>n>0)?durations.reduce((a,b)=>a+b,0)/durations.length:undefined;
 const days=explicit||fixed?planned:observed??planned;
 const offsets=templates.map((item,i)=>{
  if(explicit)return cycleDays(rest.slice(0,i));
  if(item.weekday!==undefined)return (item.weekday+6)%7;
  return i*days/templates.length;
 });
 if(fixed&&templates.some(item=>item.weekday===undefined)){
  const occupied=new Set(offsets.filter((_,i)=>templates[i].weekday!==undefined));
  for(const [i,item] of templates.entries()){
   if(item.weekday!==undefined)continue;
   const free=[0,1,2,3,4,5,6].filter(day=>!occupied.has(day));
   const gap=(day:number)=>Math.min(...[...occupied].map(other=>Math.min(Math.abs(other-day),7-Math.abs(other-day))));
   const slot=free.sort((a,b)=>gap(b)-gap(a))[0]??offsets[i];
   offsets[i]=slot;occupied.add(slot);
  }
 }
 return {days,planned,observed,offsets,rounds,durations,explicit,fixed};
}

export const muscleGroups={
 Chest:['upperChest','middleChest','lowerChest'],Back:['lats','upperBack','middleBack','lowerBack'],
 Shoulders:['frontDelts','lateralDelts','rearDelts'],Biceps:['biceps','brachialis'],Triceps:['triceps'],
 Forearms:['forearms'],Quads:['quads'],Hamstrings:['hamstrings'],Glutes:['glutes'],Hips:['abductors','adductors'],
 Calves:['calves'],Core:['abs','obliques','otherCore']
} satisfies Record<string,MuscleRegion[]>;
export type Group=keyof typeof muscleGroups;
export type Credit={direct:number;indirect:number};
export const total=(credit:Credit)=>credit.direct+credit.indirect;
export const roundNumber=(n:number)=>Number(n.toFixed(2));

export function cycleVolume(profile:Profile,program:Program,exercises:Exercise[],sessions:WorkoutSession[]=[],sets:SetRecord[]=[],date=new Date()){
 const timing=cycleTiming(profile,program,sessions,date);
 const byId=new Map(exercises.map(item=>[item.id,item]));
 const groups=Object.entries(muscleGroups) as [Group,MuscleRegion[]][];
 const measure=(items:{exerciseId:string;sets:number}[],regions:readonly MuscleRegion[])=>{
  const value:Credit={direct:0,indirect:0};
  for(const item of items){
   const exercise=byId.get(item.exerciseId);
   const weights=regions.map(muscle=>coefficients(exercise,muscle,profile.indirectWeight));
   // Multiple heads of one group receive at most one credit per set.
   if(weights.some(weight=>weight.primary))value.direct+=item.sets;
   else value.indirect+=Math.max(...weights.map(weight=>weight.secondary))*item.sets;
  }
  return value;
 };
 const completedIds=new Set(timing.rounds.slice(0,timing.durations.length).flat().map(session=>session.id));
 const logged=sets.filter(set=>completedIds.has(set.sessionId)&&completedWork(set)).map(set=>({exerciseId:set.exerciseId,sets:1}));
 const elapsed=timing.durations.reduce((sum,days)=>sum+days,0);
 const rows=[...groups,...muscles.map(muscle=>[muscle,[muscle]] as const)].map(([name,regions])=>{
  const workouts=program.sessions.map(item=>measure(item.exercises,regions));
  const cycle=workouts.reduce((sum,item)=>({direct:sum.direct+item.direct,indirect:sum.indirect+item.indirect}),{direct:0,indirect:0});
  const weekly={direct:cycle.direct*7/timing.days,indirect:cycle.indirect*7/timing.days};
  const actual=measure(logged,regions);
  const actualWeekly=elapsed&&timing.durations.every(days=>days>0)?{direct:actual.direct*7/elapsed,indirect:actual.indirect*7/elapsed}:undefined;
  return {name,workouts,cycle,weekly,actualWeekly,frequency:workouts.filter(item=>item.direct>0).length*7/timing.days};
 });
 return {timing,rows,byId};
}

export function duration(session:SessionTemplate,exercises:Map<string,Exercise>){
 // Five minutes to warm up, one minute per setup, and no rest after the last set.
 let seconds=300;
 for(const [index,item] of session.exercises.entries()){
  const movement=exercises.get(item.exerciseId);
  const work=(item.repRange[0]+item.repRange[1])/2*(movement?.measure==='seconds'?1:3);
  seconds+=60+item.sets*work+(item.sets-(index===session.exercises.length-1?1:0))*item.restSec;
 }
 return Math.ceil(seconds/60);
}
