import {volumeRows,volumeWindow,windowLabel} from './adaptation';
import {floorCrunch} from './floor-crunch';
import {prepareGymPlan,type GymPlanPreview} from './gym-planning';
import {id,now,muscles,muscleLabel,windowFor,type MuscleRegion,type Profile,type Program,type SessionTemplate} from './model';
import {sessionName,splitDays,splits,type BuiltInSplit} from './splits';
import {completedWork,isRestricted} from './training';

import {cycleTiming,sessionCount,cycleDays,duration,roundNumber,total,coefficients} from './cycle';
import {reviewRoutine,recoveryCheck,type ReviewData,type RoutineReview,type Finding} from './routine-review';
import {allowsDirect,effectivePriority,importance,priorities,priorityScore,priorityLabels,muscleGroups,parentOf} from './muscle-priorities';
import {exerciseOrder} from './exercise-order';
import {equivalence} from './machine-catalog';
export interface SplitAdvice extends GymPlanPreview {
 reason:string;
 evidence:string[];
 samePlan:boolean;
 changes:Finding[];
 review:RoutineReview;
 original?:RoutineReview;
}
const scheduleChoice:BuiltInSplit[]=['Full Body','Full Body','Full Body','Upper/Lower','Upper/Lower + PPL','PPL','PPL'];

function recentGaps(profile:Profile,program:Program,data:ReviewData,date:Date){
 const window=windowFor(profile);
 const completed=data.sessions.filter(session=>session.status==='completed'&&session.programId===program.id);
 const states=new Map(data.workoutStates.map(state=>[state.id,state]));
 const timing=cycleTiming(profile,program,completed,date);
 const periods=[];
 if(timing.explicit||timing.days!==7){
  for(const sessions of timing.rounds.slice(-2).reverse()){
   const ids=new Set(sessions.map(item=>item.id));
   const sets=data.sets.filter(set=>ids.has(set.sessionId));
   if(sessions.some(session=>!states.get(session.id)?.effort||states.get(session.id)?.effort==='harder'||!sets.some(set=>set.sessionId===session.id&&completedWork(set)))||sets.some(set=>completedWork(set)&&set.rir<2))break;
   const rows=volumeRows(profile,program,data.exercises,[],[],data.targets,[],date).map(row=>{
    const completed=sets.filter(completedWork).reduce((sum,set)=>{
     const credit=coefficients(data.exercises.find(exercise=>exercise.id===set.exerciseId),row.muscle,profile.indirectWeight);
     return sum+credit.primary+credit.secondary;
    },0);
    return {...row,completed,target:row.target===undefined?undefined:row.target*timing.days/7};
   });
   periods.push({rows,sessions,sets});
  }
 }else for(let offset=0;offset<3&&periods.length<2;offset++){
  const end=new Date(date);
  end.setDate(end.getDate()-offset*7);
  const bounds=volumeWindow(window,end);
  const sessions=completed.filter(session=>Date.parse(session.startedAt)>=bounds.from&&Date.parse(session.startedAt)<bounds.to);
  const ids=new Set(sessions.map(session=>session.id));
  const sets=data.sets.filter(set=>ids.has(set.sessionId)&&Date.parse(set.timestamp)>=bounds.from&&Date.parse(set.timestamp)<bounds.to);
  const trained=new Set(sets.filter(completedWork).map(set=>set.sessionId));
  if(trained.size<2||!program.sessions.every(template=>sessions.some(session=>session.templateId===template.id&&trained.has(session.id))))continue;
  if(sessions.some(session=>!states.get(session.id)?.effort||states.get(session.id)?.effort==='harder')||sets.some(set=>completedWork(set)&&set.rir<2))break;
  const rows=volumeRows(profile,program,data.exercises,sets,sessions,data.targets,data.workoutStates,end,data.preference?.includeFailure);
  periods.push({rows,sessions,sets});
 }
 const gaps=new Map<MuscleRegion,string[]>();
 if(periods.length<2)return gaps;
 for(const muscle of muscles){
  if(priorityScore(profile,muscle)<0)continue;
  const relevant=data.exercises.filter(exercise=>exercise.primaryMuscles.includes(muscle)||exercise.secondaryMuscles.some(item=>item.muscle===muscle));
  if(relevant.some(exercise=>isRestricted(exercise,data.injuries)||data.sets.some(set=>set.exerciseId===exercise.id&&set.discomfort)))continue;
  const rows=periods.map(period=>period.rows.find(row=>row.muscle===muscle)!);
  if(!rows.every(row=>row.target&&row.completed+.01<row.target))continue;
  const evidence=periods.map(({sessions,sets},i)=>{
   const actual=sets.filter(set=>completedWork(set)&&relevant.some(exercise=>exercise.id===set.exerciseId));
   const dates=sessions.map(session=>session.startedAt.slice(0,10)).join(', ');
   const effort=actual.length?' · RIR '+actual.map(set=>set.rir).join(', '):'';
   return muscleLabel(muscle)+' · '+dates+' · '+(timing.days===7?windowLabel(window):roundNumber(timing.days)+'-day cycle')+' · '+roundNumber(rows[i].completed)+' of '+roundNumber(rows[i].target!)+' credited sets'+effort;
  });
  gaps.set(muscle,evidence);
 }
 return gaps;
}


