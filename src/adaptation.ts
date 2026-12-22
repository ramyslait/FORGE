import {db} from './db';
import {workUnit} from './catalog';
import {storeProgramExerciseReferences} from './floor-crunch';
import {storeGymSetups,type GymSetup} from './gym-planning';
import {bindingHistory,completedWork,isRestricted,type WorkoutState} from './training';
import {id,muscles,now,windowFor,type Exercise,type ExerciseMachineBinding,type InjuryRecord,type MuscleRegion,type Profile,type Program,type ProgramProposal,type SetRecord,type VolumeTarget,type Window,type WorkoutSession} from './model';
export const windowLabel=(window:Window)=>window==='calendar-week'?'Calendar week':'Trailing 7 days';
const day=86_400_000;

export function volumeWindow(window:Window,date=new Date()){
 const from=new Date(date);
 if(window==='trailing-7d')return {from:date.getTime()-7*day,to:date.getTime()};
 from.setHours(0,0,0,0);
 from.setDate(from.getDate()-(from.getDay()+6)%7);
 const end=new Date(from);end.setDate(from.getDate()+7);
 return {from:from.getTime(),to:end.getTime()};
}
export function coefficients(exercise:Exercise|undefined,muscle:MuscleRegion){
 if(!exercise||exercise.movementPattern==='Conditioning')return {primary:0,secondary:0};
 if(exercise.primaryMuscles.includes(muscle))return {primary:1,secondary:0};
 return {primary:0,secondary:exercise.secondaryMuscles.find(item=>item.muscle===muscle)?.coefficient??0};
}
const countable=(set:SetRecord,includeFailure=false)=>completedWork(set)||includeFailure&&set.completed&&set.setType==='failure';

