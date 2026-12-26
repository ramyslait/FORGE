import type {Exercise,ExerciseMachineBinding,Profile,SetRecord,WorkoutSession} from './model';
import {bindingHistory,completedWork,performance,type WorkoutState} from './training';

export function trainingHistory(profile:Profile,exercises:Exercise[],bindings:ExerciseMachineBinding[],sessions:WorkoutSession[],records:SetRecord[],states:WorkoutState[]=[]){
 const byId=new Map(exercises.map(item=>[item.id,item]));
 const bySession=new Map(states.map(item=>[item.id,item]));
 const done=new Set(sessions.filter(item=>item.status==='completed').map(item=>item.id));
 const logs=new Map<string,SetRecord[]>();
 for(const record of records){
  if(!done.has(record.sessionId)||!completedWork(record))continue;
  const bucket=logs.get(record.bindingId)??[];
  bucket.push(record);
  logs.set(record.bindingId,bucket);
 }
 return new Map(bindings.map(binding=>{
  const work=bindingHistory(binding,logs.get(binding.id)??[]);
  const exercise=byId.get(binding.exerciseId);
  const trend=performance(binding,work,sessions,exercise);
  const latest=trend.samples[0];
  const state=latest&&bySession.get(latest.sessionId);
  const plan=state?.plan.find(item=>item.bindingId===binding.id);
  const recent=work.filter(set=>set.sessionId===latest?.sessionId);
  const successful=!!latest&&recent.every(set=>!set.discomfort&&set.rir>=2&&set.reps>=(plan?.repRange[0]??exercise?.suggestedRepRange[0]??1))&&
   (!plan||recent.length>=plan.sets)&&state?.effort!=='harder';
  const improving=trend.state==='Improving'&&successful;
  const preferred=profile.preferredBindings?.includes(binding.id)??false;
  const evidence=latest?latest.best.timestamp.slice(0,10)+' · '+binding.bindingName+' · '+recent.length+' working sets · '+recent.map(set=>set.weightMagnitude+' '+set.unit+' × '+set.reps+' @ '+set.rir+' RIR').join(', ')+' · '+trend.state:'';
  return [binding.id,{successful,improving,preferred,trend,latest,plan,work,evidence}] as const;
 }));
}
export type HistoryByMachine=ReturnType<typeof trainingHistory>;