type Gym=ReturnType<typeof prepareGymPlan>;
function refine(profile:Profile,current:Program,original:RoutineReview,gym:Gym,focus:MuscleRegion[],changes:Finding[]):Program{
 const plan=structuredClone(current);
 const {byId}=original.volume;
 const order=priorities(profile);
 const locked=original.protectedBindings;
 const protectedMove=(item:SessionTemplate['exercises'][number])=>locked.has(item.bindingId!);
 const rank=(item:SessionTemplate['exercises'][number])=>{
  const move=byId.get(item.exerciseId);
  return move?importance(profile,move):-1;
 };
 const name=(item:SessionTemplate['exercises'][number])=>byId.get(item.exerciseId)?.name??item.exerciseId;
 const available=new Set(gym.available.map(binding=>binding.id));
 const replacements=new Set(focus.filter(muscle=>!original.volume.rows.find(row=>row.name===muscle)?.cycle.direct));
 const work=plan.sessions.flatMap(item=>item.exercises);
 const hasProgress=(item:SessionTemplate['exercises'][number])=>protectedMove(item)||gym.history.get(item.bindingId!)?.successful;
 const canSpare=(item:SessionTemplate['exercises'][number])=>{
  const move=byId.get(item.exerciseId);
  return move&&rank(item)<=0&&!hasProgress(item)&&work.some(other=>other!==item&&byId.get(other.exerciseId)?.movementPattern===move.movementPattern&&move.primaryMuscles.every(muscle=>byId.get(other.exerciseId)?.primaryMuscles.includes(muscle)));
 };
 const eligible=gym.exercises.filter(move=>allowsDirect(profile,move)&&move.movementPattern!=='Conditioning'&&!isRestricted(move,gym.injuries)&&
  (move.difficulty==='beginner'||profile.experience==='advanced'||profile.experience==='intermediate'&&move.difficulty==='intermediate'));
 const used=new Set(plan.sessions.flatMap(session=>session.exercises.map(item=>item.exerciseId)));
 const suggestions=eligible.flatMap(move=>gym.available.filter(binding=>binding.exerciseId===move.id&&binding.configurationConfirmed).map(binding=>({move,binding})))
  .sort((a,b)=>Number(gym.history.get(b.binding.id)?.successful)-Number(gym.history.get(a.binding.id)?.successful));
 for(const [index,session] of plan.sessions.entries()){
  const title=sessionName(session,plan);
  const previous=session.exercises.slice();
  if(profile.cycleRest&&session.restAfter!==profile.cycleRest[index]){
   session.restAfter=profile.cycleRest[index];
   changes.push({essential:true,text:title+' · Set '+session.restAfter+' rest days afterward to match your cycle.'});
  }
  for(const [i,item] of previous.entries()){
   const move=byId.get(item.exerciseId);
   if(move&&!allowsDirect(profile,move)){
    if(session.exercises.length>1){
     session.exercises.splice(session.exercises.indexOf(item),1);
     changes.push({essential:true,text:'Remove '+name(item)+' from '+title+' to respect your choice to skip direct training.'});
    }
    continue;
   }
   if(!original.blocked.has(original.key(session,i))&&available.has(item.bindingId!))continue;
   const replacement=suggestions.find(({move:option,binding})=>move&&binding.id!==item.bindingId&&
    !session.exercises.some(other=>other!==item&&other.exerciseId===option.id)&&equivalence(move,option).match!=='Different');
   if(!replacement){
    if(session.exercises.length>1){
     session.exercises.splice(session.exercises.indexOf(item),1);
     changes.push({essential:true,text:'Remove '+name(item)+' from '+title+' because this setup is restricted or unavailable. No matching replacement is available.'});
    }
    continue;
   }
   const {move:next,binding}=replacement;
   session.exercises[session.exercises.indexOf(item)]={...item,exerciseId:next.id,bindingId:binding.id,repRange:next.suggestedRepRange,restSec:next.suggestedRestSec};
   used.add(next.id);
   changes.push({essential:true,text:'Use '+next.name+' on '+binding.bindingName+' to keep the same movement and target muscles on an available machine.'});
  }
  if(profile.maxMinutes){
   while(duration(session,byId)>profile.maxMinutes&&session.exercises.length>1){
    const remove=session.exercises.filter(item=>!protectedMove(item)&&rank(item)<=0).sort((a,b)=>rank(a)-rank(b)||b.order-a.order)[0];
    if(!remove)break;
    session.exercises.splice(session.exercises.indexOf(remove),1);
    changes.push({essential:true,text:'Skip '+name(remove)+' in '+title+' to fit the '+profile.maxMinutes+' min limit.'});
   }
  }
  if(!original.recovery.limited){
   const target=[...replacements].find(muscle=>suggestions.some(({move})=>move.primaryMuscles.includes(muscle)&&!used.has(move.id)));
   const candidate=target&&suggestions.find(({move})=>move.primaryMuscles.includes(target)&&!used.has(move.id));
   const spare=session.exercises.find(item=>!hasProgress(item)&&rank(item)<=0&&original.duplicates.has(original.key(session,previous.indexOf(item))))??
    session.exercises.find(item=>canSpare(item)&&rank(item)<0)??
    (target&&order.includes(target)?session.exercises.find(item=>canSpare(item)&&byId.get(item.exerciseId)?.movementPattern===candidate?.move.movementPattern):undefined);
   if(candidate&&target&&spare){
    const {move,binding}=candidate;
    const next={...spare,exerciseId:move.id,bindingId:binding.id,repRange:move.suggestedRepRange,restSec:move.suggestedRestSec};
    const i=session.exercises.indexOf(spare);
    session.exercises[i]=next;
    if(profile.maxMinutes&&duration(session,byId)>profile.maxMinutes)session.exercises[i]=spare;
    else{
     used.add(move.id);replacements.delete(target);
     changes.push({essential:false,text:'Swap '+name(spare)+' for '+move.name+' to give '+muscleLabel(target)+' direct work without adding sets.'});
    }
   }
   const under=session.exercises.find(item=>item.sets<3&&byId.get(item.exerciseId)?.primaryMuscles.some(muscle=>order.includes(muscle)&&
    original.volume.rows.find(row=>row.name===muscle)!.weekly.direct<4));
   const donor=session.exercises.find(item=>item.sets>=2&&rank(item)<0&&!hasProgress(item));
   if(under&&donor&&under!==donor&&original.volume.timing.rounds.length>=2&&profile.goal!=='cut'){
    const recent=original.volume.timing.rounds.slice(-2).flat();
    const ready=recent.every(log=>{
     const state=gym.history.get(under.bindingId!)?.work.filter(set=>set.sessionId===log.id);
     return !state?.length||state.every(set=>set.rir>=2&&!set.discomfort);
    });
    const prior=gym.history.get(under.bindingId!);
    if(ready&&prior?.improving){
     donor.sets--;under.sets++;
     if(profile.maxMinutes&&duration(session,byId)>profile.maxMinutes){donor.sets++;under.sets--}
     else changes.push({essential:false,text:'Shift one set from '+name(donor)+' to '+name(under)+' to prioritize direct work without increasing session volume.'});
    }
   }
  }
  const ordered=session.manualOrder||current.split==='Custom'?session.exercises:exerciseOrder(profile,session.exercises,byId,gym.history);
  const first=ordered.findIndex((item,i)=>item!==session.exercises[i]);
  if(first>=0){
   changes.push({essential:false,text:'Move '+name(ordered[first])+' to position '+(first+1)+' in '+title+' to protect main lifts from fatigue in their assisting muscles.'});
   session.exercises=ordered;
  }
  ordered.forEach((item,i)=>item.order=i);
 }
 if(!changes.length)return current;
 return {...plan,id:id(),approvalState:'draft',createdAt:now(),notes:'ROUTINE_REVIEW · '+changes.map(change=>change.text).join(' ')};
}

