import {coefficients,cycleVolume,dayIndex,duration,muscleGroups,roundNumber,total,type Group} from './cycle';
import {importance,priorities,type HistoryByMachine} from './planning-history';
import {muscleLabel,type MuscleRegion,type Profile,type Program,type SessionTemplate,type VolumeTarget} from './model';
import {completedWork,isRestricted,type WorkoutState} from './training';
import type {GymData} from './gym-planning';
import {sessionSignals} from './adaptation';
import {sessionName} from './splits';
import {floorCrunchBinding} from './floor-crunch';

export interface ReviewData extends GymData {
 targets:VolumeTarget[];
 workoutStates:WorkoutState[];
 preference?:{includeFailure:boolean};
}
export interface Finding {
 essential:boolean;
 text:string;
}
const patterns=['Horizontal push','Horizontal pull','Vertical push','Vertical pull','Knee dominant','Hip dominant','Core'];
const starting={beginner:[4,8],intermediate:[6,12],advanced:[8,16]};
const day=86400000;
export function recoveryCheck(profile:Profile,data:ReviewData,date:Date){
 const age=date.getTime()-Date.parse(profile.recovery?.date??'');
 const check=age>=0&&age<2*day?profile.recovery:undefined;
 const sessions=data.sessions.filter(item=>Date.parse(item.startedAt)<=date.getTime()&&date.getTime()-Date.parse(item.startedAt)<14*day);
 const signals=sessionSignals(sessions,data.workoutStates,data.sets).signals;
 const effort=signals.find(signal=>signal.code==='RECOVERY_REVIEW');
 const recent=sessions.filter(session=>session.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,2);
 const hard=recent.length===2&&recent.every(session=>data.sets.some(set=>set.sessionId===session.id&&completedWork(set)&&set.rir<=1));
 return {check,effort,hard,limited:!!(check?.fatigue||check?.sore.length||effort||hard)};
}

