import {equipmentLibrary,exerciseLibrary,workUnit} from './catalog';
import {gymExerciseSetups} from './gym-planning';
import {movement} from './movement';
import {muscleLabel,type Equipment,type Exercise,type ExerciseMachineBinding,type InjuryRecord,type SetRecord} from './model';
import {isRestricted} from './training';

export interface MachineData {
 equipment:Equipment[];
 exercises:Exercise[];
 bindings:ExerciseMachineBinding[];
 injuries?:InjuryRecord[];
 sets?:SetRecord[];
}
export interface Machine {
 item:Equipment;
 available:boolean;
}
const normalized=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const resistance=(item:Equipment)=>/stack|selector|pin/i.test(item.resistanceMechanism+' '+item.category)?'stack':
 /plate/i.test(item.resistanceMechanism+' '+item.category)?'plates':normalized(item.resistanceMechanism);
export function represents(item:Equipment,family:Equipment){
 return item.catalogFamilyId===family.id||item.id===family.id||
  normalized(item.name)===normalized(family.name)&&(item.category===family.category||resistance(item)===resistance(family));
}
export function machineCatalog(equipment:Equipment[]):Machine[]{
 const saved=equipment.map(item=>({item,available:true}));
 const remaining=equipmentLibrary.filter(family=>!equipment.some(item=>represents(item,family)));
 return [...saved,...remaining.map(item=>({item,available:false}))];
}

export function targetsSameMuscles(current:Exercise,candidate:Exercise){
 return current.primaryMuscles.length>0?current.primaryMuscles.every(muscle=>candidate.primaryMuscles.includes(muscle)):
  !candidate.primaryMuscles.length&&current.movementPattern===candidate.movementPattern;
}
export type Match='Direct'|'Compatible'|'Different';
export function equivalence(current:Exercise,candidate:Exercise,source?:Equipment,target?:Equipment):{match:Match;reason:string}{
 const primary=targetsSameMuscles(current,candidate)&&targetsSameMuscles(candidate,current);
 if(!primary)return {match:'Different',reason:'Changes the main target to '+candidate.primaryMuscles.map(muscleLabel).join(', ')+'.'};
 if(current.movementPattern!==candidate.movementPattern||workUnit(current)!==workUnit(candidate))return {match:'Different',reason:'Different movement or measurement.'};
 const purpose=movement(current);
 if(purpose!==movement(candidate))return {match:'Different',reason:'A '+movement(candidate)+' serves a different purpose from a '+purpose+'.'};
 const sameResistance=source&&target?resistance(source)===resistance(target):current.equipmentType===candidate.equipmentType;
 const sameSetup=!source||!target||source.configuration===target.configuration;
 const variant=(exercise:Exercise)=>exercise.name.toLowerCase().match(/seated|lying|standing|horizontal|vertical|45°|single.leg|single.arm|chest.supported|supported machine/)?.[0];
 const changed=purpose==='leg curl'||purpose==='leg press'||purpose==='row';
 if(sameResistance&&sameSetup&&(!changed||variant(current)===variant(candidate)))return {match:'Direct',reason:'Same targets, movement and resistance.'};
 return {match:'Compatible',reason:'Same '+purpose+' and targets. Check the setup and resistance before choosing a load.'};
}

export function machineOptions(data:MachineData,current:Exercise,existing?:ExerciseMachineBinding){
 const catalog=machineCatalog(data.equipment);
 const exercises=new Map([...exerciseLibrary,...data.exercises].map(item=>[item.id,item]));
 const source=data.equipment.find(item=>item.id===existing?.equipmentId);
 const reported=new Set(data.sets?.filter(set=>set.discomfort).map(set=>set.exerciseId));
 const known=[...gymExerciseSetups(data.equipment,data.bindings),...catalog.filter(row=>!row.available).flatMap(row=>gymExerciseSetups([row.item],[]))];
 const choices=catalog.map(machine=>{
  const {item,available}=machine;
  const saved=data.bindings.filter(binding=>binding.equipmentId===item.id).flatMap(binding=>{
   const exercise=exercises.get(binding.exerciseId);
   return exercise?[{exercise,binding}]:[];
  });
  const options=[...saved,...known.filter(setup=>setup.binding.equipmentId===item.id)];
  const compatible=options.filter(({exercise})=>!reported.has(exercise.id)&&!isRestricted(exercise,data.injuries??[]))
   .map(option=>({...option,...equivalence(current,option.exercise,source,item)}));
  const exact=compatible.find(option=>option.exercise.id===current.id&&option.binding.id===existing?.id)??compatible.find(option=>option.exercise.id===current.id);
  const best=exact??compatible.find(option=>option.match==='Direct')??compatible.find(option=>option.match==='Compatible');
  if(best)return {...machine,...best};
  const different=compatible[0];
  if(different)return {...machine,...different};
  const matches=current.primaryMuscles.includes(item.primaryMuscle)&&item.movementPattern===current.movementPattern;
  const unrestricted=!reported.has(current.id)&&!isRestricted(current,data.injuries??[]);
  const unclassified=available&&item.movementPattern==='Multiple'&&item.primaryMuscle==='otherCore'&&!item.secondaryMuscles.length;
  if(unclassified&&unrestricted&&!options.length)return {...machine,exercise:current,match:'Different' as const,reason:'Movement unknown. Confirm the target and setup before using this machine.'};
  if(matches&&unrestricted&&!options.length)return {...machine,exercise:current,match:'Compatible' as const,reason:'Matches the target and pattern. Confirm the movement and resistance on this machine.'};
  return {...machine,match:'Different' as const,reason:options.length?'Restricted or reported discomfort.':'No matching movement is confirmed for this machine.'};
 });
 const priority={Direct:0,Compatible:1,Different:2};
 return choices.sort((a,b)=>Number(b.available)-Number(a.available)||priority[a.match]-priority[b.match]||a.item.name.localeCompare(b.item.name));
}
export type MachineOption=ReturnType<typeof machineOptions>[number];