export function recommendSplit(profile:Profile,data:ReviewData,current?:Program,selectedIds?:string[],date=new Date()):SplitAdvice|undefined{
 const recovery=recoveryCheck(profile,data,date);
 const gaps=current&&!recovery.limited?recentGaps(profile,current,data,date):new Map<MuscleRegion,string[]>();
 const high=priorities(profile);
 const focus=[...new Set([...high,...gaps.keys()])];
 const gym=prepareGymPlan(profile,data,selectedIds);
 const exercises=[...gym.exercises,floorCrunch];
 const input={...data,exercises};
 const count=sessionCount(profile);
 const original=current&&reviewRoutine(profile,current,input,gym.history,date);
 const changes:Finding[]=[];
 const matchesSchedule=current&&current.sessions.length===count&&
  (profile.cycleRest?current.sessions.every(item=>item.weekday===undefined):current.sessions.every(item=>item.restAfter===undefined))&&
  (profile.availabilityMode==='variable'?current.sessions.every(item=>item.weekday===undefined):
   current.sessions.filter(item=>item.weekday!==undefined).length===profile.fixedWeekdays?.length&&
   profile.fixedWeekdays?.every(day=>current.sessions.some(item=>item.weekday===day)));
 let program:Program;
 let review:RoutineReview;
 const compatible=matchesSchedule&&current.sessions.every(session=>session.exercises.some(item=>{
  const exercise=original?.volume.byId.get(item.exerciseId);
  return exercise&&allowsDirect(profile,exercise);
 }));
 if(current&&original&&compatible&&selectedIds===undefined){
  program=refine(profile,current,original,gym,focus,changes);
  review=program===current?original:reviewRoutine(profile,program,input,gym.history,date);
 }else{
  const baseline=scheduleChoice[Math.min(count,7)-1];
  const options=splits.filter(split=>splitDays[split].length<=count).flatMap(split=>{
   const preview=gym.generate(split,recovery.limited);
   if(preview.program.sessions.some(session=>!session.exercises.length))return [];
   const review=reviewRoutine(profile,preview.program,input,gym.history,date);
   const rows=review.volume.rows;
   const attention=focus.reduce((sum,muscle)=>{
    const row=rows.find(item=>item.name===muscle)!;
    const weight=high.includes(muscle)?priorityScore(profile,muscle):.5;
    return sum+(row.cycle.direct?6+Math.min(2,row.frequency)*3+Math.min(8,row.weekly.direct)*.2:0)*weight;
   },0);
   const breadth=muscles.filter(muscle=>priorityScore(profile,muscle)>=0&&rows.find(row=>row.name===muscle)?.cycle.direct).length;
   const retained=[...review.protectedBindings].filter(id=>original?.protectedBindings.has(id)).length;
   const overload=rows.filter(row=>row.name in muscleGroups&&review.ranges.has(row.name)&&total(row.weekly)>Number(review.ranges.get(row.name)!.split('–')[1])).length;
   const overlap=new Set([...review.contacts.keys()].map(name=>name in muscleGroups?name:parentOf(name as MuscleRegion)));
   const score=attention+breadth*.25+(split===baseline?3:0)+retained*4-overlap.size*(recovery.limited?2:.1)-review.missing.size*.15-overload*.5-review.duplicates.size;
   return [{program:preview.program,review,score}];
  }).sort((a,b)=>b.score-a.score);
  if(!options.length)return;
  program=options[0].program;
  review=options[0].review;
  if(current)changes.push({essential:true,text:matchesSchedule?'Rebuild the affected sessions because your direct-training preferences leave a workout empty. '+program.split+' fits the available movements.':current.sessions.length===count?'Update the session schedule to match your availability. '+program.split+' fits your training days.':'Adjust '+current.sessions.length+' workouts to '+count+' for your new schedule. '+program.split+' fits the available days and equipment.'});
 }
 const used=new Set(program.sessions.flatMap(session=>session.exercises.map(item=>item.bindingId)));
 const days=review.volume.timing.days;
 const schedule=profile.cycleRest?count+' workouts in '+cycleDays(profile.cycleRest)+' days':profile.daysPerWeek+' days per week';
 const details=focus.flatMap(muscle=>{
  const row=review.volume.rows.find(item=>item.name===muscle)!;
  const before=original?.volume.rows.find(item=>item.name===muscle)?.workouts.filter(work=>work.direct).length;
  const after=row.workouts.filter(work=>work.direct).length;
  return after?[muscleLabel(muscle)+' '+(before!==undefined&&before!==after?before+' → ':'')+after]:[];
 });
 const missing=focus.filter(muscle=>!review.volume.rows.find(item=>item.name===muscle)?.cycle.direct).map(muscleLabel);
 const reason=schedule+'. '+(details.length?'Direct training days per cycle: '+details.join(', ')+'. ':review.blocked.size?'Review the restricted setups before training. ':'This fits your schedule and available equipment. ')+
  (missing.length?'No direct work available for '+missing.join(', ')+'. ':'')+
  (gaps.size?'Below target in two '+(days===7?'training weeks':'cycles')+': '+[...gaps.keys()].map(muscleLabel).join(', ')+'.':recovery.limited?'Review recovery before adding work.':'');
 const evidence=[schedule+' · '+profile.availabilityMode+' · '+profile.experience,
  'Priorities: '+(high.map(muscle=>muscleLabel(muscle)+' · '+priorityLabels[effectivePriority(profile,muscle)]).join(', ')||'Normal'),...[...gaps.values()].flat(),...review.evidence];
 if(recovery.effort)evidence.push(recovery.effort.reason);
 return {program,setups:gym.setups.filter(setup=>used.has(setup.binding.id)),reason,evidence,samePlan:program===current,changes,review,original};
}