export function reviewRoutine(profile:Profile,program:Program,data:ReviewData,history:HistoryByMachine,date=new Date()){
 const volume=cycleVolume(profile,program,data.exercises,data.sessions,data.sets,date);
 const {timing,rows,byId}=volume;
 const recovery=recoveryCheck(profile,data,date);
 const order=priorities(profile);
 const issues:Finding[]=[];
 const note=(text:string,essential=false)=>issues.push({text,essential});
 const reasons=new Map<string,string>();
 const key=(session:SessionTemplate,index:number)=>session.id+':'+index;
 const minutes=program.sessions.map(session=>duration(session,byId));
 const missing=new Set(patterns);
 const reports=new Set(data.sets.filter(set=>set.discomfort).map(set=>set.exerciseId));
 const used=new Set<string>();
 const protectedBindings=new Set<string>();
 const blocked=new Set<string>();
 const duplicates=new Set<string>();
 const contacts=new Map<string,number>();
 const recent=data.sessions.filter(item=>item.status==='completed'&&item.programId===program.id&&Date.parse(item.startedAt)<=date.getTime()).sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
 const recentWork=recent.slice(0,4).map(session=>({day:dayIndex(new Date(session.startedAt)),sets:data.sets.filter(set=>set.sessionId===session.id&&completedWork(set))}));
 if(recovery.check?.fatigue)note('You reported fatigue. Hold volume steady and allow more recovery before adding work.',true);
 if(recovery.check?.sore.length)note('Soreness in '+recovery.check.sore.map(muscleLabel).join(', ')+'. Avoid extra work there until it settles.',true);
 if(recovery.effort||recovery.hard)note('Recent sessions included repeated low RIR. Review loading, effort and rest before increasing sets.',true);
 for(const [index,session] of program.sessions.entries()){
  const title=sessionName(session,program);
  const seen=new Set<string>();
  if(profile.maxMinutes&&minutes[index]>profile.maxMinutes)note(title+' takes about '+minutes[index]+' min. Shorten it to fit your '+profile.maxMinutes+' min limit.',true);
  for(const [position,item] of session.exercises.entries()){
   const exercise=byId.get(item.exerciseId);
   const prior=history.get(item.bindingId??'');
   const slot=key(session,position);
   if(!exercise||!prior&&item.bindingId!==floorCrunchBinding.id||isRestricted(exercise,data.injuries)||reports.has(item.exerciseId)){
    blocked.add(slot);
    note(title+' · Review '+(exercise?.name??'unavailable exercise')+' before training. A restriction, discomfort report or unavailable setup affects this movement.',true);
    reasons.set(slot,'Review this setup before training.');
    continue;
   }
   missing.delete(exercise.movementPattern);
   used.add(item.bindingId!);
   if(prior?.improving||prior?.preferred)protectedBindings.add(item.bindingId!);
   const focus=exercise.primaryMuscles.filter(muscle=>order.includes(muscle));
   const signature=exercise.movementPattern+':'+[...exercise.primaryMuscles].sort().join(',');
   if(seen.has(signature)){
    duplicates.add(slot);
    note(title+' · '+exercise.name+' repeats the same pattern and targets. Consider alternating the two to save time.');
   }
   seen.add(signature);
   const previous=byId.get(session.exercises[position-1]?.exerciseId);
   if(previous&&importance(profile,exercise,order)>importance(profile,previous,order))note('Move '+exercise.name+' earlier in '+title+' to train your priority before fatigue.');
   if(previous&&item.sets>=3&&session.exercises[position-1].sets>=3&&exercise.primaryMuscles.some(muscle=>previous.primaryMuscles.includes(muscle)))note('Separate '+previous.name+' and '+exercise.name+' with a different movement to limit local fatigue.');
   const label=focus.map(muscleLabel).join(', ');
   const reason=prior?.improving?'Keep this setup. Your recent performance improved here.':prior?.preferred?'Your preferred setup.':prior?.successful?'You completed the prescribed work with reps to spare.':label?'Direct work for your '+label+' priority.':'Covers '+exercise.movementPattern.toLowerCase()+' with your equipment.';
   reasons.set(slot,reason);
   if(prior&&(prior.trend.state==='Declining'||prior.trend.state==='Stagnating'&&prior.trend.samples.length>=3)){
    const check=prior.work.slice(0,6);
    const concern=check.some(set=>set.rir<2)?'effort and load':prior.plan&&prior.latest&&prior.latest.count<prior.plan.sets?'missed sets and consistency':'technique, recovery and load selection';
    note(exercise.name+' · '+prior.trend.state+' on this setup. Check '+concern+' before changing volume.');
   }
  }
 }
 if(missing.size)note('Missing patterns include '+[...missing].join(', ').toLowerCase()+'. Consider a swap where it fits your goals and equipment.');
 const grouped=rows.filter(row=>row.name in muscleGroups);
 const ranges=new Map<string,string>();
 for(const row of grouped){
  const regions=muscleGroups[row.name as Group] as MuscleRegion[];
  const high=regions.some(muscle=>order.includes(muscle));
  const low=regions.every(muscle=>profile.musclePriorities[muscle]==='low');
  const [min,max]=starting[profile.experience];
  const shift=low?-2:high&&!recovery.limited?2:0;
  const lower=Math.max(2,min+shift),upper=max+shift;
  ranges.set(row.name,lower+'–'+upper);
  const weekly=total(row.weekly);
  const improving=program.sessions.some(session=>session.exercises.some(item=>protectedBindings.has(item.bindingId!)&&byId.get(item.exerciseId)?.primaryMuscles.some(muscle=>regions.includes(muscle))));
  if(weekly>upper)note(row.name+' gets '+roundNumber(weekly)+' credited sets per week. Review overlapping work and recovery before adding more.');
  else if(!low&&weekly<lower&&(high||weekly>0||['Chest','Back','Quads','Hamstrings','Core'].includes(row.name))){
   note(row.name+' gets '+roundNumber(weekly)+' credited sets per week. '+(improving?'Keep the productive work while performance holds.':recovery.limited?'Prioritize recovery before adding work.':'Consider redirecting a lower-priority set if progress is limited.'));
  }
  const actual=recentWork.map(record=>({day:record.day,volume:record.sets.reduce((sum,set)=>{
   const weights=regions.map(muscle=>coefficients(byId.get(set.exerciseId),muscle,profile.indirectWeight));
   return sum+Math.max(...weights.map(value=>value.primary+value.secondary));
  },0)}));
  if(actual.some((item,i)=>i>0&&actual[i-1].day-item.day<=1&&actual[i-1].volume>=1&&item.volume>=1&&actual[i-1].volume+item.volume>=4)){
   contacts.set(row.name,1);
   note(row.name+' received overlapping work in recent back-to-back workouts. Consider spacing them out before adding sets.');
   continue;
  }
  const slots=row.workouts.map((work,i)=>({work,offset:timing.offsets[i]})).filter(slot=>total(slot.work)>=1).sort((a,b)=>a.offset-b.offset);
  for(const [i,slot] of slots.entries()){
   const next=slots[(i+1)%slots.length];
   const gap=next.offset-slot.offset+(i+1===slots.length?timing.days:0);
   if(gap<=1&&total(slot.work)+total(next.work)>=4){
    contacts.set(row.name,gap);
    note(row.name+' has demanding work on consecutive days, including indirect sets. Space these sessions or reduce overlapping work if performance drops.');
    break;
   }
  }
 }
 for(const muscle of order){
  const row=rows.find(item=>item.name===muscle)!;
  if(!row.cycle.direct)note(muscleLabel(muscle)+' has no direct work. Look for an eligible movement to replace a lower-priority slot.');
 }
 const observedMinutes=recent.slice(0,5).flatMap(item=>item.endedAt?[Math.round((Date.parse(item.endedAt)-Date.parse(item.startedAt))/60000)]:[]).filter(n=>n>0&&n<240);
 if(profile.maxMinutes&&observedMinutes.length>=2&&observedMinutes.slice(0,2).every(n=>n>profile.maxMinutes!))note('Your last two timed workouts exceeded '+profile.maxMinutes+' min. Check transitions and rest before adding exercises.');
 const evidence=[...used].map(id=>history.get(id)?.evidence).filter((entry):entry is string=>!!entry);
 return {volume,issues,minutes,ranges,missing,contacts,protectedBindings,duplicates,blocked,recovery,reasons,key,evidence};
}
export type RoutineReview=ReturnType<typeof reviewRoutine>;
