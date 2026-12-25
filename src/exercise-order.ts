import {isCompound,movement,muscleLoad} from './movement';
import {importance,priorities,type HistoryByMachine} from './planning-history';
import type {Exercise,MuscleRegion,Profile,SessionTemplate} from './model';

type Item=SessionTemplate['exercises'][number];
export function exerciseOrder(profile:Profile,items:Item[],exercises:Map<string,Exercise>,history?:HistoryByMachine){
 const ranked=priorities(profile);
 const remaining=items.map((item,index)=>{
  const exercise=exercises.get(item.exerciseId);
  const role=exercise?movement(exercise):'unknown';
  const compound=exercise&&isCompound(exercise);
  const priority=exercise?importance(profile,exercise,ranked):0;
  const tier=compound?0:role==='core'||role==='Conditioning'?3:['Biceps','Triceps','Grip','Calf'].includes(role)?2:1;
  const load=exercise?muscleLoad(exercise):new Map<MuscleRegion,number>();
  const prior=history?.get(item.bindingId??'');
  const recent=prior?.work.filter(set=>set.sessionId===prior.latest?.sessionId)??[];
  const effort=recent.length?recent.reduce((sum,set)=>sum+Math.max(0,3-set.rir),0)/recent.length:1;
  const demand=item.sets*(1+effort*.15)*(compound?1:.8);
  return {item,index,exercise,role,tier,priority,load,demand};
 });
 const fatigue=new Map<MuscleRegion,number>();
 const result:Item[]=[];
 while(remaining.length){
  const tier=Math.min(...remaining.map(move=>move.tier));
  const candidates=remaining.filter(move=>move.tier===tier);
  // Protect a main lift from a smaller movement that directly trains its assistants.
  const ready=candidates.filter(move=>!candidates.some(other=>other!==move&&other.priority>=move.priority&&
   move.exercise?.primaryMuscles.some(muscle=>other.load.get(muscle)&&!other.exercise?.primaryMuscles.includes(muscle))&&
   !other.exercise?.primaryMuscles.some(muscle=>move.load.has(muscle))));
  const pool=ready.length?ready:candidates;
  const cost=(move:typeof pool[number])=>{
   let overlap=0,interference=0;
   for(const [muscle,weight] of move.load){
    overlap+=weight*(fatigue.get(muscle)??0);
    for(const other of remaining){
     if(other===move||other.tier>move.tier||other.priority<move.priority)continue;
     if(weight===1&&other.load.get(muscle)&&!other.exercise?.primaryMuscles.includes(muscle))interference+=other.load.get(muscle)!;
    }
   }
   return overlap+interference*move.demand;
  };
  const next=pool.sort((a,b)=>b.priority-a.priority||cost(a)-cost(b)||a.index-b.index)[0];
  remaining.splice(remaining.indexOf(next),1);
  result.push(next.item);
  for(const [muscle,value] of fatigue)fatigue.set(muscle,value*.65);
  for(const [muscle,weight] of next.load)fatigue.set(muscle,(fatigue.get(muscle)??0)+weight*next.demand);
 }
 return result;
}