export function volumeRows(profile:Profile,program:Program|undefined,exercises:Exercise[],records:SetRecord[],sessions:WorkoutSession[],targets:VolumeTarget[],states:WorkoutState[],date=new Date(),includeFailure=false){
 const window=windowFor(profile),bounds=volumeWindow(window,date);
 const byExercise=new Map(exercises.map(exercise=>[exercise.id,exercise]));
 const inWindow=(timestamp:string)=>Date.parse(timestamp)>=bounds.from&&Date.parse(timestamp)<bounds.to;
 const performed=records.filter(set=>countable(set,includeFailure)&&inWindow(set.timestamp));
 const prior=records.filter(set=>countable(set,includeFailure)&&Date.parse(set.timestamp)>=bounds.from-7*day&&Date.parse(set.timestamp)<bounds.from);
 const finished=sessions.filter(session=>session.programId===program?.id&&session.status==='completed'&&inWindow(session.startedAt));
 const open=sessions.find(session=>session.programId===program?.id&&session.status==='active');
 const active=states.find(state=>state.id===open?.id);
 const approved=program?.sessions.flatMap(template=>template.exercises)??[];
 const pending=program?.sessions.flatMap(template=>{
  if(finished.some(workout=>workout.templateId===template.id))return [];
  if(open?.templateId===template.id&&active){
   return active.plan.slice(active.index).map(item=>({...item,sets:Math.max(0,item.sets-performed.filter(set=>set.sessionId===open.id&&set.exerciseId===item.exerciseId&&set.bindingId===item.bindingId).length)}));
  }
  return template.exercises;
 })??[];
 return muscles.map(muscle=>{
  const sum=(items:typeof approved)=>items.reduce((total,item)=>{
   const weight=coefficients(byExercise.get(item.exerciseId),muscle);
   return total+(weight.primary+weight.secondary)*item.sets;
  },0);
  const count=(set:SetRecord)=>coefficients(byExercise.get(set.exerciseId),muscle);
  const relevant=performed.filter(set=>{const contribution=count(set);return contribution.primary>0||contribution.secondary>0});
  const frequency=new Set(relevant.map(set=>set.sessionId)).size;
  const primary=relevant.reduce((total,set)=>total+count(set).primary,0);
  const secondary=relevant.reduce((total,set)=>total+count(set).secondary,0);
  const priorSets=prior.filter(set=>{const contribution=count(set);return contribution.primary>0||contribution.secondary>0});
  const priorVolume=priorSets.reduce((total,set)=>total+count(set).primary+count(set).secondary,0);
  const trend=frequency>=2&&new Set(priorSets.map(set=>set.sessionId)).size>=2?primary+secondary-priorVolume:undefined;
  const target=targets.find(target=>target.muscle===muscle&&target.window===window);
  return {muscle,window,target:target?.targetSets??(program?sum(approved):undefined),
   reason:target?.computedFrom??'PROGRAM_VOLUME · The starting target comes from approved sets and exercise coefficients.',
   completed:primary+secondary,remaining:sum(pending),primary,secondary,frequency,trend};
 });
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

type VolumeDiff={kind:'volume';muscle:MuscleRegion;window:Window;before:number;after:number};
type ProgramDiff={kind:'program';before:Program;after:Program};
export type ProposalDiff=VolumeDiff|ProgramDiff;
export const proposalDiff=(proposal:ProgramProposal)=>proposal.diff as ProposalDiff;
export function visibleProposals(proposals:ProgramProposal[],time=Date.now()){
 return proposals.filter(proposal=>proposal.state==='pending'&&(!proposal.suppressionUntil||Date.parse(proposal.suppressionUntil)<=time));
}
export function sameProposal(a:ProgramProposal,b:ProgramProposal){
 const x=proposalDiff(a),y=proposalDiff(b);
 return x.kind==='volume'&&y.kind==='volume'&&x.muscle===y.muscle&&x.window===y.window||
 x.kind==='program'&&y.kind==='program'&&x.before.id===y.before.id&&JSON.stringify(x.after.sessions)===JSON.stringify(y.after.sessions)&&x.after.split===y.after.split;
}
export async function queueProposal(candidate:ProgramProposal,store=db,setups:GymSetup[]=[]){
 const diff=proposalDiff(candidate);
 const tables=diff.kind==='program'?[store.proposals,store.equipment,store.exercises,store.bindings]:[store.proposals];
 return store.transaction('rw',tables,async()=>{
  const previous=(await store.proposals.toArray()).filter(proposal=>sameProposal(proposal,candidate));
  if(previous.some(proposal=>proposal.state==='pending'||(proposal.state==='accepted'||proposal.state==='modified')&&!candidate.evidence.some(entry=>!proposal.evidence.includes(entry))||proposal.state==='rejected'&&proposal.suppressionUntil&&Date.parse(proposal.suppressionUntil)>Date.now()&&!candidate.evidence.some(entry=>!proposal.evidence.includes(entry))))return false;
  if(diff.kind==='program'){
   await storeProgramExerciseReferences(diff.after,store);
   await storeGymSetups(diff.after,setups,store);
  }
  await store.proposals.add(candidate);
  return true;
 });
}
export async function resolveProposal(proposalId:string,action:'accepted'|'rejected'|'modified'|'later',modified?:number|Program,store=db){
 await store.transaction('rw',[store.proposals,store.volumeTargets,store.programs,store.injuries,store.exercises,store.sets],async()=>{
  const proposal=await store.proposals.get(proposalId);
  if(proposal?.state!=='pending')throw Error('This proposal has already been resolved.');
  if(action==='later'){
   await store.proposals.update(proposalId,{suppressionUntil:new Date(Date.now()+day).toISOString()});return;
  }
  const patch:Partial<ProgramProposal>={state:action,resolvedAt:now(),suppressionUntil:undefined};
  if(action==='rejected'){patch.suppressionUntil=new Date(Date.now()+14*day).toISOString();await store.proposals.update(proposal.id,patch);return}
  const diff=proposalDiff(proposal);
  if(diff.kind==='volume'){
   const amount=action==='modified'?Number(modified):diff.after;
   if(!Number.isFinite(amount)||amount<0||amount>99)throw Error('Enter a target from 0 to 99 sets.');
   const targetId=diff.window+':'+diff.muscle;
   const old=await store.volumeTargets.get(targetId);
   if(old&&old.targetSets!==diff.before)throw Error('The target changed after this proposal was drafted.');
   if(amount>diff.before){
    const related=(await store.exercises.toArray()).filter(exercise=>{const value=coefficients(exercise,diff.muscle);return value.primary>0||value.secondary>0});
    const [injuries,sets]=await Promise.all([store.injuries.toArray(),store.sets.toArray()]);
    if(injuries.some(item=>item.status!=='historical'&&item.muscleOrJoint===diff.muscle)||related.some(exercise=>isRestricted(exercise,injuries)||sets.some(set=>set.exerciseId===exercise.id&&set.discomfort)))throw Error('An open discomfort report or restriction blocks this increase.');
   }
   await store.volumeTargets.put({id:targetId,muscle:diff.muscle,window:diff.window,targetSets:amount,computedFrom:proposal.reason,approvedBy:proposal.id,createdAt:now()});
   patch.diff={...diff,after:amount};
  }else{
   const approved=await store.programs.where('approvalState').equals('approved').first();
   if(approved?.id!==diff.before.id)throw Error('The program changed after this proposal was drafted.');
   const after=action==='modified'&&typeof modified==='object'?modified:diff.after;
   if(!after.sessions.length||after.sessions.some(template=>!template.exercises.length))throw Error('Every session needs at least one exercise.');
   const current=await store.programs.orderBy('version').last();
   await store.programs.update(approved.id,{approvalState:'archived'});
   await store.programs.add({...after,id:id(),approvalState:'approved',version:(current?.version??0)+1,createdAt:now()});
   patch.diff={...diff,after};
  }
  await store.proposals.update(proposal.id,patch);
 });
}

export function sessionSignals(sessions:WorkoutSession[],states:WorkoutState[],sets:SetRecord[]){
 const completed=[...sessions].filter(item=>item.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
 const recent=completed.slice(0,2);
 const recentStates=recent.map(session=>states.find(item=>item.id===session.id));
 const recentKeys=new Set(recent.map(item=>item.id));
 const dates=recent.map(item=>item.startedAt.slice(0,10)).join(' and ');
 const signals:{code:string;reason:string}[]=[];
 if(recentStates.length===2&&recentStates.every(item=>item?.effort==='harder')&&recent.every(session=>sets.filter(set=>set.sessionId===session.id&&completedWork(set)&&set.rir<=1).length>=2))signals.push({code:'RECOVERY_REVIEW',reason:'Both workouts on '+dates+' felt harder than expected and each included at least two working sets at 0–1 RIR.'});
 for(const completion of ['below plan','above plan']){
  if(recentStates.length===2&&recentStates.every(item=>item?.observation?.startsWith(completion)))signals.push({code:'VOLUME_VARIATION',reason:'Working set totals were '+completion+' in both completed workouts on '+dates+'.'});
 }
 for(const exerciseId of new Set(sets.filter(set=>set.discomfort&&recentKeys.has(set.sessionId)).map(set=>set.exerciseId))){
  if(recent.length===2&&recent.every(session=>sets.some(set=>set.discomfort&&set.sessionId===session.id&&set.exerciseId===exerciseId)))signals.push({code:'REPEATED_DISCOMFORT',reason:'The same movement had a set discomfort report in both completed workouts on '+dates+'.'});
 }
 return {signals,hasTwoSessions:recent.length===2&&recentStates.every(Boolean)};
}

export function investigateVolume(profile:Profile,program:Program,exercises:Exercise[],bindings:ExerciseMachineBinding[],sets:SetRecord[],sessions:WorkoutSession[],states:WorkoutState[],targets:VolumeTarget[],injuries:InjuryRecord[]):ProgramProposal[]{
 const rows=volumeRows(profile,program,exercises,sets,sessions,targets,states);
 return rows.flatMap(row=>{
  if(profile.musclePriorities[row.muscle]!=='high'||row.target===undefined||row.target<1||row.target>=99)return [];
  const related=exercises.filter(exercise=>exercise.primaryMuscles.includes(row.muscle));
  if(injuries.some(item=>item.status!=='historical'&&item.muscleOrJoint===row.muscle)||related.some(exercise=>isRestricted(exercise,injuries)||sets.some(set=>set.exerciseId===exercise.id&&set.discomfort)))return [];
  const comparable=bindings.filter(binding=>binding.configurationConfirmed&&related.some(exercise=>exercise.id===binding.exerciseId)).map(binding=>({binding,trend:performance(binding,sets,sessions,exercises.find(exercise=>exercise.id===binding.exerciseId))}))
   .filter(item=>{
    const [latest,previous,earliest]=item.trend.samples;
    return item.trend.state==='Stagnating'&&earliest?.estimate>0&&Math.abs(previous.estimate/earliest.estimate-1)<=0.01&&Math.abs(latest.estimate/earliest.estimate-1)<=0.01;
   });
  if(new Set(comparable.map(item=>item.binding.exerciseId)).size<2)return [];
  const evidence=comparable.flatMap(({binding,trend})=>trend.samples.slice(0,3).map(({best,sessionId,count})=>{
   const state=states.find(item=>item.id===sessionId);
   const prescribed=state?.plan.find(item=>item.bindingId===binding.id);
   const attempted=sets.filter(set=>set.sessionId===sessionId&&set.bindingId===binding.id&&completedWork(set));
   if(!state?.effort||state.effort==='harder'||!prescribed||count<prescribed.sets||attempted.some(set=>set.rir<2||set.discomfort))return '';
   return `${best.timestamp.slice(0,10)} · ${binding.bindingName} · ${count} of ${prescribed.sets} working sets · ${attempted.map(set=>`${set.reps} ${workUnit(exercises.find(exercise=>exercise.id===set.exerciseId))} at ${set.rir} RIR`).join(', ')} · effort ${state.effort}`;
  }));
  if(evidence.some(entry=>!entry))return [];
  const diff:VolumeDiff={kind:'volume',muscle:row.muscle,window:row.window,before:row.target,after:row.target+1};
  return [{id:id(),type:'Weekly volume target',diff,reason:'VOLUME_REVIEW · Two movements for this high-priority muscle have stalled despite consistent set completion, at least 2 RIR, manageable reported effort, and no open restriction or discomfort.',evidence,state:'pending',createdAt:now()}];
 });
}
