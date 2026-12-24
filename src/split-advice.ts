import {sessionSignals,volumeRows,volumeWindow,windowLabel} from './adaptation';
import {floorCrunch} from './floor-crunch';
import {prepareGymPlan,type GymData,type GymPlanPreview} from './gym-planning';
import {muscles,muscleLabel,windowFor,type MuscleRegion,type Profile,type Program,type VolumeTarget} from './model';
import {splitDays,splits,type BuiltInSplit} from './splits';
import {completedWork,isRestricted,type WorkoutState} from './training';

interface History extends GymData {
 targets:VolumeTarget[];
 workoutStates:WorkoutState[];
 preference?:{includeFailure:boolean};
}
export interface SplitAdvice extends GymPlanPreview {
 reason:string;
 evidence:string[];
 samePlan:boolean;
}
const scheduleChoice:BuiltInSplit[]=['Full Body','Full Body','Full Body','Upper/Lower','Upper/Lower + PPL','PPL','PPL'];

function recentGaps(profile:Profile,program:Program,data:History,date:Date){
 const window=windowFor(profile);
 const completed=data.sessions.filter(session=>session.status==='completed'&&session.programId===program.id);
 const states=new Map(data.workoutStates.map(state=>[state.id,state]));
 const periods=[];
 for(let offset=0;offset<3&&periods.length<2;offset++){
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
  if(profile.musclePriorities[muscle]==='low')continue;
  const relevant=data.exercises.filter(exercise=>exercise.primaryMuscles.includes(muscle)||exercise.secondaryMuscles.some(item=>item.muscle===muscle));
  if(relevant.some(exercise=>isRestricted(exercise,data.injuries)||data.sets.some(set=>set.exerciseId===exercise.id&&set.discomfort)))continue;
  const rows=periods.map(period=>period.rows.find(row=>row.muscle===muscle)!);
  if(!rows.every(row=>row.target&&row.completed<row.target))continue;
  const evidence=periods.map(({sessions,sets},i)=>{
   const actual=sets.filter(set=>completedWork(set)&&relevant.some(exercise=>exercise.id===set.exerciseId));
   const dates=sessions.map(session=>session.startedAt.slice(0,10)).join(', ');
   const effort=actual.length?' · RIR '+actual.map(set=>set.rir).join(', '):'';
   return muscleLabel(muscle)+' · '+dates+' · '+windowLabel(window)+' · '+rows[i].completed+' of '+rows[i].target+' credited sets'+effort;
  });
  gaps.set(muscle,evidence);
 }
 return gaps;
}

export function recommendSplit(profile:Profile,data:History,current?:Program,selectedIds?:string[],date=new Date()):SplitAdvice|undefined{
 const recovery=sessionSignals(data.sessions,data.workoutStates,data.sets).signals.find(item=>item.code==='RECOVERY_REVIEW');
 const gaps=current&&!recovery?recentGaps(profile,current,data,date):new Map<MuscleRegion,string[]>();
 const priorities=muscles.filter(muscle=>profile.musclePriorities[muscle]==='high');
 const focus=[...new Set([...priorities,...gaps.keys()])];
 const preferences={...profile,musclePriorities:{...profile.musclePriorities}};
 for(const muscle of gaps.keys())preferences.musclePriorities[muscle]='high';
 const reports=data.sets.filter(set=>set.discomfort).map(set=>set.exerciseId);
 const gym=prepareGymPlan(profile,data,selectedIds,reports);
 const exercises=new Map([...gym.exercises,floorCrunch].map(item=>[item.id,item]));
 const coverage=(program:Program)=>{
  const days=new Map<MuscleRegion,number>();
  for(const session of program.sessions){
   const direct=new Set(session.exercises.flatMap(item=>exercises.get(item.exerciseId)?.primaryMuscles??[]));
   for(const muscle of direct)days.set(muscle,(days.get(muscle)??0)+1);
  }
  return days;
 };
 const baseline=scheduleChoice[profile.daysPerWeek-1];
 const options=splits.filter(split=>splitDays[split].length<=profile.daysPerWeek)
  .map(split=>gym.generate(split,preferences)).filter(({program})=>program.sessions.every(session=>session.exercises.length));
 const ranked=options.map(preview=>{
  const days=coverage(preview.program);
  const breadth=muscles.filter(muscle=>profile.musclePriorities[muscle]!=='low'&&days.has(muscle)).length;
  const attention=focus.reduce((total,muscle)=>{
   const count=days.get(muscle)??0;
   return total+(count?6+Math.min(2,count)*3:0)*(gaps.has(muscle)?2:1);
  },0);
  const score=attention+breadth*.25+(preview.program.split===baseline?3:0);
  return {preview,days,score};
 }).sort((a,b)=>b.score-a.score);
 const best=ranked[0];
 if(!best)return;
 const {program}=best.preview;
 const prior=current&&coverage(current);
 const samePlan=Boolean(current&&current.split===program.split&&current.sessions.length===program.sessions.length&&
  current.sessions.every((session,i)=>session.weekday===program.sessions[i].weekday)&&
  focus.every(muscle=>(prior?.get(muscle)??0)>=(best.days.get(muscle)??0)));
 const details=focus.filter(muscle=>best.days.has(muscle)).map(muscle=>{
  const before=prior?.get(muscle)??0;
  const after=best.days.get(muscle)!;
  return muscleLabel(muscle)+' '+(prior&&before!==after?before+' → ':'')+after;
 });
 const missing=focus.filter(muscle=>!best.days.has(muscle)).map(muscleLabel);
 const reason=profile.daysPerWeek+' days per week. '+(details.length?'Direct training days: '+details.join(', ')+'. ':'This fits your schedule and available equipment. ')+
  (missing.length?'No direct work available for '+missing.join(', ')+'. ':'')+
  (gaps.size?'Below target in two training weeks: '+[...gaps.keys()].map(muscleLabel).join(', ')+'.':recovery?'Recent workouts were harder than expected. Review recovery before adding work.':'');
 const evidence=[profile.daysPerWeek+' days per week · '+profile.availabilityMode+' · '+profile.experience,
  'High priorities: '+(priorities.map(muscleLabel).join(', ')||'None'),...[...gaps.values()].flat()];
 if(recovery)evidence.push(recovery.reason);
 return {...best.preview,reason,evidence,samePlan};
}
